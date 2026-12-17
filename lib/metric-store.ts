import { sql } from "drizzle-orm";
import { z } from "zod";
import { q, one } from "./db";
import { labels, type Metric } from "./metrics";
import { sponsorSubject } from "./pricing";
import { today, dateAdd } from "./shared";
export const batch = z
  .array(z.enum(Object.keys(labels) as [Metric, ...Metric[]]))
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
export async function readMetrics(days: number) {
  const end = today(),
    start = dateAdd(end, 1 - days);
  const since = sql`${start}::date::timestamp at time zone 'America/Sao_Paulo'`;
  const [activity, top, stats] = await Promise.all([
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
  ]);
  return { activity, top, stats };
}
