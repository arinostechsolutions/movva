import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { available } from "./endorsement";
import { check, dateAdd } from "./shared";
import { clockRJ, stage } from "./races";
import type { SavedEvent, Plan, Update } from "./planner";

const fields = sql`e.id,e.title,e.city,e.place,e.sport,to_char(e.starts,'YYYY-MM-DD"T"HH24:MI') as starts,
 e.ends,e.registration,e.price,e.opens,e.closes,
 jsonb_build_object('unknown',e.info->'unknown','lot',e.info->'lot','deadline',e.info->'deadline','pickup',e.info->'pickup',
 'distance',e.info->'distance','kits',(select jsonb_agg(jsonb_build_object('name',k->'name','lot',k->'lot','value',k->'value','total',k->'total','fee',k->'fee','audience',k->'audience','items',k->'items') order by k->>'name',k->>'lot')
 from jsonb_array_elements(case when jsonb_typeof(e.info->'kits')='array' then e.info->'kits' else '[]'::jsonb end) k)) info`;
function snapshot(e: SavedEvent, now: string) {
  return {
    starts: e.starts,
    place: e.place,
    city: e.city,
    price: e.price,
    status: stage(e, now),
    ...e.info,
  };
}
export async function saveEvent(user: string, raw: Record<string, unknown>) {
  const id = z.uuid().parse(raw.event);
  if (!z.boolean().parse(raw.save)) {
    await q(
      sql`delete from saved_events where athlete=${user} and event_id=${id}`,
    );
    return {};
  }
  const event = await one(
    sql`select ${fields} from radar_events e where e.id=${id} and e.kind in ('Prova','Treino')`,
  );
  check(event, "Evento indisponível.");
  const now = clockRJ();
  check(
    !["Cancelado", "Realizado"].includes(stage(event, now)),
    "Evento cancelado ou já realizado.",
  );
  await q(
    sql`insert into saved_events(athlete,event_id,baseline) values(${user},${id},${JSON.stringify(snapshot(event, now))}::jsonb) on conflict do nothing`,
  );
  return {};
}
export async function myPlan(user: string, now = clockRJ()): Promise<Plan> {
  const day = now.slice(0, 10);
  const monday = dateAdd(day, -((new Date(day).getUTCDay() + 6) % 7));
  const [favorites, runs, stats] = await Promise.all([
    q(
      sql`select ${fields},s.baseline from saved_events s join radar_events e on e.id=s.event_id where s.athlete=${user} order by e.starts,e.id`,
    ),
    q(sql`with weeks as (select ${monday}::date+7*n as monday from generate_series(0,2) n),
 dates as (select t.id team,r.id,coalesce(r.campaign,t.name) title,t.city,coalesce(d.place,r.place) place,coalesce(d.starts,w.monday+r.weekday+r.at_time) as start_at,
 coalesce(d.cancelled,false) cancelled, d.starts is not null and (d.starts<>w.monday+r.weekday+r.at_time or d.place<>r.place) changed
 from visible_teams t join team_runs r on r.team=t.id
 cross join weeks w left join team_dates d on d.run=r.id and d.week=w.monday
 where (t.owner_id=${user} or exists(select 1 from team_members m where m.team=t.id and m.athlete=${user} and m.approved))
 and w.monday>=r.first_week and (r.last_week is null or w.monday<=r.last_week))
 select team,id,title,city,place,to_char(start_at,'YYYY-MM-DD"T"HH24:MI') starts,cancelled,changed from dates
 where start_at>=${now}::timestamp and start_at<${day}::date+14 order by start_at,id`),
    one(sql`select friend_code as code,exists(select 1 from connect_members where athlete=${user}) as connector,
 coalesce(g.registrations,0) as friends,g.expires_at as "giftUntil",g.remaining as "giftLeft",
 (select count(*)::int from team_checkins where athlete=${user}) visits,
 (select count(distinct d)::int from personal_challenges p cross join lateral unnest(p.days) d where p.athlete=${user}) days
 from athletes left join friend_rewards g on g.athlete=athletes.id where id=${user}`),
  ]);
  return {
    ...stats,
    runs,
    favorites: favorites.map(({ baseline, ...e }) => {
      const current = snapshot(e as SavedEvent, now);
      const changes = Object.entries({
        starts: "Data ou horário",
        unknown: "Horário",
        place: "Local",
        city: "Cidade",
        price: "Preço",
        status: "Inscrições",
        lot: "Lote",
        pickup: "Retirada do kit",
        kits: "Kits e lotes",
        deadline: "Prazo",
      })
        .filter(
          ([key]) =>
            JSON.stringify(baseline[key]) !==
            JSON.stringify(current[key as keyof typeof current]),
        )
        .map(([, title]) => title);
      return { ...e, changes };
    }),
  };
}
export async function regionalFeed(): Promise<Update[]> {
  return q(sql`select e.id,e.title,e.city,e.sport,to_char(e.starts,'YYYY-MM-DD"T"HH24:MI') starts,
 m.code,a.name,r.sponsored,to_char(r.created_at at time zone 'America/Sao_Paulo','YYYY-MM-DD') as day
 from ambassador_recommendations r join ambassadors m on r.athlete=m.athlete and m.active and m.published
 join athletes a on m.athlete=a.id join radar_events e on e.id=r.event_id
 where ${available} and e.starts::date >= (now() at time zone 'America/Sao_Paulo')::date
 order by r.created_at desc,r.event_id limit 12`);
}
