import { dateAdd } from "../lib/shared";
import { usd } from "./radar-cost";
import type postgres from "postgres";

type Entry = {
  id: string;
  title: string;
  city: string;
  starts: string;
  price: number | null;
  registration: string;
  organizer: string;
  kits: string;
  pickup: string;
  summary: string;
  highlight?: string;
  circuit?: string;
  details: string;
  kind: string;
  coverage: string;
  reports: number;
};
const clean = (s: unknown) =>
  String(s ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, 400);
const label = (r: Entry) => [r.starts, r.title, r.city].map(clean).join(" · ");
const money = (n: number | null) =>
  n == null
    ? "a confirmar"
    : (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function changes(previous: Entry[] | null, entries: Entry[]) {
  if (!previous)
    return [
      "Primeiro registro da agenda. As comparações começam no próximo relatório.",
    ];
  const old = new Map(previous.map((e) => [e.id, e]));
  const result: string[] = [];
  for (const e of entries) {
    const p = old.get(e.id);
    if (!p) {
      result.push("+ " + label(e));
      continue;
    }
    old.delete(e.id);
    const fields = [];
    if (e.price !== p.price)
      fields.push(money(p.price) + " → " + money(e.price));
    for (const [k, name] of Object.entries({
      title: "nome",
      city: "cidade",
      starts: "data",
      registration: "inscrições",
      organizer: "organização",
      pickup: "retirada",
      kits: "kits",
      summary: "síntese",
      highlight: "diferencial",
      circuit: "circuito",
      details: "detalhes",
    })) {
      const key = k as keyof Entry;
      if ((p[key] ?? "") !== (e[key] ?? ""))
        fields.push(
          name +
            (["kits", "summary", "details"].includes(k)
              ? ""
              : " (" + clean(p[key]) + " → " + clean(e[key]) + ")"),
        );
    }
    if (fields.length) result.push(label(e) + " · " + fields.join(", "));
  }
  return result.concat(
    [...old.values()].map((e) => "Saiu da agenda · " + label(e)),
  );
}
export async function deliver(day: string, subject: string, text: string) {
  const {
    RESEND_API_KEY: key,
    RESEND_FROM_EMAIL: from,
    RADAR_REPORT_TO: to,
  } = process.env;
  if (!key || !from || !to) throw Error("Configuração de e-mail ausente");
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(12000),
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          "Idempotency-Key": "movva-radar-" + day,
        },
        body: JSON.stringify({
          from: "MOVVA <" + from + ">",
          to: [to],
          subject,
          text,
        }),
      });
      if (r.ok) {
        const data = await r.json();
        if (data.id) return String(data.id);
      }
      console.warn("Resend HTTP", r.status);
      if (r.status < 500 && r.status !== 429) break;
    } catch {
      console.warn("Falha de conexão com o Resend");
    }
    if (i < 2)
      await new Promise((resolve) => setTimeout(resolve, 2000 * (i + 1)));
  }
  throw Error("Relatório não enviado");
}
type Check = {
  task: string;
  status: string;
  reason: string | null;
  title: string | null;
};
function taskName(row: Check) {
  const [key, a, b] = row.task.split(":");
  const names: Record<string, string> = {
    plan: "Planejamento diário",
    cron: "Execução geral",
    mail: "E-mail",
    discover: "Novas provas",
    prices: "Preços",
    local: "Inscrições locais",
    "social-events": "Redes sociais",
    circuits: "Circuitos",
    organizers: "Organizadoras",
    insights: "Diferenciais",
    reports: "Síntese",
    social: "Relatos",
    alert: "Alerta",
    platform: a,
    clubs: [
      "Grupos de Araruama e entorno",
      "Grupos de Cabo Frio e entorno",
      "Grupos de São Pedro e entorno",
    ][Number(b)],
  };
  return (names[key] || key) + (row.title ? " · " + row.title : "");
}
export function healthText(rows: Check[], failures: number) {
  const failed = rows.filter((r) => r.status !== "ok");
  const recovered = rows.filter((r) => r.status === "ok" && r.reason);
  const state = rows.some((r) => r.status === "critical")
    ? "Falha crítica"
    : failures || failed.length
      ? "Cobertura parcial"
      : rows.length
        ? "Concluído"
        : "Sem tarefas registradas";
  const describe = (r: Check) =>
    taskName(r) + " · " + (r.reason || "Sem conclusão registrada");
  return {
    state,
    lines: [
      "SAÚDE DO RADAR · " + state,
      rows.length -
        failed.length +
        " de " +
        rows.length +
        " tarefas concluídas",
      "Pendentes ou com falha · " + failed.length,
      ...failed.map(describe),
      "Recuperadas · " + recovered.length,
      ...recovered.map(describe),
    ],
  };
}
export async function dailyHealth(
  db: postgres.Sql,
  day: string,
  failures: number,
) {
  const previous = dateAdd(day, -1);
  const rows = await db<(Check & { day: string })[]>`with history as (
 select distinct on(day,task) day,task,status,
 string_agg(nullif(reason,''),' → ') over(partition by day,task order by id rows between unbounded preceding and unbounded following) reason
 from radar_log where day between ${previous} and ${day} order by day,task,id desc)
 select h.day::text as day,h.task,h.status,h.reason,e.title from history h left join radar_events e on e.id::text=case when split_part(task,':',1) in ('alert','reports') then split_part(task,':',2) when split_part(task,':',1)='social' then split_part(task,':',3) end order by h.task`;
  const totals =
    await db`select day::text as day,sum(micro_usd) as cost from radar_usage where day between ${previous} and ${day} group by day`;
  const cost = (date: string) =>
    usd(Number(totals.find((t) => t.day === date)?.cost ?? 0));
  const health = healthText(
    rows.filter((r) => r.day === day),
    failures,
  );
  const yesterday = rows.filter(
    (r) => r.day === previous && (r.reason || r.status !== "ok"),
  );
  return {
    state: health.state,
    lines: [
      ...health.lines,
      "Custo estimado do Radar hoje até o envio · " + cost(day),
      "Total estimado de ontem (" +
        previous +
        ") · " +
        cost(previous) +
        " · inclui reprocessamentos",
      ...yesterday.map(
        (r) =>
          "Ontem · " +
          (r.status === "ok" ? "recuperada" : "pendente") +
          " · " +
          taskName(r) +
          " · " +
          (r.reason || "sem conclusão"),
      ),
    ],
  };
}

export async function report(
  db: postgres.Sql,
  day: string,
  failures: number,
  sources: number,
  usage = "",
) {
  if (!process.env.RADAR_REPORT_TO) return;
  await db`create table if not exists radar_daily_mail(day date primary key, snapshot jsonb not null, subject text not null, body text not null, receipt text, sent_at timestamptz)`;
  const [existing] =
    await db`select receipt from radar_daily_mail where day=${day}`;
  if (existing?.receipt) {
    console.log("Relatório já enviado", day);
    return;
  }
  const entries = await db<
    Entry[]
  >`select id,title,city,kind,organizer,to_char(starts,'YYYY-MM-DD HH24:MI') starts,price,registration,info->>'highlight' highlight, concat_ws(' · ',info#>>'{circuit,name}',info#>>'{circuit,stage}',info#>>'{circuit,context}') circuit, info->>'pickup' pickup,md5((info->'kits')::text) kits,md5(info->>'summary') summary,md5(concat_ws('|',details,place,website,opens,closes,info->>'distance')) details,
 case when coalesce((info->>'unconfirmed')::boolean,false) then 0 else coalesce(jsonb_array_length(info->'reports'),0) end reports,
 (select case when p.id=e.id then 'própria' when e.info->'prior' ? p.starts::date::text then 'edição anterior' else 'organizadora' end from radar_events p where (p.id=e.id or (lower(p.organizer)=lower(e.organizer) and e.organizer<>'' and p.starts<e.starts and p.starts<now() at time zone 'America/Sao_Paulo' and p.starts>=e.starts-interval '24 months')) and jsonb_array_length(p.info->'reports')>0 and not coalesce((p.info->>'unconfirmed')::boolean,false) order by (p.id=e.id) desc,coalesce(e.info->'prior' ? p.starts::date::text,false) desc,p.starts desc limit 1) coverage
 from radar_events e order by e.starts,e.title`;
  const [last] =
    await db`select snapshot,day::text as date from radar_daily_mail where day<${day} and receipt is not null order by day desc limit 1`;
  const draft =
    await db`select category,payload,dismissed,(created at time zone 'America/Sao_Paulo')::date=${day}::date fresh from radar_drafts where not dismissed or payload->'decision'->>'day'=${day} or (created at time zone 'America/Sao_Paulo')::date=${day}::date order by created desc`;
  const [stats] =
    await db`select (select count(*) from run_clubs) clubs,(select count(*) from personal_challenges) joins,(select count(*) from challenge_slots t join challenges c on t.challenge=c.id where status='approved' and coalesce(${day}::date between t.starts_on and t.ends_on,c.month=date_trunc('month',${day}::date))) campaigns, count(issued) issued,count(used) used,coalesce(sum(clicks),0) clicks from coupon_claims`;
  const races = entries.filter((e) => e.kind === "Prova"),
    next = races.filter(
      (e) => e.starts >= day && e.registration !== "Cancelado",
    ),
    missing = next.filter((e) => !e.coverage);
  const pending = draft.filter((d) => !d.dismissed),
    fresh = draft.filter((d) => d.fresh);
  const published = draft.filter(
    (d) =>
      d.dismissed &&
      d.payload?.decision?.day === day &&
      d.payload.decision.eventId,
  );
  const delta = changes(last?.snapshot ?? null, entries);
  const section = (heading: string, lines: string[]) =>
    "\n" + heading + "\n" + (lines.join("\n") || "Nenhum registro.");
  const describe = (d: (typeof draft)[number]) => {
    const p = d.payload ?? {};
    return [
      clean(d.category) + " · " + clean(p.title || p.edition || p.event?.title),
      !d.dismissed
        ? "Motivo · " +
          (p.decision?.day === day
            ? clean(p.decision.reason)
            : "Sem validação concluída hoje")
        : "",
      clean(p.note),
      p.whatsapp
        ? "WhatsApp · confirmar o canal oficial antes de publicar"
        : "",
      clean(p.url || p.event?.website || p.urls?.[0]),
    ]
      .filter(Boolean)
      .join("\n");
  };
  const health = await dailyHealth(db, day, failures);
  const subject =
    "MOVVA | Radar " +
    day.split("-").reverse().join("/") +
    " · " +
    published.length +
    " publicados automaticamente · " +
    pending.length +
    " pendentes" +
    " · " +
    health.state;
  const ending =
    await db`select s.name,to_char(t.ends_on,'DD/MM/YYYY') as finish from challenge_slots t join coupons c on c.id=t.coupon join sponsors s on s.id=c.sponsor join contact_requests r on r.sponsor_id=s.id where t.trial and r.paid_from is null and t.ends_on between ${day}::date and ${day}::date+4 order by t.ends_on`;
  const body = [
    subject,
    ...health.lines,
    usage,
    ...ending.map(
      (r) =>
        "Fim do período gratuito · " +
        clean(r.name) +
        " · " +
        r.finish +
        " · Confira em Parceiros",
    ),
    next.filter((e) => e.highlight).length +
      " provas futuras com diferencial e " +
      next.filter((e) => e.circuit).length +
      " ligadas a circuitos.",
    (sources
      ? sources + " URLs distintas consultadas nesta execução."
      : "Nenhuma nova URL nesta execução. As tarefas já concluídas no dia não são repetidas.") +
      " A busca externa é seletiva. A comparação cobre toda a agenda cadastrada.",
    section(
      "PUBLICADOS AUTOMATICAMENTE · " + published.length,
      published.map((d) => {
        const id = d.payload.decision.eventId;
        const entry = entries.find((e) => e.id === id);
        return [
          entry ? label(entry) : clean(d.payload.title),
          clean(d.payload.url),
          "https://movvaaplicativo.com.br/?prova=" + id,
        ].join("\n");
      }),
    ),
    section("PENDENTES · " + pending.length, pending.map(describe)),
    section(
      "TODAS AS ALTERAÇÕES DA AGENDA" + (last ? " DESDE " + last.date : ""),
      delta,
    ),

    section("COBERTURA", [
      entries.length +
        " eventos · " +
        races.length +
        " provas · " +
        stats.clubs +
        " grupos",
      races.reduce((n, e) => n + e.reports, 0) +
        " relatos ou temas · " +
        races.filter((e) => e.summary).length +
        " sínteses publicadas",
      next.length +
        " provas a partir de hoje · " +
        (next.length - missing.length) +
        " com relatos próprios ou históricos · " +
        missing.length +
        " sem relatos",
      next.filter((e) => e.price == null).length +
        " sem preço · " +
        next.filter((e) => !e.organizer).length +
        " sem organizadora · " +
        next.filter((e) => !e.pickup || /não informad/i.test(e.pickup)).length +
        " sem informação de retirada",
    ]),
    section(
      "PRÓXIMAS PROVAS E TREINOS",
      entries
        .filter((e) => e.starts >= day && e.registration !== "Cancelado")
        .map(
          (e) =>
            label(e) +
            " · " +
            money(e.price) +
            " · " +
            clean(e.registration) +
            (e.kind === "Prova" ? " · " + (e.coverage || "sem relatos") : ""),
        ),
    ),
    section("DESAFIOS E RECOMPENSAS", [
      stats.campaigns + " campanhas aprovadas no mês",
      "Acumulado · " +
        stats.joins +
        " adesões a desafios pessoais · " +
        stats.clicks +
        " cliques · " +
        stats.issued +
        " cupons emitidos · " +
        stats.used +
        " resgates",
    ]),
    "\nRevisar sugestões em https://movvaaplicativo.com.br/admin",
  ].join("\n");
  await db`insert into radar_daily_mail(day,snapshot,subject,body) values(${day},${db.json(entries)},${subject},${body}) on conflict do nothing`;
  const [mail] =
    await db`select subject,body from radar_daily_mail where day=${day}`;
  const id = await deliver(day, mail.subject, mail.body);
  await db`update radar_daily_mail set receipt=${id},sent_at=now() where day=${day}`;
  console.log(
    "Relatório aceito pelo Resend",
    day,
    id,
    "achados",
    fresh.length,
    "fila",
    pending.length,
  );
}
