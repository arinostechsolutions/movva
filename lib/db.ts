import {recommended} from "./endorsement";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql, SQL } from "drizzle-orm";
import { readFileSync } from "node:fs";
import { dateAdd, check } from "./shared";
export const drawConfig = sql`case when t.giveaway is not null then jsonb_strip_nulls(jsonb_build_object(
  'prize',t.giveaway->'prize','prizes',t.giveaway->'prizes',
  'winnerCount',t.giveaway->'winnerCount','deadline',t.giveaway->'deadline')) end`;
export function rewards(athlete:string|null) {
 return sql`jsonb_strip_nulls(jsonb_build_object(
 'founder',case when exists(select 1 from athletes where id=${athlete} and founding_member_at is not null) then t.extras->'founder' end,
 'ambassador',case when exists(select 1 from ambassadors where athlete=${athlete} and active) then t.extras->'ambassador' end))`
}
export const eligible = sql`(k.issued at time zone 'America/Sao_Paulo'<(t.giveaway->>'deadline')::timestamp)`;
type Query = (s: SQL) => Promise<any[]>;
const state = globalThis as typeof globalThis & {
  movvaDb?: Promise<Query>;
};
async function connect(): Promise<Query> {
  if (process.env.DATABASE_URL || process.env.NODE_ENV === "production") {
    check(process.env.DATABASE_URL, "Configure DATABASE_URL.");
    const db = drizzle(postgres(process.env.DATABASE_URL, { max: 5 }));
    return async (s) => Array.from(await db.execute(s));
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle: local } = await import("drizzle-orm/pglite");
  const pg = new PGlite();
  await pg.exec(readFileSync("schema.sql", "utf8"));
  const d = local(pg);
  const query: Query = async (s) => (await d.execute(s)).rows;
  return query;
}
export async function q(s: SQL) {
  const db = await (state.movvaDb ??= connect());
  return db(s);
}
export async function one(s: SQL) {
  return (await q(s))[0];
}
export async function current(day: string) {
  const month = day.slice(0, 7) + "-01";
  return (
    (await one(sql`select id from challenges where month=${month}`)) ||
    (await one(
      sql`insert into challenges(month,title) values(${month},'Desafios do mês') on conflict(month) do update set month=excluded.month returning id`,
    ))
  );
}
export async function summary(
  day: string,
  c: any,
  a: any,
  admin: boolean,
  reportMonth: string,
) {
  const athlete = a?.id ?? null;
  const events = await q(
    sql`select e.*,${recommended} as recommended,checked::text checked_date,lower(organizer) org,to_char(starts,'YYYY-MM-DD"T"HH24:MI') as starts_text from radar_events e where ${admin} or (starts>=${day}::date and starts<${dateAdd(day, 7)}::date) order by starts`,
  );
  const feedback =
    await q(sql`select f.id,f.organizer,f.edition,to_char(f.day,'YYYY-MM-DD') as day,
  case when f.url like 'https://example.invalid/%' then null else f.url end url,f.sample,f.counts,f.ai_assisted,lower(f.organizer) as org
  from event_feedback f where ${admin} or exists(select 1 from radar_events r where r.kind='Prova' and lower(r.organizer)=lower(f.organizer) and r.starts>=${day}::date and r.starts<${dateAdd(day, 7)}::date) order by f.day desc`);
  const partners = await q(
    sql`select s.*,exists(select 1 from contact_requests r where r.sponsor_id=s.id) as founder,p.benefit,p.active, sum(k.clicks)::int clicks,count(k.code)::int issued,count(k.used)::int used from sponsors s join coupons p on p.sponsor=s.id left join coupon_claims k on k.coupon=p.id and k.challenge in (select t.challenge from challenge_slots t join challenges ch on ch.id=t.challenge where t.coupon=p.id and coalesce(t.starts_on,ch.month)<${reportMonth}::date+interval '1 month' and coalesce(t.ends_on,(ch.month+interval '1 month - 1 day')::date)>=${reportMonth}::date) where p.active or ${admin} or exists(select 1 from coupon_claims old where old.athlete=${athlete} and old.coupon=p.id and old.challenge in (select challenge from challenge_slots where coupon=p.id and (challenge=${c.id} or ${day}::date between starts_on and ends_on)) and old.issued is not null) group by s.id,p.id order by s.master desc,s.name`,
  );
  const drawFields = sql`${drawConfig} as giveaway,t.outcome,k.ticket,${eligible} as eligible`;
  const pastDraws =
    athlete && !admin
      ? await q(
          sql`select t.id,t.title,c.month::text as month,${drawFields} from challenge_slots t join challenges c on c.id=t.challenge join coupon_claims k on k.coupon=t.coupon and k.challenge=t.challenge where k.athlete=${athlete} and k.ticket is not null and t.giveaway is not null and coalesce(t.ends_on,(c.month+interval '1 month - 1 day')::date)<${day}::date order by c.month desc`,
        )
      : [];
  const slots =
    await q(sql`select t.id,case when ${admin} then t.xmin::text end as revision,t.starts_on::text as begin,t.ends_on::text as finish,t.trial,
 case when ${admin} then (select count(*)::int from coupon_claims m where m.challenge=t.challenge and m.coupon=t.coupon and m.issued is not null) end issued,
 case when ${admin} then (select count(*)::int from coupon_claims m where m.challenge=t.challenge and m.coupon=t.coupon and m.used is not null) end redeemed,
 case when ${admin} then t.fee end fee,case when ${admin} then t.extras when k.used is not null then k.extras else ${rewards(athlete)} || coalesce(k.extras,'{}'::jsonb) end extras,p.sponsor,t.walk_goal,
 (select cardinality(e.days) from walk_entries e where e.slot=t.id and e.athlete=${admin?null:athlete}) as walk_days,
 ${day}::date+4<=coalesce(t.ends_on,(c.month+interval '1 month - 1 day')::date) as walk_open,
 t.title,t.proposal,t.benefit,t.banner,t.status,c.month::text as month,k.code,k.used,${drawFields}
 from challenge_slots t join coupons p on p.id=t.coupon join challenges c on c.id=t.challenge
 left join coupon_claims k on k.coupon=p.id and k.challenge=c.id and k.athlete=${admin ? null : athlete}
 where ${admin} or (coalesce(${day}::date between t.starts_on and t.ends_on,c.id=${c.id}) and ((t.status='approved' and p.active) or k.issued is not null))
 order by c.month desc,t.title`);
  return {
    day,
    admin,
    radarCopy: !admin && !a ? (await one(sql`select report->>'copy' as copy from market_reports join office_policy using(revision) where not paused and ready and created>now()-interval '24 hours' order by created desc limit 1`))?.copy : undefined,
    weatherCalls: admin
      ? (
          await one(
            sql`select coalesce(sum(attempts),0)::int as n from weather_cache where period=to_char(now() at time zone 'UTC','YYYY-MM')`,
          )
        ).n
      : undefined,
    feedback: admin ? feedback : undefined,
    events: events.map((e) => ({
      ...e,
      starts: e.starts_text,
      checked: e.checked_date,
      feedback:
        e.kind === "Prova" ? feedback.filter((p) => p.org === e.org) : [],
    })),
    partners,
    slots,
    pastDraws,
    name: a?.name || "",
  };
}
