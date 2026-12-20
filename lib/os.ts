import { sql } from "drizzle-orm";
import { one, q } from "./db";
import { today } from "./shared";

export type Task = {
  title: string;
  detail: string;
  summary?: string;
  priority: "P0" | "P1" | "P2" | "P3";
  front?: "Parcerias" | "Embaixadores" | "Conteúdo" | "Pesquisa" | "Conversão";
  pr?: number;
  merged?: string;
  updated?: string;
  sha?: string;
  health?: boolean;
};
export async function enqueue(id: string, task: Task) {
  return one(sql`insert into os_events(id,task) values(${id},${JSON.stringify(task)}::jsonb)
  on conflict(id) do update set task=excluded.task,synced_at=null,retry_at=now(),attempts=0,failure=null
  where (excluded.task->>'updated' > os_events.task->>'updated' or excluded.task->>'merged' is not null)
    and os_events.task->>'merged' is null returning id`);
}

export async function signals(day = today()) {
  const [now, prev] = await q(sql`select d.recent,
 coalesce(sum(hits) filter(where metric='funnelVisit'),0)::int visits,
 coalesce(sum(hits) filter(where metric='funnelDone'),0)::int accounts,
 coalesce(sum(hits) filter(where metric='funnelError' and day=${day}::date),0)::int errors
 from (values(true),(false)) d(recent) left join app_metrics
 on day between ${day}::date-14 and ${day}::date
 and d.recent=(day>=${day}::date-7)
 and (day<${day}::date or metric='funnelError')
 group by d.recent order by d.recent desc`);
  if (now.errors >= 3)
    await enqueue("signup:" + day, {
      title: "Investigar erros após envio do cadastro",
      detail:
        day +
        " · Três ou mais sinais de erro. Reproduzir com dados sintéticos antes de classificar como incidente.",
      priority: "P1",
    });
  if (
    now.visits >= 50 &&
    prev.visits >= 50 &&
    prev.accounts >= 5 &&
    now.accounts / now.visits < (0.7 * prev.accounts) / prev.visits
  ) {
    const detail =
      day +
      " · Últimos sete dias completos: " +
      now.accounts +
      "/" +
      now.visits +
      " cadastros por visitas medidas. Semana anterior: " +
      prev.accounts +
      "/" +
      prev.visits +
      ". Comparar origem e etapas antes de concluir a causa.";
    await enqueue("conversion:" + day, {
      title: "Analisar queda de conversão superior a 30%",
      detail,
      priority: "P2",
    });
    await enqueue("acquisition:" + day, {
      title: "Revisar mensagem e qualidade das visitas",
      detail,
      front: "Conversão",
      priority: "P2",
    });
  }
  const counts = await one(sql`select
 (select count(*)::int from contact_requests where subject='Quero patrocinar um desafio' and resolved_at is null and (created_at at time zone 'America/Sao_Paulo')::date=${day}) partners,
 (select count(*)::int from ambassador_applications where reviewed_at is null and (created_at at time zone 'America/Sao_Paulo')::date=${day}) ambassadors,
 (select count(*)::int from (select distinct on(task) task,status from radar_log where day=${day} order by task,id desc) l where status in ('critical','failed') and not exists(select from radar_tasks t where t.task=l.task and t.done)) issues`);
  if (counts.partners)
    await enqueue("partners:" + day, {
      title: "Preparar propostas para os pedidos do dia",
      detail:
        day +
        " · Consultar pedidos em aberto no admin e preparar rascunhos sem iniciar contato.",
      priority: "P2",
      front: "Parcerias",
    });
  if (counts.ambassadors)
    await enqueue("ambassadors:" + day, {
      title: "Revisar candidaturas e preparar acolhimento",
      detail:
        day +
        " · Conferir candidaturas no admin sem ativar perfis ou enviar convites.",
      priority: "P2",
      front: "Embaixadores",
    });
  if (counts.issues)
    await enqueue("radar:" + day, {
      title: "Conferir falhas nas buscas do Radar",
      detail:
        day +
        " · Conferir recuperação e custo no relatório antes de repetir qualquer busca.",
      priority: "P2",
    });
  const drafts =
    await q(sql`select n,brief->>'hook' hook,published,visits,signups from creative_organic where campaign ~ '^marina[0-9]{2}$'
 and not exists(select from os_events where id=(case when published then 'measure:' else 'story:' end)||n::text)
 order by n desc limit 30`);
  for (const r of drafts) {
    if (!r.published)
      await enqueue("story:" + r.n, {
        front: "Conteúdo",
        title: "Revisar Story da Marina · dia " + r.n,
        detail:
          String(r.hook).slice(0, 200) +
          " · Conferir arte, identificação de IA e link no Creative Studio. Publicação manual.",
        priority: "P2",
      });
    if (r.published && r.visits >= 20)
      await enqueue("measure:" + r.n, {
        front: "Conversão",
        title: "Avaliar Story da Marina · dia " + r.n,
        detail:
          "Na detecção, " +
          r.signups +
          " cadastros em " +
          r.visits +
          " visitas. Comparar com outras peças no Studio.",
        priority: "P2",
      });
  }
  const research = await one(
    sql`select report->>'action' action from market_reports join office_policy using(revision) where ready and day=${day} limit 1`,
  );
  if (research?.action)
    await enqueue("research:" + day, {
      front: "Pesquisa",
      title: "Revisar descoberta esportiva · " + day,
      detail:
        "Hipótese interna. Validar fontes antes de usar. " +
        String(research.action).slice(0, 600),
      priority: "P3",
    });
}

export async function osOverview() {
  const row = await one(sql`select priorities,last_read,
 (select count(*)::int from os_events where synced_at is null and attempts<6) pending,
 (select count(*)::int from os_events where synced_at is null and attempts>=6) blocked,
 (select count(*)::int from os_events where synced_at>now()-interval '24 hours') synced
 from os_control where id=1`);
  const events = await q(
    sql`select id,task->>'title' title,task->>'priority' priority,task->>'front' front,created,synced_at,attempts,failure,alerted_at from os_events order by created desc limit 12`,
  );
  return { ...row, events };
}
export async function osBrief() {
  if (process.env.MOVVA_OS !== "1") return "";
  const s = await osOverview();
  return [
    "MOVVA OS · últimas 24 h: " +
      s.synced +
      " sincronizados, " +
      s.pending +
      " na fila e " +
      s.blocked +
      " bloqueados.",
    ...s.priorities
      .slice(0, 4)
      .map(
        (r: { title: string; priority: string }) =>
          r.priority + " · " + r.title,
      ),
  ].join("\n");
}
