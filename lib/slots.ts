import { sql } from "drizzle-orm";
import { z } from "zod";
import { drawAction, recordFederal, giveaway } from "./draw";
import { randomBytes, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { digest } from "./auth";
import { one, q, current } from "./db";
import { check, Notice, today } from "./shared";
import { logoUrl, verify, sign } from "./media";
import { countLink } from "./links";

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
  if (action === "merchantFederal") {
    check(admin, "Entre no painel.");
    return recordFederal(b);
  }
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
    const nextTitle = b.title === undefined ? null : title.parse(b.title);
    const status = z.enum(["approved", "rejected", "paused"]).parse(b.status);
    const row = await one(
      sql`update challenge_slots set status=${status},title=coalesce(${nextTitle},title) where id=${id.parse(b.id)} and (status<>'pending' or ${status}::text<>'approved' or ${nextTitle}::text is not null) and (giveaway is null or status<>'pending' or ${status}::text<>'approved' or (${b.verified === true} and giveaway=${JSON.stringify(b.reviewed ?? null)}::jsonb)) and ((status='pending' and ${status}::text in ('approved','rejected')) or (status='approved' and ${status}::text='paused') or (status='paused' and ${status}::text='approved')) returning id`,
    );
    check(row, "Pedido já processado.");
    return {};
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
    sql`select s.*,c.benefit,c.active,c.id as coupon from partner_access m join sponsors s on s.id=m.sponsor join coupons c on c.sponsor=s.id where m.session_hash=${session} and m.expires>now()`,
  );
  if (action === "merchant") {
    if (!p) return { day, partner: null, slots: [] };
    const slots = await q(
      sql`select t.*,jsonb_object_agg(k.ticket::text,k.participant) filter(where k.ticket is not null and (t.outcome->'tickets' @> to_jsonb(k.ticket) or (t.outcome->>'ticket')::integer=k.ticket)) as winners,c.month::text as month,count(k.issued)::int issued,count(k.used)::int redeemed,coalesce(sum(k.clicks),0)::int clicks,(select coalesce(jsonb_agg(l order by l.visits desc),'[]'::jsonb) from (select via,sum(visits)::int visits,sum(taps)::int taps,sum(joins)::int joins from challenge_links where slot=t.id group by via) l) as links from challenge_slots t join challenges c on c.id=t.challenge left join coupon_claims k on k.challenge=t.challenge and k.coupon=t.coupon where t.coupon=${p.coupon} group by t.id,c.month order by c.month desc`,
    );
    return {
      day,
      partner: { ...p, logo: media(p.logo) },
      slots: slots.map((s) => ({ ...s, banner: media(s.banner, true) })),
    };
  }
  check(p, "Entre na área do parceiro.");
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
  if (action === "merchantSlot") {
    check(p.active, "Solicite a ativação do parceiro.");
    const month = z.iso.date().parse(b.month + "-01");
    check(
      month >= day.slice(0, 7) + "-01",
      "Escolha o mês atual ou um mês futuro.",
    );
    const config = giveaway(b, month);
    const benefit =
      b.couponEnabled === false
        ? ""
        : z.string().trim().min(3).max(160).parse(b.benefit);
    check(benefit || config, "Escolha cupom, sorteio ou os dois.");
    const campaign = await current(month);
    const banner = await image(b.image, p.id, true);
    const slot =
      await one(sql`insert into challenge_slots(coupon,challenge,title,proposal,benefit,banner,fee,giveaway)
 values(${p.coupon},${campaign.id},'',${z.string().trim().min(8).max(300).parse(b.proposal)},${benefit},${banner || ""},${p.fee},${config ? JSON.stringify(config) : null}::jsonb)
 on conflict(coupon,challenge) do update set giveaway=excluded.giveaway,fee=excluded.fee,proposal=excluded.proposal,benefit=excluded.benefit,banner=coalesce(nullif(excluded.banner,''),challenge_slots.banner),status='pending' where challenge_slots.status in ('pending','rejected') returning id`);
    check(slot, "Este mês já tem uma vaga contratada.");
    return {};
  }
  throw new Notice("Operação inválida.");
}

export async function participate(
  action: string,
  slot: unknown,
  athlete: string,
  cycle: string,
  via?: unknown,
) {
  const sid = id.parse(slot);
  if (action === "use") {
    check(
      await one(
        sql`update coupon_claims k set used=now() from challenge_slots t where t.id=${sid} and t.coupon=k.coupon and t.challenge=k.challenge and k.challenge=${cycle} and k.athlete=${athlete} and k.used is null and k.code is not null returning k.id`,
      ),
      "Cupom usado ou vencido.",
    );
    return {};
  }
  const code = randomBytes(8).toString("hex").toUpperCase();
  for (let attempt = 0; attempt < 16; attempt++) {
    try {
      const row =
        await one(sql`insert into coupon_claims(athlete,challenge,coupon,code,issued,clicks,ticket,participant)
 select ${athlete},t.challenge,t.coupon,case when t.benefit<>'' then ${code}::text end,now(),1::int,${randomInt(100000)},(select name from athletes where id=${athlete})
 from challenge_slots t join coupons p on p.id=t.coupon where t.id=${sid} and t.status='approved' and t.challenge=${cycle} and p.active and (t.benefit<>'' or (t.outcome is null and (now() at time zone 'America/Sao_Paulo'<(t.giveaway->>'deadline')::timestamp)))
 on conflict(athlete,challenge,coupon) do update set code=coalesce(coupon_claims.code,excluded.code),issued=coalesce(coupon_claims.issued,excluded.issued),clicks=coupon_claims.clicks+excluded.clicks returning code,used,ticket,(xmax=0) as fresh`);
      check(row, "Este desafio não está disponível.");
      const { fresh, ...entry } = row;
      // First entry that came from a shared link; a failed count never blocks the athlete.
      if (fresh && via) await countLink(sid, "joins", via).catch(() => {});
      return entry;
    } catch (err: any) {
      if ((err.cause?.code || err.code) !== "23505") throw err;
    }
  }
  throw new Notice("Não foi possível reservar um número. Tente novamente.");
}
