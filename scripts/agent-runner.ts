import { observe } from "../lib/activity";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import { officeBrief } from "../lib/office";
import { osBrief } from "../lib/os";
import {editorial} from "./movva-1000";
import { growth } from "../lib/growth";
import { dateAdd } from "../lib/shared";
import { formatReport } from "./growth-report";
import {
  scout,
  duplicate,
  experiment,
  indicators,
  leadText,
  due,
  type Edition,
  type Kind,
  type Entry,
} from "./agent-plan";
import { notion } from "./agent-notion";
import { deliver } from "./radar-report";

const notes = notion();
export async function brief(
  day: string,
  kind: Kind,
  attempt: number,
  search = scout,
): Promise<Edition> {
  let entries: Entry[] = [];
  let offline = !notes;
  if (notes) {
    try {
      entries = await notes.queue();
    } catch {
      offline = true;
    }
  }
  const businessDay = ![0, 6].includes(new Date(day).getUTCDay());
  const open = entries.filter(
    (v) => !["Concluído", "Encerrado"].includes(v.stage || ""),
  );
  const deadlines = open.filter((v) => v.review && v.review <= day)
    .sort((a,b)=>a.review!.localeCompare(b.review!));
  const agenda = open.filter(v=>v.title.startsWith("1000 ·") && v.review === day);
  const queue = offline
    ? "Notion pendente. Conferir prazos no painel."
    : open.length +
      " ações em aberto. " +
      deadlines.length +
      " revisões vencidas ou de hoje. " +
      (businessDay
        ? "Conferir pilotos e conversas antes de sugerir retomada."
        : "Separar revisões para o próximo dia útil.");
  if (kind === "Pesquisa") {
    const previous = await q(
      sql`select payload->'leads' leads from growth_jobs where kind='Pesquisa' and payload is not null and day<${day} order by day desc limit 90`,
    );
    const [race] =
      await q(sql`select title,city,to_char(starts,'DD/MM') as date from radar_events where kind='Prova' and registration<>'Cancelado' and not coalesce((info->>'unconfirmed')::boolean,false)
    and starts>=${day}::date and starts<${day}::date+8 order by starts limit 1`);
    const result = await search(
      day,
      previous.flatMap((p) => p.leads || []),
    ).catch(() => {
      if (attempt < 2) throw Error("Pesquisa indisponível");
      return { count: 0, leads: [], partial: true };
    });
    result.leads = result.leads.filter(
      (l) => !entries.some((e) => duplicate(e, l)),
    );
    const story = race
      ? "Já escolheu a próxima corrida? Veja " +
        race.title +
        " em " +
        race.city +
        " (" +
        race.date +
        "). Confira os detalhes oficiais e salve a prova na MOVVA."
      : "Qual é sua próxima meta? Escolha um desafio na MOVVA e registre seu treino.";
    const priority =
      result.leads[0]?.next ||
      "Conferir a agenda com as embaixadoras antes de divulgar.";
    return {
      priority,
      partial: offline || result.partial,
      leads: result.leads,
      body: [
        "Fontes públicas encontradas: " +
          result.count +
          ". Novas pistas para verificar: " +
          result.leads.length +
          ".",
        ...result.leads.map((l) =>
          [l.title, l.url, leadText(l), l.next].join("\n"),
        ),
        queue,
        ...(businessDay
          ? deadlines
              .slice(0, 6)
              .map(
                (e) =>
                  "Revisar no Notion: " +
                  e.title +
                  (e.stage === "Em teste"
                    ? " · conferir data do piloto, resgates e retorno do balcão."
                    : e.stage === "Em conversa"
                      ? " · só retomar se houver interesse e tiverem passado cinco dias úteis."
                      : ""),
              )
          : []),
        ...agenda.map(v=>"Hoje · "+v.title),
        editorial(day),
        "Story para aprovação · " + story,
        "Embaixadores · mostrar a escolha na tela e usar o convite individual. Validar datas e condições antes de publicar. Inscrição no canal da organização.",
      ].join("\n\n"),
    };
  }
  const s = await growth(day),
    [y, w, p] = s.windows;
  const partial =
    offline || !s.current.metrics_since || s.current.metrics_since > p.start;
  const priority = (kind === "Resultados" && await officeBrief().catch(() => "")) || (s.current.leads
    ? "Revisar solicitações de patrocínio em aberto."
    : s.current.applications
      ? "Avaliar candidaturas sem enviar convites automaticamente."
      : s.current.pilots ? "Revisar pilotos próximos do vencimento com os parceiros."
      : s.current.cold ? "Verificar campanhas sem resgates nos últimos 14 dias." : experiment(s));
  if (kind === "Resultados") {
    const research = await one(
      sql`select payload from growth_jobs where day=${day} and kind='Pesquisa'`,
    );
    const late = s.current.radar_sent !== day;
    const lines = [
      formatReport(s),
      await osBrief().catch(()=>"MOVVA OS indisponível."),
      queue,
      priority,
      late
        ? "Verificar o Radar no Railway. Ainda sem aceite do relatório de hoje."
        : "",
      "Ontem · acessos atribuídos ao Instagram: " +
        (y.metrics?.instagram ?? "sem medição") +
        ". WhatsApp: " +
        (y.metrics?.whatsapp ?? "sem medição") +
        ".",
      "Pesquisa e conteúdo para revisão",
      research?.payload?.body || "Pesquisa pendente.",
    ];
    return {
      body: lines.filter(Boolean).join("\n\n"),
      priority,
      partial:
        partial || late || !research?.payload || research.payload.partial,
      numbers: indicators(s),
    };
  }
  const last = await one(
    sql`select payload->>'priority' as priority from growth_jobs where kind='Revisão semanal' and day<${day} and payload is not null order by day desc limit 1`,
  );
  const r = s.retention;
  const rate = r.previous
    ? ((100 * r.returning_accounts) / r.previous).toFixed(1) + "%"
    : "sem base anterior";
  const problem =
    w.accounts === 0
      ? "Aquisição ou barreira no cadastro."
      : w.participations === 0
        ? "Descoberta da campanha ou incentivo insuficiente."
        : "Uso em loja ou frequência de retorno.";
  const test = experiment(s);
  return {
    partial: partial || !r.previous,
    priority: test,
    numbers: indicators(s),
    body: [
      "Retorno semanal: " + rate + ". " + queue,
      "Semana anterior → recente. Cadastros " +
        p.accounts +
        " → " +
        w.accounts +
        ", indicações " +
        p.referred +
        " → " +
        w.referred +
        ", participações " +
        p.participations +
        " → " +
        w.participations +
        ", resgates " +
        p.redemptions +
        " → " +
        w.redemptions +
        ".",
      "Hipótese: " +
        problem +
        " Verificar amostra, efeito do calendário e uso interno antes de atribuir causa.",
      last?.priority
        ? "Teste anterior: " +
          last.priority +
          " Conferir execução e mudança nos números antes de repetir."
        : "Primeira revisão. Sem teste anterior confirmado.",
      "Experimento proposto para a próxima semana: " +
        test +
        " Comparar com a semana encerrada. Manter se o indicador subir e a equipe confirmar o resultado. Se cair, interromper e entrevistar participantes. Sem base suficiente, prolongar a observação.",
      "Não há confirmação automática de vendas ou renovação comercial.",
      formatReport(s),
    ].join("\n\n"),
  };
}

type Delivery = {
  build: typeof brief;
  email: typeof deliver;
  sync?: NonNullable<typeof notes>["sync"];
};
const production: Delivery = {
  build: brief,
  email: deliver,
  sync: notes?.sync,
};

// The worker holds a PostgreSQL advisory lock for the duration of each tick.
// Persist the exact email before delivery so retries have identical content.
export async function tick(local: string, io: Delivery = production) {
  const day = local.slice(0, 10);
  for (const kind of due(local)) {
    await q(
      sql`insert into growth_jobs(day,kind) values(${day},${kind}) on conflict do nothing`,
    );
  }
  const rows =
    await q(sql`select day::text as day,kind,payload,sent_at,attempts from growth_jobs
 where retry_at<=now() and (payload is null or (kind<>'Pesquisa' and sent_at is null) or (${!!io.sync} and synced_at is null))
 order by day desc,kind limit 8`);
  for (const row of rows) {
    const kind: Kind = row.kind,
      d: string = row.day;
    const key = sql`day=${d} and kind=${kind}`;
    let phase = "gerar";
    try {
      await observe("growth", async () => {
        let item: Edition = row.payload;
        if (!item) {
          item = await io.build(d, kind, row.attempts + 1);
          await q(
            sql`update growth_jobs set payload=${JSON.stringify(item)}::jsonb where ${key}`,
          );
        }
        if (kind !== "Pesquisa" && !row.sent_at) {
          phase = "email";
          const weekly = kind === "Revisão semanal";
          await io.email(
            (weekly ? "strategy-" : "growth-") + d,
            "MOVVA | " +
              (weekly ? "Revisão semanal" : "Crescimento diário") +
              " | " +
              d,
            item.body,
          );
          await q(sql`update growth_jobs set sent_at=now() where ${key}`);
        }
        if (io.sync) {
          phase = "notion";
          await io.sync(d, kind, item);
          await q(sql`update growth_jobs set synced_at=now() where ${key}`);
        }
        console.log(
          "Concluído",
          d,
          kind,
          item.partial ? "parcial" : "completo",
          io.sync ? "sincronizado" : "Notion em fila",
        );
      });
    } catch (e) {
      const status =
        e instanceof Error && /^Notion HTTP \d+$/.test(e.message)
          ? e.message
          : "falha";
      console.error(d, kind, phase, status);
      await q(
        sql`update growth_jobs set attempts=attempts+1,retry_at=now()+interval '10 minutes'*least(6,attempts+1) where ${key}`,
      );
    }
  }
}
