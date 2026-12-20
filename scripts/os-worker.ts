import { sql } from "drizzle-orm";
import { q, one } from "../lib/db";
import { enqueue, signals, type Task } from "../lib/os";
import { notion } from "./agent-notion";
import { deliver } from "./radar-report";
import { observe } from "../lib/activity";

const rich = (content: string) => [
  { type: "text", text: { content: content.slice(0, 1800) } },
];
export function backlogs(env = process.env, send = fetch) {
  const api = notion(env, send);
  const tech = env.NOTION_TECH_ID,
    marketing = env.NOTION_MARKETING_ID;
  if (
    !api ||
    !tech ||
    !marketing ||
    tech.replaceAll("-", "") === marketing.replaceAll("-", "")
  )
    return;
  const query = (id: string, body: object) =>
    api.post("data_sources/" + id + "/query", body);
  return {
    async sync(key: string, t: Task): Promise<string> {
      const id = t.front ? marketing : tech;
      const link = "https://github.com/arinostechsolutions/movva/pull/" + t.pr;
      const filter = { property: "Chave", rich_text: { equals: key } };
      const result = await query(id, {
        page_size: 2,
        filter: t.pr
          ? { or: [filter, { property: "PR", url: { equals: link } }] }
          : filter,
      });
      if (result.results.length > 1) throw Error("duplicate");
      const existing = result.results[0];
      const details = t.detail + (t.sha ? " SHA " + t.sha : "");
      const field = t.front ? "Descrição" : "Descrição técnica";
      const summary = t.pr
        ? t.summary ||
          "Escopo da revisão: " +
            t.title +
            ". Consultar o PR para as decisões técnicas."
        : t.detail;
      const description = { [field]: { rich_text: rich(summary) } };
      const changes = t.pr
        ? {
            "Último sinal": {
              rich_text: rich(
                t.summary ? details + " · " + t.summary : details,
              ),
            },
            ...(t.merged
              ? {
                  Status: { status: { name: "Done" } },
                  "Data de merge": { date: { start: t.merged } },
                }
              : {}),
          }
        : {};
      if (existing) {
        const empty = existing.properties?.[field]?.rich_text?.length === 0;
        if (t.pr || empty)
          await api.post(
            "pages/" + existing.id,
            { properties: empty ? { ...description, ...changes } : changes },
            "PATCH",
          );
        return existing.id;
      }
      const page = await api.create(
        id,
        {
          Name: { title: rich(t.title) },
          ...description,
          Chave: { rich_text: rich(key) },
          Prioridade: { select: { name: t.priority } },
          ...(t.front
            ? {
                Frente: { select: { name: t.front } },
                Indicador: {
                  rich_text: rich(
                    t.front === "Parcerias"
                      ? "Desafios ativados"
                      : "Cadastros atribuídos",
                  ),
                },
              }
            : {
                Teste: { select: { name: "Pendente" } },
                Produção: { select: { name: "Não verificado" } },
                ...(t.pr
                  ? {
                      PR: { url: link },
                      Status: { status: { name: "In progress" } },
                    }
                  : {}),
                ...changes,
              }),
        },
        details,
      );
      return page.id;
    },
    async read() {
      const priorities = [];
      for (const id of [tech, marketing]) {
        const page = await query(id, {
          page_size: 8,
          filter: {
            and: [
              { property: "Status", status: { does_not_equal: "Done" } },
              { property: "Prioridade", select: { is_not_empty: true } },
            ],
          },
          sorts: [{ property: "Prioridade", direction: "ascending" }],
        });
        for (const item of page.results) {
          const p = item.properties;
          const priority = p.Prioridade.select?.name;
          if (!/^P[0-3]$/.test(priority)) continue;
          priorities.push({
            priority,
            id: item.id,
            title: p.Name.title
              .map((s: { plain_text: string }) => s.plain_text)
              .join("")
              .slice(0, 140),
            area: id === tech ? "Técnico" : "Marketing",
          });
        }
      }
      return priorities.sort((a, b) => a.priority.localeCompare(b.priority));
    },
  };
}

async function health() {
  const res = await fetch("https://movvaaplicativo.com.br/api/health", {
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  return res.ok && (await res.json()).ok === true;
}
export async function processOS(
  api = backlogs(),
  notify = deliver,
  probe = health,
  alerts = process.env.OS_ALERTS === "1",
) {
  if (!(await one(sql`select 1 from office_policy where not paused`))) return;
  await signals().catch(() =>
    console.error("OS: falha ao ler sinais internos"),
  );
  // Called under the worker advisory lock. Lease also protects manual/restarted cycles.
  const batch =
    await q(sql`update os_events set retry_at=now()+interval '5 minutes',attempts=attempts+1
 where id in (select id from os_events where synced_at is null and attempts<6 and retry_at<=now()
 order by task->>'priority',created limit 6 for update skip locked) returning *`);
  for (const r of batch) {
    const t: Task = r.task;
    const match = sql`id=${r.id} and task=${JSON.stringify(t)}::jsonb`;
    let failure = "";
    if (t.health && !(await probe().catch(() => false))) {
      await enqueue("health:" + r.id, {
        priority: "P0",
        title: "Verificar disponibilidade do aplicativo",
        detail:
          "A verificação de saúde após deploy não respondeu com sucesso. " +
          r.id,
      });
    }
    if (alerts && !r.alerted_at && ["P0", "P1"].includes(t.priority)) {
      try {
        await notify(
          "os-" + r.id,
          "MOVVA " + t.priority + " · " + t.title,
          t.detail,
        );
        await q(sql`update os_events set alerted_at=now() where ${match}`);
      } catch {
        failure = "alerta";
      }
    }
    if (!r.page_id || t.pr) {
      try {
        if (!api) throw Error();
        const page = await observe("ops", () => api.sync(r.id, t));
        if (!page) throw Error();
        await q(sql`update os_events set page_id=${page} where ${match}`);
      } catch (err) {
        if (
          !failure &&
          err instanceof Error &&
          /^Notion HTTP (401|403|404)$/.test(err.message)
        ) {
          await q(
            sql`update os_events set failure='Acesso ao Notion', attempts=attempts-1, retry_at=now()+interval '15 minutes' where ${match}`,
          );
          continue;
        }
        failure = failure ? "alerta e Notion" : "Notion";
      }
    }
    if (failure)
      await q(
        sql`update os_events set failure=${failure},retry_at=now()+interval '1 minute'*power(2,attempts-1) where ${match}`,
      );
    else
      await q(
        sql`update os_events set synced_at=now(),failure=null where ${match}`,
      );
  }
  if (
    api &&
    (await one(
      sql`update os_control set refresh_at=now()+interval '15 minutes' where id=1 and refresh_at<=now() returning id`,
    ))
  ) {
    const priorities = await observe("ops", () => api.read());
    await q(
      sql`update os_control set priorities=${JSON.stringify(priorities)}::jsonb,last_read=now() where id=1`,
    );
  }
}
