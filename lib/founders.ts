import { publicOrigin } from "./public-links";
import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { digest, emailSchema } from "./auth";
import { current, one, q } from "./db";
import { giveaway } from "./draw";
import { verify } from "./media";
import { check, dateAdd, today } from "./shared";
import { sponsorSubject } from "./pricing";

const label = z.string().trim().min(2).max(100);
const benefit = z.string().trim().max(160);
type Quota = (key: string, max: number) => Promise<void>;

export async function founderAction(
  action: string,
  b: Record<string, unknown>,
  quota: Quota,
) {
  const id = z.uuid().parse(b.id);
  const day = today();
  if (action === "founderConvert") {
    const row = await one(sql`with lead as (
    select id from contact_requests where id=${id} and details is not null and subject=${sponsorSubject} and sponsor_id is null and not exists (select 1 from community_offers where request_id=${id} and active) for update
   ), brand as (
    insert into sponsors(name,category,logo,fee) select ${label.parse(b.name)},${label.parse(b.category)},'',0 from lead returning id
   ), coupon as (
    insert into coupons(sponsor,benefit) select id,${benefit.parse(b.benefit)} from brand
   ) update contact_requests r set sponsor_id=brand.id,resolved_at=coalesce(r.resolved_at,now()) from brand where r.id=${id} returning sponsor_id as id`);
    check(row, "Pedido já convertido ou indisponível.");
    return row;
  }
  if (action === "founderInvite") {
    const lead = await one(
      sql`select email from contact_requests where sponsor_id=${id}`,
    );
    check(
      lead && lead.email === b.email,
      "Confira o e-mail do responsável no pedido.",
    );
    const from = emailSchema.safeParse(process.env.RESEND_FROM_EMAIL);
    const apiKey = process.env.RESEND_API_KEY?.trim();
    check(from.success && apiKey, "Configure o Resend para enviar o convite.");
    await quota("invite:" + id, 4);
    const key = randomBytes(24).toString("base64url");
    const url = new URL("/parceiros", publicOrigin);
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "Bearer " + apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "MOVVA <" + from.data + ">",
        to: [emailSchema.parse(lead.email)],
        subject: "Seu acesso à área de parceiros MOVVA",
        text: [
          "Boas-vindas à MOVVA!",
          "Acesse " +
            url.href +
            " e informe a chave abaixo para entrar no painel do seu estabelecimento.",
          key,
          "Guarde a chave em segurança e não a compartilhe. No painel, você pode atualizar a identidade da sua marca e acompanhar os resultados das campanhas.",
          "O acesso não gera cobrança. Se você não solicitou esta parceria, responda a esta mensagem.",
        ].join("\n\n"),
      }),
    }).catch(() => null);
    check(
      sent?.ok,
      "Não foi possível enviar pelo Resend. O acesso anterior permanece válido.",
    );
    await q(sql`with access as (insert into partner_access(sponsor,key_hash) values(${id},${digest(key)}) on conflict(sponsor) do update set key_hash=excluded.key_hash,session_hash=null,expires=null returning sponsor)
    update contact_requests set invited_at=now() from access where sponsor_id=access.sponsor`);
    return {};
  }
  if (action === "founderExtend") {
    check(b.agreed === true, "Confirme o aceite do parceiro.");
    const until = z.iso.date().parse(b.until);
    const row = await one(sql`with lead as (
      select sponsor_id from contact_requests where sponsor_id=${id} and paid_from is null for update
    ) update challenge_slots t set ends_on=t.ends_on+30
    from coupons c join lead on lead.sponsor_id=c.sponsor
    where t.coupon=c.id and c.active and t.trial and t.status='approved'
    and t.ends_on=${until}::date and t.ends_on-t.starts_on in (29,59)
    and ${day}::date between t.ends_on-5 and t.ends_on+7
    and not exists (select 1 from challenge_slots x join challenges h on h.id=x.challenge
      where x.coupon=c.id and x.id<>t.id and x.status in ('approved','pending')
      and coalesce(x.starts_on,h.month)<=t.ends_on+30
      and coalesce(x.ends_on,(h.month+interval '1 month - 1 day')::date)>t.ends_on)
    returning t.ends_on::text as finish`);
    check(row,"Confira o prazo, o limite de 90 dias e se existe outra campanha no período.");
    return row;
  }
  if (action === "founderPaid") {
    const cents = z.number().int().positive().max(99999999).parse(b.cents);
    check(b.agreed === true, "Confirme o aceite do parceiro.");
    const row = await one(sql`with lead as (select sponsor_id from contact_requests where sponsor_id=${id} and paid_from is null for update),
     locked as (select t.ends_on,t.starts_on,c.sponsor from coupons c join challenge_slots t on t.coupon=c.id join lead on c.sponsor=lead.sponsor_id where c.sponsor=${id} and t.trial and t.ends_on is not null for update of t),
     changed as (
     update contact_requests r set paid_from=greatest(${day}::date,t.ends_on+1,(date_trunc('month',t.starts_on)+interval '1 month')::date) from locked t
     where r.sponsor_id=${id} and t.sponsor=r.sponsor_id and r.paid_from is null returning r.sponsor_id
    ) update sponsors set fee=${cents} from changed where id=changed.sponsor_id returning id`);
    check(row, "Já convertido ou sem campanha gratuita.");
    return {};
  }
  check(action === "founderPublish", "Operação inválida.");
  const p = await one(
    sql`select c.id,s.fee,r.id as lead,r.paid_from::text from coupons c join sponsors s on s.id=c.sponsor left join contact_requests r on r.sponsor_id=s.id where c.sponsor=${id} and c.active`,
  );
  check(p, "Ative o parceiro primeiro.");
  const trial = !!p.lead && !p.paid_from;
  check(b.trial === trial, "O plano mudou. Atualize o painel.");
  const start = z.iso.date().parse(b.start);
  const end = trial ? dateAdd(start, 29) : z.iso.date().parse(b.end);
  check(
    start >= day &&
      start >= (p.paid_from || day) &&
      end >= start &&
      end <= dateAdd(start, 30),
    "Confira o período e a data de início do plano.",
  );
  const config = giveaway(b, start, end);
  check(!config || b.verified === true, "Confirme a configuração do sorteio.");
  const offer = b.couponEnabled ? benefit.min(3).parse(b.benefit) : "";
  check(offer || config, "Escolha cupom ou sorteio.");
  const title = label.min(3).max(90).parse(b.title);
  const proposal = z.string().trim().min(8).max(300).parse(b.proposal);
  const banner = b.image
    ? await verify(z.string().parse(b.image), "logos", true)
    : "";
  const campaign = await current(start);
  const row =
    await one(sql`insert into challenge_slots(coupon,challenge,title,proposal,benefit,banner,fee,giveaway,status,starts_on,ends_on,trial)
 select ${p.id},${campaign.id},${title},${proposal},${offer},${banner},${trial ? 0 : p.fee},${config ? JSON.stringify(config) : null}::jsonb,'approved',${start}::date,${end}::date,${trial}
 where not exists(select 1 from challenge_slots t join challenges c on c.id=t.challenge where t.coupon=${p.id}
 and coalesce(t.starts_on,c.month)<=${end}::date and coalesce(t.ends_on,(c.month+interval '1 month - 1 day')::date)>=${start}::date)
 on conflict do nothing returning id`);
  check(
    row,
    "Já existe uma campanha neste período ou mês de início, ou o período grátis já foi utilizado.",
  );
  return row;
}
