import {recommended} from "./endorsement";
import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { check } from "./shared";
import { clockRJ, stages } from "./races";
import { eventSchema } from "./ai";
import { organizer } from "./comments";

const optionalTime = z
  .union([z.literal(""), z.iso.datetime({ local: true, precision: -1 })])
  .nullish()
  .transform((s) => s || null);
export const raceSchema = {
  price: z
    .union([z.literal(""), z.string().regex(/^\d{1,6}([.,]\d{1,2})?$/)])
    .nullish()
    .transform((s) =>
      s ? Math.round(Number(s.replace(",", ".")) * 100) : null,
    ),
  website: z
    .union([
      z.literal(""),
      z
        .url({ protocol: /^https$/ })
        .max(1000)
        .refine((s) => {
          const u = new URL(s);
          return !u.username && !u.password;
        }),
    ])
    .default(""),
  registration: z.enum(stages).default("A confirmar"),
  opens: optionalTime,
  closes: optionalTime,
  ends: optionalTime,
};
const field = z.string().trim().min(1).max(100);
// Same validation for the admin form and the agent import.
export const eventInput = eventSchema.extend({
  ...raceSchema,
  organizer: organizer.default(""),
  title: field,
  city: field,
  place: field,
  starts: z.iso.datetime({ local: true }),
  details: z.string().max(1000),
});
export type EventInput = z.infer<typeof eventInput>;
export const datesMessage = "Confira as datas de inscrição, largada e término.";
export function datesOk(e: EventInput) {
  return (
    (!e.ends || e.ends > e.starts) &&
    (!e.opens || e.opens < e.starts) &&
    (!e.closes || e.closes <= e.starts) &&
    (!e.opens || !e.closes || e.opens < e.closes)
  );
}
const nowRJ = sql`(now() at time zone 'America/Sao_Paulo')`;
// Mirrors the "Realizado" rule of stage() in lib/races.ts.
export const finished = sql`(case when coalesce(e.ends,'')<>'' then e.ends<=to_char(${nowRJ},'YYYY-MM-DD"T"HH24:MI') else e.starts::date<${nowRJ}::date end)`;
export const pageSize = 30;
// Public catalog pages. Upcoming is bounded by time; history is paginated by (starts,id) keyset.
export async function catalogPage(
  scope: "upcoming" | "past",
  cursor?: { starts: string; id: string },
) {
  if (scope === "upcoming") {
    const items = await catalog(sql`not ${finished}`);
    const hot = new Set(
      (await hotEvents()).map((r: { event_id: string }) => r.event_id),
    );
    return { items: items.map((e) => ({ ...e, hot: hot.has(e.id) })) };
  }
  const items = await catalog(
    cursor
      ? sql`${finished} and (e.starts,e.id)<(${cursor.starts}::timestamp,${cursor.id}::uuid)`
      : finished,
    sql`e.starts desc,e.id desc`,
    pageSize + 1,
  );
  const more = items.length > pageSize;
  if (more) items.pop();
  const last = items.at(-1);
  return {
    items,
    next: more && last ? last.starts + "|" + last.id : null,
  };
}
// "Em alta": the 5 most viewed upcoming events of the last 7 days, with at least 10 views.
export const hotMin = 10;
function hotEvents() {
  return q(sql`select v.event_id from event_views v join radar_events e on e.id=v.event_id
 where v.day>=(${nowRJ})::date-6 and not ${finished} and e.registration <> 'Cancelado'
 group by v.event_id having sum(v.views)>=${hotMin} order by sum(v.views) desc limit 5`);
}
export async function countView(event: string) {
  await q(sql`insert into event_views(event_id,day,views) select id,(${nowRJ})::date,1 from radar_events where id=${event}
 on conflict(event_id,day) do update set views=event_views.views+1`);
}
export function catalogItem(id: string) {
  return catalog(sql`e.id=${id}`).then((r) => r[0] ?? null);
}
export function organizers() {
  return q(sql`select min(trim(organizer)) as name,count(*)::int as races from radar_events
 where kind='Prova' and trim(organizer)<>'' group by lower(trim(organizer)) order by 1`);
}
async function catalog(
  where: SQL = sql`true`,
  order: SQL = sql`e.starts,e.id`,
  limit = 10000,
) {
  return q(sql`select ${recommended} as recommended,e.id,e.title,e.place,e.city,e.sport,e.kind,e.organizer,e.details,e.price,e.website,e.registration,e.opens,e.closes,e.ends,e.sample,e.checked::text as checked,e.info-'reports'-'summary'-'editorial'-'insightVersion' as info,
 case when not coalesce((e.info->>'unconfirmed')::boolean,false) then
 (select jsonb_agg(jsonb_build_object('type',x->>'type','topic',x->>'topic')) from jsonb_array_elements(e.info->'reports') x where x->>'type' in ('Positivo','Negativo')) end as topics,
 to_char(e.starts,'YYYY-MM-DD"T"HH24:MI') as starts,round(avg(r.stars),1)::float score,count(r.id)::int votes
 from radar_events e left join event_reviews r on e.id=r.event_id and r.status='approved'
 where e.kind in ('Prova','Treino') and ${where} group by e.id order by ${order} limit ${limit}`);
}
export async function opinions(event: string, athlete: string | null) {
  const race = await one(
    sql`select lower(organizer) org from radar_events where id=${event} and kind='Prova'`,
  );
  check(race, "Prova indisponível.");
  const feedback = !race.org
    ? []
    : await q(
        sql`select id,organizer,edition,to_char(day,'YYYY-MM-DD') as day,case when url like 'https://example.invalid/%' then null else url end url,sample,counts,ai_assisted from event_feedback where lower(organizer)=${race.org} order by day desc`,
      );
  const stats =
    await one(sql`select count(*) filter(where event_id=${event})::int votes,round(avg(stars) filter(where event_id=${event}),1)::float score,
 count(*)::int total, round(avg(stars),1)::float average,count(distinct event_id)::int races
 from event_reviews r join radar_events e on r.event_id=e.id where r.status='approved' and (event_id=${event} or (lower(e.organizer)=${race.org} and e.organizer<>''))`);
  const reviews = await q(
    sql`select r.id,a.name,r.stars,r.comment,r.status,coalesce(r.athlete=${athlete},false) mine,to_char(r.created_at at time zone 'America/Sao_Paulo','DD/MM/YYYY') posted from event_reviews r join athletes a on r.athlete=a.id where r.event_id=${event} and (r.status='approved' or r.athlete=${athlete}) order by mine desc,r.created_at desc`,
  );
  const history = race.org
    ? await q(
        sql`select r.id,a.name,e.title,to_char(e.starts,'DD/MM/YYYY') posted,r.stars,r.comment from event_reviews r join radar_events e on r.event_id=e.id join athletes a on a.id=r.athlete where lower(e.organizer)=${race.org} and r.status='approved' and r.event_id<>${event} order by r.created_at desc limit 10`,
      )
    : [];
  const evidence =
    await one(sql`select p.title,p.starts::date::text as day,p.info->'reports' reports,p.info->'summary' as summary,
    case when p.id=e.id then 'current' when e.info->'prior' ? p.starts::date::text then 'previous' else 'organizer' end as scope
    from radar_events e join radar_events p on p.id=e.id or
      (lower(p.organizer)=lower(e.organizer) and e.organizer<>'' and p.starts<e.starts and p.starts<now() at time zone 'America/Sao_Paulo' and p.starts>=e.starts-interval '24 months')
    where e.id=${event} and jsonb_array_length(p.info->'reports')>0 and not coalesce((p.info->>'unconfirmed')::boolean,false)
    order by (p.id=e.id) desc, coalesce(e.info->'prior' ? p.starts::date::text,false) desc,p.starts desc limit 1`);
  return { reviews, stats, feedback, history, evidence };
}
export async function rate(payload: unknown, athlete: string) {
  const b = z
    .object({
      event: z.uuid(),
      stars: z.number().int().min(1).max(5),
      comment: z.string().trim().min(10).max(1000),
      participated: z.literal(true),
    })
    .parse(payload);
  const now = clockRJ();
  const found =
    await one(sql`insert into event_reviews(event_id,athlete,stars,comment)
 select id,${athlete},${b.stars},${b.comment} from radar_events where id=${b.event} and kind='Prova' and registration<>'Cancelado' and not coalesce((info->>'unconfirmed')::boolean,false)
 and coalesce(ends::timestamp,starts::date+interval '1 day')<=${now}::timestamp
 on conflict(event_id,athlete) do update set stars=excluded.stars,comment=excluded.comment,status='pending',created_at=now() where event_reviews.status='rejected' returning id`);
  check(
    found,
    "A prova precisa ter terminado e só aceita uma avaliação por perfil.",
  );
  return {};
}
export async function moderation() {
  return q(
    sql`select r.id,a.name,r.stars,r.comment,e.title,to_char(e.starts,'DD/MM/YYYY') posted,r.status from event_reviews r join athletes a on a.id=r.athlete join radar_events e on e.id=r.event_id where r.status in ('pending','approved') order by (r.status='pending') desc,r.created_at desc`,
  );
}
