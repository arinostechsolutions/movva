import {sponsorBattle} from "./battles";
import { rewards } from "./db";
import { discount } from "./discount";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { drawAction, giveaway } from "./draw";
import { randomBytes, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { digest } from "./auth";
import { one, q, current, drawConfig } from "./db";
import { check, Notice, today, dateAdd } from "./shared";
import { logoUrl, verify, sign } from "./media";

function extras(b:Record<string,unknown>,benefit:string){
 const result:Record<string,string>={};
 for(const tier of ["founder","ambassador"]){
   const value=z.string().trim().max(130).parse(b[tier+"Extra"]??"");
   if(value) result[tier]=value
 }
 check(benefit||!Object.keys(result).length,"Ative o cupom para oferecer vantagens extras.");
 return JSON.stringify(result)
}
const secret = () => randomBytes(24).toString("base64url");
const title = z.string().trim().min(3).max(90);
const id = z.uuid();
export function media(id: string, banner = false) {
  if (!id) return id;
  return logoUrl(id, banner);
}
async function image(input: unknown, owner: string, banner: boolean) {
  if (!input) return null;
  const value = z.string().parse(input);
  return verify(value, owner, true);
}

export async function merchantAction(
  action: string,
  b: any,
  admin: boolean,
  quota: (key: string, max: number) => Promise<void>,
) {
  const jar = await cookies(),
    day = today();
  if (action === "merchantKey") {
    check(admin, "Entre no painel.");
    const sponsor = id.parse(b.id);
    const key = secret();
    await q(
      sql`insert into partner_access(sponsor,key_hash) values(${sponsor},${digest(key)}) on conflict(sponsor) do update set key_hash=excluded.key_hash,session_hash=null,expires=null`,
    );
    return { key };
  }
  if (action === "merchantDecision") {
    check(admin, "Entre no painel.");
    return decideCampaign(b, day);
  }
  if (action === "merchantLogin") {
    await quota("merchantLogin", 80);
    const token = secret();
    const match = sql`key_hash=${digest(
      z
        .string()
        .max(128)
        .parse(b.key || "")
        .trim(),
    )}`;
    check(
      await one(
        sql`update partner_access set session_hash=${digest(token)},expires=now()+interval '8 hours' where ${match} returning sponsor`,
      ),
      "Chave inválida.",
    );
    jar.set("merchant", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 28800,
      path: "/",
    });
    return {};
  }
  const session = digest(jar.get("merchant")?.value || "");
  if (action === "merchantLogout") {
    await q(
      sql`update partner_access set session_hash=null,expires=null where session_hash=${session}`,
    );
    jar.delete("merchant");
    return {};
  }
  const p = await one(
    sql`select s.*,c.benefit,c.active,c.id as coupon,r.id is not null as founder,r.paid_from::text as "paidFrom" from partner_access m join sponsors s on s.id=m.sponsor join coupons c on c.sponsor=s.id left join contact_requests r on r.sponsor_id=s.id where m.session_hash=${session} and m.expires>now()`,
  );
  if (action === "merchant") {
    if (!p) return { day, partner: null, slots: [] };
    const slots = await q(
      sql`select t.id,t.walk_goal,t.coupon,t.challenge,t.title,t.proposal,t.benefit,t.banner,t.status,t.fee,t.trial,t.extras,t.outcome,(now() at time zone 'America/Sao_Paulo') >= (t.giveaway->>'deadline')::timestamp as closed,${drawConfig} as giveaway,t.xmin::text as revision,t.starts_on::text as begin,t.ends_on::text as finish,jsonb_object_agg(k.ticket::text,k.participant) filter(where k.ticket is not null and (t.outcome->'tickets' @> to_jsonb(k.ticket) or (t.outcome->>'ticket')::integer=k.ticket)) as winners,c.month::text as month,count(k.issued)::int issued,count(k.used)::int redeemed,coalesce(sum(k.clicks),0)::int clicks from challenge_slots t join challenges c on c.id=t.challenge left join coupon_claims k on k.challenge=t.challenge and k.coupon=t.coupon where t.coupon=${p.coupon} group by t.id,c.month,t.xmin order by c.month desc`,
    );
    return {
      day,
      partner: { ...p, logo: media(p.logo) },
      slots: slots.map((s) => ({ ...s, banner: media(s.banner, true) })),
    };
  }
  check(p, "Entre na área do parceiro.");
  if(action==="merchantBattle"){
    await quota("merchant-battles:"+p.id,30);
    return sponsorBattle(p.coupon,b.id,b.code)
  }
  if (action === "merchantRoster" || action === "merchantDraw")
    return drawAction(action, b.id, p.coupon);
  if (action === "merchantSign") {
    await quota("partner-upload:" + p.id, 30);
    return sign(p.id, true);
  }
  if (action === "merchantProfile") {
    const logo = await image(b.image, p.id, false);
    await q(
      sql`update sponsors set bio=${z.string().trim().max(280).parse(b.bio)},address=${z.string().trim().max(160).parse(b.address)},logo=coalesce(${logo},logo) where id=${p.id}`,
    );
    return {};
  }
  if (action === "merchantEdit") return editCampaign(p, b, day);
  if (action === "merchantSlot") {
    return submitCampaign(p, b, day);
  }
  throw new Notice("Operação inválida.");
}

export async function participate(
  action: string,
  slot: unknown,
  athlete: string,
  cycle: string,
) {
  const sid = id.parse(slot);
  const active = sql`coalesce(${today()}::date between t.starts_on and t.ends_on,t.challenge=${cycle})`;
  if (action === "use") {
    check(
      await one(
        sql`update coupon_claims k set used=now(),extras=${rewards(athlete)} || k.extras from challenge_slots t where t.id=${sid} and t.coupon=k.coupon and t.challenge=k.challenge and ${active} and k.athlete=${athlete} and k.used is null and k.code is not null returning k.id`,
      ),
      "Cupom usado ou vencido.",
    );
    return {};
  }
  const enrollment = await one(sql`insert into walk_entries(athlete,slot)
    select ${athlete},t.id from challenge_slots t join challenges ch on ch.id=t.challenge join coupons p on p.id=t.coupon
    where t.id=${sid} and t.walk_goal and t.status='approved' and p.active and ${active}
    and ${today()}::date+4<=coalesce(t.ends_on,(ch.month+interval '1 month - 1 day')::date)
    on conflict do nothing returning slot`);
  if(enrollment) return { enrolled:true };
  const code = randomBytes(8).toString("hex").toUpperCase();
  for (let attempt = 0; attempt < 16; attempt++) {
    try {
      const row =
        await one(sql`insert into coupon_claims(athlete,challenge,coupon,code,issued,clicks,ticket,participant,extras)
 select ${athlete},t.challenge,t.coupon,case when t.benefit<>'' then ${code}::text end,now(),1::int,${randomInt(100000)},(select name from athletes where id=${athlete}),${rewards(athlete)}
 from challenge_slots t join coupons p on p.id=t.coupon where t.id=${sid} and t.status='approved' and ${active} and p.active
 and (not t.walk_goal or exists(select from walk_entries e where e.slot=t.id and e.athlete=${athlete} and cardinality(e.days)>=5))
 and (t.benefit<>'' or (t.outcome is null and (now() at time zone 'America/Sao_Paulo'<(t.giveaway->>'deadline')::timestamp)))
 on conflict(athlete,challenge,coupon) do update set code=coalesce(coupon_claims.code,excluded.code),issued=coalesce(coupon_claims.issued,excluded.issued),clicks=coupon_claims.clicks+excluded.clicks returning code,used,ticket`);
      check(row, "Este desafio não está disponível.");
      return row;
    } catch (err: any) {
      if ((err.cause?.code || err.code) !== "23505") throw err;
    }
  }
  throw new Notice("Não foi possível reservar um número. Tente novamente.");
}

export async function decideCampaign(b: any, day: string) {
  const nextTitle = b.title === undefined ? null : title.parse(b.title);
  const status = z.enum(["approved", "rejected", "paused"]).parse(b.status);
  const approving = sql`trial and status='pending' and ${status}::text='approved'`;
  const month = await current(day);
  const row = await one(
    sql`update challenge_slots t set status=${status},title=coalesce(${nextTitle},title),
      starts_on=case when ${approving} then ${day}::date else starts_on end,
      ends_on=case when ${approving} then ${day}::date+29 else ends_on end,
      challenge=case when ${approving} then ${month.id}::uuid else challenge end
      where id=${id.parse(b.id)} and (status<>'pending' or xmin::text=${z.string().optional().parse(b.revision) ?? ""})
      and (status<>'pending' or ${status}::text<>'approved' or giveaway is null or (giveaway->>'deadline')::timestamp > now() at time zone 'America/Sao_Paulo')
       and (status<>'pending' or ${status}::text<>'approved' or ${nextTitle}::text is not null) and (giveaway is null or status<>'pending' or ${status}::text<>'approved' or (${b.verified === true} and ${drawConfig}=${JSON.stringify(b.reviewed ?? null)}::jsonb)) and ((status='pending' and ${status}::text in ('approved','rejected')) or (status='approved' and ${status}::text='paused') or (status='paused' and ${status}::text='approved')) returning id`,
  );
  check(
    row,
    "O pedido mudou ou o prazo do sorteio venceu. Atualize o painel e confira os dados.",
  );
  return {};
}

export async function submitCampaign(
  p: {
    active: boolean;
    coupon: string;
    founder?: boolean;
    paidFrom?: string | null;
    fee: number | null;
    id: string;
  },
  b: any,
  day: string,
) {
  check(p.active, "Solicite a ativação do parceiro.");
  const trial = !!p.founder && !p.paidFrom;
  const name = title.parse(b.title);
  const month = trial
    ? day.slice(0, 7) + "-01"
    : z.iso.date().parse(b.month + "-01");
  check(
    month >= day.slice(0, 7) + "-01",
    "Escolha o mês atual ou um mês futuro.",
  );
  check(
    trial || !p.founder || (p.paidFrom && month >= p.paidFrom),
    "A MOVVA gerencia o período gratuito. Confira a data do plano pago.",
  );
  check(
    !(await one(
      sql`select 1 from challenge_slots where coupon=${p.coupon} and starts_on<${month}::date+interval '1 month' and ends_on>=${month}::date`,
    )),
    "Já existe uma campanha neste período.",
  );
  const config = trial
    ? giveaway(b, day, dateAdd(day, 29))
    : giveaway(b, month);
  const benefit =
    b.couponEnabled === false
      ? ""
      : z.string().trim().min(3).max(160).parse(b.benefit);
  check(benefit || config, "Escolha cupom, sorteio ou os dois.");
  const walk=b.walkGoal===true;
  check(!walk || (benefit && !config),"A meta de caminhada exige cupom sem sorteio.");
  const campaign = await current(month);
  const banner = await image(b.image, p.id, true);
  const target = trial ? sql`(coupon) where trial` : sql`(coupon,challenge)`;
  const slot =
    await one(sql`insert into challenge_slots(coupon,challenge,title,proposal,benefit,banner,fee,giveaway,trial,extras,walk_goal)
 values(${p.coupon},${campaign.id},${name},${z.string().trim().min(8).max(300).parse(b.proposal)},${benefit},${banner || ""},${trial ? 0 : p.fee},${config ? JSON.stringify(config) : null}::jsonb,${trial},${extras(b,benefit)}::jsonb,${walk})
 on conflict ${target} do update set walk_goal=excluded.walk_goal,extras=excluded.extras,title=excluded.title,challenge=excluded.challenge,giveaway=excluded.giveaway,fee=excluded.fee,proposal=excluded.proposal,benefit=excluded.benefit,banner=coalesce(nullif(excluded.banner,''),challenge_slots.banner),status='pending' where challenge_slots.trial=excluded.trial and challenge_slots.status in ('pending','rejected') returning id`);
  check(slot, "Este mês já tem uma vaga contratada.");
  return {};
}

export async function editCampaign(
  partner: { active: boolean; coupon: string; id: string },
  b: Record<string, unknown>,
  day: string,
) {
  check(partner.active, "Parceria inativa.");
  const sid = id.parse(b.id);
  const revision = z.string().min(1).parse(b.revision);
  const target = sql`t.id=${sid} and t.coupon=${partner.coupon} and t.xmin::text=${revision}
    and t.status='approved' and c.id=t.challenge and p.id=t.coupon and p.active
    and coalesce(${day}::date between t.starts_on and t.ends_on,c.month=date_trunc('month',${day}::date)::date)`;
  const slot = await one(sql`select t.walk_goal,t.benefit,t.giveaway,t.outcome,
    coalesce(t.starts_on,c.month)::text as begin,t.ends_on::text as finish
    from challenge_slots t, challenges c, coupons p where ${target}`);
  const stale = "A campanha mudou ou não está ativa. Atualize o painel.";
  check(slot, stale);
  const proposal = z.string().trim().min(8).max(300).parse(b.proposal);
  let benefit = slot.benefit;
  if (b.amount != null && b.amount !== "") {
    const offer = discount(benefit);
    check(offer, "As condições deste cupom são fixas.");
    const amount = z.coerce
      .number()
      .min(offer.amount)
      .max(offer.max)
      .multipleOf(0.01)
      .parse(b.amount);
    if (amount > offer.amount)
      benefit = z.string().max(160).parse(offer.apply(amount));
  }
  const old = slot.giveaway;
  const draw = giveaway(b, slot.begin, slot.finish);
  if (draw) {
    check(!slot.walk_goal,'Esta campanha é exclusiva para caminhadas.');
    check(!slot.outcome, "O sorteio já foi realizado.");
    if (old) {
      const n = old.winnerCount ?? 1;
      check(
        old.deadline === draw.deadline && draw.winnerCount >= n,
        "Mantenha o prazo e as colocações anunciadas.",
      );
      for (let i = 0; i < n; i++) {
        check(
          (draw.prizes[i] ?? draw.prize) === (old.prizes?.[i] ?? old.prize),
          "Mantenha os prêmios já anunciados.",
        );
      }
    }
  }
  const banner = await image(b.image, partner.id, true);
  // Keep live claims intact. Only legacy claims can lack a ticket.
  const changed = await one(sql`with missing as (
    select k.id,a.name,row_number() over(order by k.id) as n
    from coupon_claims k join athletes a on a.id=k.athlete join challenge_slots t
      on k.coupon=t.coupon and k.challenge=t.challenge
    where t.id=${sid} and t.coupon=${partner.coupon} and k.ticket is null
      and k.issued is not null and ${!!draw && !old}
  ), available as (
    select num,row_number() over(order by gen_random_uuid()) as n
    from generate_series(0,99999) num where exists(select 1 from missing)
      and not exists(select 1 from coupon_claims k join challenge_slots t
        on k.coupon=t.coupon and k.challenge=t.challenge where t.id=${sid} and k.ticket=num)
  ), edited as (
    update challenge_slots t set proposal=${proposal},benefit=${benefit},extras=${extras(b,benefit)}::jsonb || t.extras,
      banner=coalesce(${banner},t.banner),giveaway=coalesce(${draw ? JSON.stringify(draw) : null}::jsonb,t.giveaway)
    from challenges c,coupons p where ${target}
      and (select count(*) from missing) <= (select count(*) from available)
      and (${!draw} or (t.outcome is null and (now() at time zone 'America/Sao_Paulo') < ${draw?.deadline ?? null}::timestamp))
    returning t.id
  ), assigned as (
    update coupon_claims k set ticket=v.num,participant=m.name
    from missing m join available v using(n),edited where k.id=m.id
  ) select id from edited`);
  check(changed, stale);
  return {};
}
