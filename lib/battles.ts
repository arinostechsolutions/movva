import { sql } from "drizzle-orm";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { one, q } from "./db";
import { check } from "./shared";
import { logoUrl } from "./media";

const code = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-f0-9]{32}$/);
const fresh = sql`not b.cancelled and b.starts is null and b.created>now()-interval '48 hours'`;
const campaign = sql`t.status='approved' and c.active and t.banner<>'' and (now() at time zone 'America/Sao_Paulo')::date between t.starts_on and t.ends_on`;
export async function sponsorBattle(
  coupon: string,
  slot: unknown,
  key: unknown,
) {
  check(
    await one(sql`update battles b set slot=t.id,support=null from challenge_slots t join coupons c on c.id=t.coupon
 where b.support=${code.parse(key)} and b.slot is null and ${fresh}
 and t.id=${z.uuid().parse(slot)} and c.id=${coupon} and ${campaign}
 returning b.id`),
    "Código indisponível ou campanha sem banner ativo.",
  );
  return { ok: true };
}
const run = z
  .object({
    start: z.number().int().positive().max(4102444800000),
    end: z.number().int().positive().max(4102444800000),
    walk: z.literal(true).optional(),
    meters: z.number().int().min(0).max(300000),
  })
  .strict()
  .refine(
    (r) =>
      r.end - r.start >= 60000 &&
      r.end - r.start < 86400000 &&
      r.meters * 100 <= r.end - r.start,
  );
export async function battle(
  action: string,
  b: Record<string, unknown>,
  me: string,
) {
  const mine = sql`select t.id,t.name,(t.owner_id=${me} or coalesce(m.manager,false)) as captain from teams t join ambassadors a on a.athlete=t.owner_id and a.active
 left join team_members m on m.team=t.id and m.athlete=${me} and m.approved where t.owner_id=${me} or m.team is not null`;
  const leaders = sql`select id from (${mine}) groups_ where captain`;
  if (action === "battleCreate") {
    const { title, days, home, away, sponsored, metric } = z
      .object({
        title: z.string().trim().min(3).max(64),
        days: z.union([z.literal(3), z.literal(7), z.literal(14)]),
        home: z.uuid().nullable(),
        away: z.uuid().nullable(),
        sponsored: z.boolean(),
        metric: z.enum(['days','distance']).default('distance'),
      })
      .parse(b);
    check(
      (!home && !away) || (home && away && home !== away),
      "Escolha duas equipes diferentes.",
    );
    const result = await one(sql`with created as (
   insert into battles(creator,title,days,home,away,metric,support)
   select ${me}::uuid,${title},${days},${home}::uuid,${away}::uuid,${metric},${sponsored ? randomBytes(16).toString("hex") : null}::text
   where ${!home} or (${home} in (${leaders}) and exists(select 1 from teams t join ambassadors a on a.athlete=t.owner_id and a.active where t.id=${away}))
   returning id)
   insert into battle_members(battle,athlete,side) select id,${me},1 from created returning battle as id`);
    check(result, "Somente responsáveis podem desafiar outra equipe.");
    return result;
  }
  if (action === "battleAccept") {
    const result = await one(sql`with accepted as (
   update battles b set starts=now()+d.delay,ends=now()+d.delay+b.days*interval '24 hours',invite=null,support=null
   from (select id,case when home is null then interval '0' else interval '24 hours' end delay from battles) d
   where b.id=d.id and ${fresh} and b.creator<>${me}
   and (b.support is null or b.slot is not null)
   and ((b.home is null and b.invite=${b.code ? code.parse(b.code) : null}) or (b.id=${b.id ? z.uuid().parse(b.id) : null} and b.away in (${leaders})))
   returning b.id)
   insert into battle_members(battle,athlete,side) select id,${me},2 from accepted returning battle as id`);
    check(
      result,
      "Convite indisponível. Confira o responsável e o patrocínio.",
    );
    return result;
  }
  if (action === "battleCancel") {
    check(
      await one(
        sql`update battles b set cancelled=true,invite=null,support=null where id=${z.uuid().parse(b.id)} and ${fresh} and (creator=${me} or away in (${leaders})) returning id`,
      ),
      "Convite indisponível.",
    );
    return { ok: true };
  }
  if (action === "battleJoin") {
    const side = z.union([z.literal(1), z.literal(2)]).parse(b.side);
    check(
      await one(sql`insert into battle_members(battle,athlete,side)
  select b.id,${me},${side} from battles b where b.id=${z.uuid().parse(b.id)} and b.starts>now() and not b.cancelled
  and (case when ${side}=1 then home else away end) in (select id from (${mine}) m)
  on conflict do nothing returning battle`),
      "Inscrições encerradas ou equipe inválida.",
    );
    return { ok: true };
  }
  if (action === "battleWindows") {
    return {
      windows: await q(
        sql`select b.id,b.starts,b.ends,b.metric from battles b join battle_members m on b.id=m.battle where m.athlete=${me} and not b.cancelled and b.starts<=now() and b.ends+interval '24 hours'>now()
 union all select e.slot,e.joined,((coalesce(t.ends_on,(ch.month+interval '1 month - 1 day')::date)+1)::timestamp at time zone 'America/Sao_Paulo'),'walk'
 from walk_entries e join challenge_slots t on t.id=e.slot join challenges ch on ch.id=t.challenge join coupons c on c.id=t.coupon
 where e.athlete=${me} and t.walk_goal and c.active and t.status='approved' and cardinality(e.days)<5
 and (now() at time zone 'America/Sao_Paulo')::date between coalesce(t.starts_on,ch.month) and coalesce(t.ends_on,(ch.month+interval '1 month - 1 day')::date)`,
      ),
    };
  }
  if (action === "battleSync") {
    const r = run.parse(b.run);
    const id=z.uuid().parse(b.id);
    const start=sql`to_timestamp(${r.start}::double precision/1000)`;
    const end=sql`to_timestamp(${r.end}::double precision/1000)`;
    const day=sql`(${start} at time zone 'America/Sao_Paulo')::date`;
    if (b.metric === 'walk' || b.metric === 'days') {
      if (r.end-r.start<300000) return { counted:false };
      if (b.metric === 'walk') {
        check(r.walk, "Registre uma caminhada.");
        const entry=await one(sql`update walk_entries e set days=array_append(e.days,${day})
          from challenge_slots t join challenges ch on ch.id=t.challenge join coupons c on c.id=t.coupon
          where e.slot=${id} and t.id=e.slot and e.athlete=${me} and t.walk_goal and t.status='approved' and c.active
          and ${start}>=e.joined and ${end}<=now() and ${day} between coalesce(t.starts_on,ch.month) and coalesce(t.ends_on,(ch.month+interval '1 month - 1 day')::date)
          and (now() at time zone 'America/Sao_Paulo')::date <= coalesce(t.ends_on,(ch.month+interval '1 month - 1 day')::date)
          and cardinality(e.days)<5 and not (${day}=any(e.days)) returning e.slot`);
        return {counted:!!entry};
      }
      const member=await one(sql`update battle_members m set active_days=array_append(m.active_days,${day})
        from battles b where m.battle=${id} and b.id=m.battle and m.athlete=${me} and b.metric='days' and not b.cancelled
        and ${start}>=b.starts and ${end}<=least(b.ends,now()) and now()<b.ends+interval '24 hours'
        and cardinality(m.active_days)<b.days and not (${day}=any(m.active_days)) returning m.side`);
      return {counted:!!member};
    }
    check(!r.walk && r.meters>=50,"A batalha por distância exige corrida de ao menos 50 m.");
    // A condição sobre a própria linha é reavaliada após uma atualização concorrente.
    const result =
      await one(sql`update battle_members m set runs=m.runs || ${JSON.stringify([r])}::jsonb
   from battles b where b.metric='distance' and b.id=m.battle and b.id=${z.uuid().parse(b.id)} and m.athlete=${me} and not b.cancelled
   and to_timestamp(${r.start}::double precision/1000)>=b.starts and to_timestamp(${r.end}::double precision/1000)<=least(b.ends,now())
   and b.ends+interval '24 hours'>now() and jsonb_array_length(m.runs)<300
   and not exists(select from jsonb_to_recordset(m.runs) x(start bigint,"end" bigint) where x.start<${r.end} and x."end">${r.start})
   returning m.side`);
    return { counted: !!result };
  }
  if (action === "battleTeams") {
    const search = z.string().trim().min(2).max(60).parse(b.search);
    return {
      teams: await q(
        sql`select t.id,t.name,t.city from teams t join ambassadors a on a.athlete=t.owner_id and a.active where strpos(lower(t.name),lower(${search}))>0 order by t.name,t.id limit 20`,
      ),
    };
  }
  check(action === "battleList", "Ação inválida.");
  const key = b.code ? code.parse(b.code) : null;
  const items = await q(sql`with my as (${mine}), visible as (
 select b.*,m.side from battles b left join battle_members m on m.battle=b.id and m.athlete=${me}
 where not b.cancelled and (b.starts is not null or ${fresh}) and
 (case when ${!!key} then b.invite=${key} and b.home is null else m.side is not null or b.home in (select id from my) or b.away in (select id from my) end)
 order by (b.ends<now()) asc nulls first,b.created desc limit 50)
 select b.id,b.title,b.metric,b.days,b.starts,b.ends,b.side,b.home,b.away,b.creator=${me} as owner,
 case when b.creator=${me} then b.support end as support,
 case when b.creator=${me} and b.home is null then b.invite end as invite,
 b.support is not null as waiting, b.away in(select id from my where captain) as captain,
 case when ${campaign} then t.banner end as banner,case when ${campaign} then s.name end as sponsor,
 coalesce(h.name,split_part(a.name,' ',1)) as first,coalesce(v.name,scores.rival,'Aguardando rival') as second,scores.*
 from visible b join athletes a on a.id=b.creator left join teams h on h.id=b.home left join teams v on v.id=b.away
 left join challenge_slots t on t.id=b.slot left join coupons c on c.id=t.coupon left join sponsors s on s.id=c.sponsor
 cross join lateral (select count(*) filter(where p.side=1)::int as n1,count(*) filter(where p.side=2)::int as n2,
 coalesce(round(avg(total) filter(where p.side=1)),0)::int as m1,coalesce(round(avg(total) filter(where p.side=2)),0)::int as m2,
 max(split_part(u.name,' ',1)) filter(where p.side=2 and b.home is null) as rival
 from battle_members p join athletes u on u.id=p.athlete cross join lateral (select case when b.metric='days' then cardinality(p.active_days)*1000 else coalesce(sum((x->>'meters')::int),0) end as total from jsonb_array_elements(p.runs) x) r where p.battle=b.id) scores
 order by (b.ends<now()) asc nulls first,b.created desc`);
  return {
    items: items.map(({ rival, ...item }) => ({
      ...item,
      banner: item.banner ? logoUrl(item.banner, true) : null,
    })),
    mine: await q(mine),
  };
}
