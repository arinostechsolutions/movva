import { z } from "zod";
import { sql } from "drizzle-orm";
import { one } from "./db";
import { check, dateAdd } from "./shared";

// Only actual check-ins prove attendance. An action can also have a declared
// outcome without attendance. Keep those records separate from meeting counts.
export async function impactReport(
  id: string,
  b: Record<string, unknown>,
  now: string,
) {
  const from = z.iso.date().parse(b.from),
    until = z.iso.date().parse(b.until);
  check(
    from <= until && until <= now.slice(0, 10) && until <= dateAdd(from, 365),
    "Escolha até 366 dias, sem datas futuras.",
  );
  return one(sql`with sessions as (
    select r.id, d.week, d.starts, d.place, r.campaign, r.outcome
    from team_runs r join team_dates d on d.run=r.id
    where r.team=${id} and not d.cancelled and d.starts>=${from}::date
      and d.starts<${until}::date+1 and d.starts<=${now}::timestamp
    ), attendance as (
      select k.athlete,k.run,k.week from sessions s join team_checkins k on k.run=s.id and k.week=s.week
    ), people as (
      select athlete,count(*) n from attendance group by athlete
    ), records as (
      select s.*,coalesce(k.visits,0) visits from sessions s left join
        (select run,week,count(*) visits from attendance group by run,week) k on k.run=s.id and k.week=s.week
    )
    select ${from}::text as "from", ${until}::text as until,
      (select count(*)::int from people) attendees,
      (select count(*)::int from people where n>1) as "returning",
      (select count(*)::int from attendance) visits,
      count(*) filter(where visits>0)::int meetings,
      coalesce(jsonb_agg(jsonb_build_object('date',to_char(starts,'DD/MM/YYYY HH24:MI'),
        'activity',coalesce(campaign,'Encontro semanal'),'place',place,'visits',visits,'outcome',outcome)
        order by starts,id) filter(where visits>0 or outcome is not null),'[]'::jsonb) sessions
    from records`);
}
