import { sql } from "drizzle-orm";
import { z } from "zod";
import { q, one } from "./db";
import { firstPaths, runBands, labels, type Metric } from "./metrics";
import { sponsorSubject } from "./pricing";
import { today, dateAdd } from "./shared";
export const runReport = z.object({
  consent:z.literal(true),
  pace:z.enum(["runPace1","runPace2","runPace3"]),
  hill:z.enum(["runHill1","runHill2","runHill3"]).optional(),
}).strict();
export const batch = z
  .array(z.enum(Object.keys(labels).filter(key=>!Object.hasOwn(runBands,key)) as [Metric, ...Metric[]]))
  .min(1)
  .max(30);
export async function recordMetrics(events: Metric[]) {
  const rows = Array.from(new Set(events))
    .sort()
    .map(
      (key) =>
        sql`(${today()}::date,${key},${events.filter((v) => v === key).length})`,
    );
  await q(
    sql`insert into app_metrics(day,metric,hits) values ${sql.join(rows, sql`,`)} on conflict(day,metric) do update set hits=app_metrics.hits+excluded.hits`,
  );
}
export async function firstStep(athlete: string, input: unknown) {
  const choice = z
    .enum(["shown", "skip", "race", "challenge", "community"])
    .parse(input);
  await q(sql`update first_steps set shown_at=coalesce(shown_at,now()),
    choice=nullif(${choice}::text,'shown'),
    chosen_at=case when ${choice}::text<>'shown' then now() end
    where athlete=${athlete} and choice is null and registered_at>now()-interval '1 day'`);
  return {};
}
async function activation(since: ReturnType<typeof sql>) {
  const rows =
    await q(sql`select choice,count(*)::int as chosen,count(completed_at)::int as completed,
    count(requested_at)::int as requested,
    count(*) filter(where chosen_at+interval '7 days'<=now() and completed_at is null and requested_at is null)::int as expired
    from first_steps where registered_at>=${since} and shown_at is not null group by choice`);
  return {
    shown: rows.reduce((sum, r) => sum + r.chosen, 0),
    skipped: rows.find((r) => r.choice === "skip")?.chosen ?? 0,
    undecided: rows.find((r) => r.choice === null)?.chosen ?? 0,
    paths: Object.keys(firstPaths).map(
      (choice) =>
        rows.find((r) => r.choice === choice) ?? {
          choice,
          chosen: 0,
          completed: 0,
          requested: 0,
          expired: 0,
        },
    ),
  };
}
export async function readMetrics(days: number) {
  const end = today(),
    start = dateAdd(end, 1 - days);
  const since = sql`${start}::date::timestamp at time zone 'America/Sao_Paulo'`;
  const [activity, top, stats, first] = await Promise.all([
    q(
      sql`select day::text,metric,hits::int as hits from app_metrics where day between ${start} and ${end} order by day`,
    ),
    q(
      sql`select e.title,e.city,to_char(e.starts,'DD/MM/YY') as date,sum(v.views)::int as views from event_views v join radar_events e on e.id=v.event_id where v.day between ${start} and ${end} group by e.id order by views desc,e.title limit 10`,
    ),
    one(sql`select (select count(*)::int from contact_requests where subject=${sponsorSubject} and created_at>=${since}) proposals,count(*)::int accounts,count(*) filter(where created_at>=${since})::int as "newAccounts",
 (select count(*)::int from personal_challenges where joined>=${start}::date) joined,
 (select count(*)::int from coupon_claims where issued>=${since}) issued,
 (select count(*)::int from coupon_claims where used>=${since}) used from athletes`),
    activation(since),
  ]);
  return { activity, top, stats, activation: first };
}
