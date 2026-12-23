import { logoUrl } from "./media";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { check } from "./shared";

const metric = z.enum([
  "commitment",
  "distance",
  "days",
  "pace",
  "growth",
  "streak",
]);
const workout = z
  .object({
    start: z.number().int().positive().max(4102444800000),
    end: z.number().int().positive().max(4102444800000),
    seconds: z.number().int().min(300).max(86400),
    meters: z.number().int().min(0).max(300000),
    walk: z.boolean(),
  })
  .strict()
  .refine(
    (r) =>
      r.end - r.start < 86400000 &&
      r.end - r.start >= r.seconds * 1000 - 1000 &&
      r.meters <= r.seconds * (r.walk ? 3 : 10),
  );

export async function ranking(
  action: string,
  b: Record<string, unknown>,
  id: string,
  me: string,
  owner: boolean,
) {
  if (action === "teamRankDefault") {
    check(owner, "Apenas quem criou a comunidade.");
    await q(
      sql`update teams set ranking=${metric.parse(b.metric)} where id=${id} and owner_id=${me}`,
    );
    return { ok: true };
  }
  if (action === "teamRankJoin") {
    const goal = z.number().int().min(1).max(7).parse(b.goal);
    await q(sql`insert into rank_members(team,athlete,goal)
   select t.id,${me},${goal} from visible_teams t where t.id=${id} and
   (owner_id=${me} or exists(select from team_members m where m.team=t.id and m.athlete=${me} and approved))
   on conflict do nothing`);
    return { ok: true };
  }
  if (action === "teamRankExit") {
    await q(sql`delete from rank_members where athlete=${me} and team=${id}`);
    return { ok: true };
  }
  if (action === "teamRankSync") {
    const r = workout.parse(b.run);
    const hit = await one(sql`with incoming as (
    select to_timestamp(${r.start}::double precision/1000) s,to_timestamp(${r.end}::double precision/1000) e
   ), reserved as (
    update rank_members set occupied=occupied+tstzmultirange(tstzrange(s,e,'[)')) from incoming
    where team=${id} and athlete=${me} and s>=since_at and e<=now() and not (occupied && tstzrange(s,e,'[)'))
    returning team,athlete,s,e)
   insert into rank_sessions(team,athlete,started,ended,meters,seconds,walk)
   select team,athlete,s,e,${r.meters},${r.seconds},${r.walk} from reserved
   returning team`);
    const state=await one(sql`with times as (select to_timestamp(${r.start}::double precision/1000) s,to_timestamp(${r.end}::double precision/1000) e),
      logs as (select started,ended,(started at time zone 'America/Sao_Paulo')::date d from rank_sessions where team=${id} and athlete=${me})
      select m.goal,case when s<m.since_at then 'before' when e>now() then 'future'
       when exists(select from logs where started=s and ended=e) then 'saved' else 'overlap' end reason,
       (select count(distinct d)::int from logs where date_trunc('week',d::timestamp)=date_trunc('week',s at time zone 'America/Sao_Paulo')) days,
       exists(select from logs where started<>s and d=(s at time zone 'America/Sao_Paulo')::date) same_day
       from rank_members m,times where m.team=${id} and m.athlete=${me}`);
    return { counted: !!hit, reason:state?.reason??"left", goal:state?.goal,days:state?.days,sameDay:state?.same_day };
  }
  check(action === "teamRank", "Ranking inválido.");
  const order = metric.parse(b.metric);
  const period = z.enum(["week", "month", "all"]).parse(b.period);
  const type = z.enum(["all", "run", "walk"]).parse(b.type);
  const page = z.number().int().min(0).max(10000).parse(b.page);
  const member = await one(
    sql`select goal from rank_members where team=${id} and athlete=${me}`,
  );
  const items = await q(sql`with clock as (
 select (now() at time zone 'America/Sao_Paulo')::date d
 ), bounds as (select d,date_trunc('week',d)::date w,case ${period}::text when 'month' then date_trunc('month',d)::date when 'week' then date_trunc('week',d)::date else date '1970-01-01' end lo from clock),
 logs as (select x.athlete,x.meters,x.seconds,(x.started at time zone 'America/Sao_Paulo')::date activity_day
 from rank_sessions x where team=${id} and (${type === "all"} or x.walk=${type === "walk"})),
 weeks as (select athlete,date_trunc('week',activity_day)::date wk from logs group by 1,2),
 islands as (select athlete,wk,wk+7*(row_number() over(partition by athlete order by wk desc))::int as anchor from weeks),
 streaks as (select athlete,count(*)::int streak from islands,bounds where anchor in (w,w+7) group by athlete,anchor,w having max(wk)>=w-7),
 totals as (select l.athlete,
 sum(meters) filter(where activity_day>=lo)::int meters,
 count(distinct activity_day) filter(where activity_day>=lo)::int days,
 count(distinct activity_day) filter(where activity_day>=w)::int active,
 sum(meters) filter(where activity_day>=w) thisweek,
 sum(meters) filter(where activity_day between w-7 and d-7) prior,
 min(seconds*1000.0/nullif(meters,0)) filter(where activity_day>=lo and meters>=1000) pace
 from logs l,bounds group by l.athlete having bool_or(activity_day>=lo)),
 stats as (select a.id,av.info->>'photo' as photo,split_part(a.name,' ',1) as name,a.id=${me} as mine,meters,days,coalesce(streak,0) as streak,
 case ${order}::text when 'commitment' then least(100,100.0*t.active/m.goal)
 when 'days' then days when 'distance' then meters when 'pace' then -pace when 'streak' then streak
 when 'growth' then 100.0*(thisweek-prior)/nullif(prior,0) end score
 from totals t join athletes a on a.id=t.athlete left join ambassadors av on av.athlete=a.id and av.published and av.active join rank_members m on m.team=${id} and m.athlete=a.id left join streaks s on s.athlete=a.id),
 ranked as (select name,photo,mine,meters,days,streak,round(score,2)::float8 score,row_number() over(order by score desc,id)::int pos from stats where score is not null)
 select * from ranked where pos<=3 or mine or pos between ${4 + page * 10} and ${14 + page * 10} order by pos`);
  return {
    goal: member?.goal ?? null,
    more: items.some((r) => r.pos === 14 + page * 10),
    items: items
      .filter((r) => r.pos < 4 || r.mine || r.pos < 14 + page * 10)
      .map((r) => ({ ...r, photo: r.photo ? logoUrl(r.photo, true) : null })),
  };
}
