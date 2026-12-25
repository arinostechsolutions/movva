import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";

// Jornada no app (navegador e iPhone). O aparelho tem um código aleatório próprio, sem ligação com a conta.
// Só entram nomes fixos de telas, campos e erros: textos livres são recusados pelo formato.
export const platforms = ["app-ios", "app-android", "pwa-android", "pwa-ios", "web-android", "web-ios", "pwa-outro", "web-outro"] as const;
const kinds = ["open", "step", "screen", "left", "fill", "field", "form", "auth", "done", "act", "fail", "crash", "install"] as const;
export const retention = 90;
const batch = z.object({
  device: z.uuid(),
  erase: z.boolean().optional(),
  platform: z.enum(platforms),
  build: z.string().regex(/^[\w.-]{0,20}$/).catch(""),
  events: z
    .array(
      z.object({
        n: z.number().int().min(1).max(1e9),
        ago: z.number().min(0).catch(0),
        kind: z.enum(kinds),
        detail: z.string().regex(/^[\w.:@-]{0,60}$/),
        ms: z.number().int().min(0).max(1800000).optional(),
      }),
    )
    .max(50),
});
let cleaned = 0;
export async function recordJourney(raw: unknown) {
  const b = batch.parse(raw);
  if (b.erase) {
    await q(sql`delete from journey_events where device=${b.device}`);
    return { ok: true };
  }
  if (Date.now() - cleaned > 6 * 3600000) {
    cleaned = Date.now();
    await q(sql`delete from journey_events where at<now()-make_interval(days=>${retention}::int)`);
  }
  if (b.events.length)
    // Reenvio por falha de conexão não conta duas vezes.
    await q(sql`insert into journey_events(device,n,at,platform,build,kind,detail,ms) values ${sql.join(
      b.events.map(
        (e) => sql`(${b.device}::uuid,${e.n}::int,now()-make_interval(secs=>${Math.min(e.ago, 7 * 86400000) / 1000}::float8),${b.platform},${b.build},${e.kind},${e.detail},${e.ms ?? null}::int)`,
      ),
      sql`,`,
    )} on conflict do nothing`);
  return { ok: true };
}

// Ordem do cadastro. A etapa de Saúde só existe no iPhone.
export const steps = ["inicio", "saude", "nome", "nascimento", "genero", "cidade", "objetivo", "nivel", "medidas", "local", "equipamentos", "rotina", "resumo", "cadastro"] as const;
export const journeyQuery = z.object({
  days: z.union([z.literal(1), z.literal(7), z.literal(30)]),
  from: z.enum(["", "app", "app-android", "web-android", "web-ios"]).catch(""),
});
export async function journeyReport(raw: unknown) {
  const { days, from } = journeyQuery.parse(raw);
  const where =
    from === "app" ? sql`platform='app-ios'` : from === "app-android" ? sql`platform='app-android'` : from === "web-android" ? sql`platform in ('web-android','pwa-android')` : from === "web-ios" ? sql`platform in ('web-ios','pwa-ios')` : sql`true`;
  const base = sql`select * from journey_events where at>=now()-make_interval(days=>${days}::int) and ${where}`;
  // Quem começou o cadastro no período e onde parou. Menos de 30 minutos parado ainda conta como em andamento.
  const cohort = sql`ev as (${base}), begun as (select device,min(n) as first from ev where kind='step' and detail='inicio' group by device),
    flow as (select e.* from ev e join begun b on b.device=e.device and e.n>=b.first),
    people as (select device,bool_or(kind='done') as done,
      bool_or(kind='auth' and detail like '%:ok') as inside,max(at)<now()-interval '30 minutes' as idle,
      (array_agg(detail order by n desc) filter (where kind='step'))[1] as last from flow group by device)`;
  const [totals, funnel, stops, times, fills, fields, auth, screens, acts, problems, install, places, back, since] = await Promise.all([
    one(sql`with ${cohort} select (select count(distinct device)::int from ev) as devices,(select count(*)::int from ev where kind='open' and detail='abriu') as opens,
      count(*)::int as begun,count(*) filter (where done)::int as done,count(*) filter (where inside and not done)::int as existing,
      count(*) filter (where not done and not inside and idle)::int as stopped,count(*) filter (where not done and not inside and not idle)::int as going from people`),
    q(sql`with ${cohort} select detail as step,count(distinct device)::int as devices from flow where kind='step' group by detail`),
    q(sql`with ${cohort} select last as step,count(*)::int as devices from people where not done and not inside and idle group by last`),
    q(sql`with ev as (${base}) select detail as step,round(percentile_cont(.5) within group (order by ms))::int as ms from ev where kind='left' and ms is not null group by detail`),
    q(sql`with ev as (${base}) select detail,count(distinct device)::int as devices from ev where kind='fill' group by detail`),
    q(sql`with ev as (${base}) select detail,count(distinct device)::int as devices from ev where kind='field' group by detail`),
    q(sql`with ev as (${base}) select detail,count(*)::int as times,count(distinct device)::int as devices from ev where kind='auth' group by detail order by times desc`),
    q(sql`with ev as (${base}) select detail as screen,count(*)::int as times,count(distinct device)::int as devices from ev where kind='screen' group by detail order by devices desc,times desc`),
    q(sql`with ev as (${base}) select detail,count(*)::int as times,count(distinct device)::int as devices from ev where kind='act' group by detail order by devices desc,times desc limit 40`),
    q(sql`with ev as (${base}) select kind,detail,count(*)::int as times,count(distinct device)::int as devices,max(build) as build,max(at)::text as last from ev where kind in ('fail','crash') group by kind,detail order by devices desc,times desc limit 40`),
    q(sql`with ev as (${base}) select detail,count(distinct device)::int as devices from ev where kind='install' group by detail`),
    q(sql`with ev as (${base}) select platform,count(distinct device)::int as devices from ev group by platform order by devices desc`),
    // Volta ao app: só entra na conta quem já teve tempo de voltar.
    one(sql`with days as (select distinct device,(at at time zone 'America/Sao_Paulo')::date as d from journey_events where ${where}),
      firsts as (select device,min(d) as f from days group by device), today as (select (now() at time zone 'America/Sao_Paulo')::date as t)
      select count(*) filter (where f<t)::int as d1of,count(*) filter (where f<t and exists(select from days x where x.device=firsts.device and x.d=f+1))::int as d1,
        count(*) filter (where f<t-6)::int as d7of,count(*) filter (where f<t-6 and exists(select from days x where x.device=firsts.device and x.d between f+1 and f+7))::int as d7
      from firsts,today where f>=t-37`),
    one(sql`select min(at)::text as at from journey_events`),
  ]);
  return { ...totals, funnel, stops, times, fills, fields, auth, screens, acts, problems, install, platforms: places, back, since: since?.at ?? null };
}
