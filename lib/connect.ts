import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { check, today } from "./shared";
import { emailSchema } from "./auth";

const label = z
  .string()
  .trim()
  .min(2)
  .max(100)
  .transform((v) => v.replace(/\s+/g, " "));
const terms = z.object({
  rate: z.number().int().min(1).max(10000),
  months: z.number().int().min(1).max(120),
  active: z.boolean(),
});
const uuid = z.uuid();

// Keep the original ticket even if a business follows an expired or unrelated link.
export function contactWithReferral(
  ticket: SQL,
  code: unknown,
  details: { store: string; city: string } | null,
  email: string,
) {
  const key = uuid.safeParse(code).data;
  if (!key || !details) return ticket;
  return sql`with ticket as (${ticket}), referral as (
 insert into connect_referrals(athlete,company,city,request_id,rate,months)
 select m.athlete,${details.store.replace(/\s+/g, " ")},${details.city},t.id,m.rate,m.months from connect_members m join athletes a on a.id=m.athlete cross join ticket t
 where m.active and m.code=${key} and lower(a.email)<>${email}
 on conflict(athlete,lower(company),lower(city)) where not rejected do update set request_id=excluded.request_id
 where connect_referrals.request_id is null and connect_referrals.sponsor_id is null
 ) select id from ticket`;
}

async function dashboard(user: string | null) {
  const members =
    await q(sql`select m.athlete,m.rate,m.months,m.active,m.code,a.name,${user ? sql`null` : sql`a.email`} as email
 from connect_members m join athletes a on a.id=m.athlete where ${user ? sql`m.athlete=${user}` : sql`true`} order by a.name`);
  check(
    !user || members.length,
    "Entre com a conta habilitada pela equipe MOVVA.",
  );
  const [referrals, receipts, sponsors] = await Promise.all([
    q(sql`select r.id,r.athlete,r.company,r.city,r.rate,r.months,r.rejected,r.created_at,r.sponsor_id,s.name as brand,
 r.request_id is not null as inbound,${user ? sql`null` : sql`t.sponsor_id`} as suggested,
 ${user ? sql`null` : sql`r.request_id`} as ticket, p.paid_from::text as start,
 p.id is not null and (p.paid_from is null or p.paid_from>${today()}) as trial
 from connect_referrals r left join sponsors s on s.id=r.sponsor_id
 left join contact_requests t on t.id=r.request_id left join contact_requests p on p.sponsor_id=s.id
 where ${user ? sql`r.athlete=${user} and (r.manual or r.sponsor_id is not null)` : sql`true`}
 order by r.created_at desc`),
    q(sql`select b.id,b.referral,b.period::text,b.installment,b.amount,b.commission,b.recorded_at,b.settled_at
 from connect_receipts b join connect_referrals r on r.id=b.referral
 where ${user ? sql`r.athlete=${user}` : sql`true`} order by b.recorded_at desc`),
    user ? [] : q(sql`select id,name,fee from sponsors order by name`),
  ]);
  return { members, referrals, receipts, sponsors, day: today() };
}

export async function connectAction(
  action: string,
  b: Record<string, unknown>,
  user: string | undefined,
  admin: boolean,
  quota: (key: string, max: number) => Promise<void>,
) {
  if (action === "connectPanel" || action === "connectSuggest") {
    check(user, "Entre na sua conta MOVVA para acessar o Connect.");
    await quota(action + ":" + user, action === "connectPanel" ? 180 : 60);
    if (action === "connectPanel") return dashboard(user);
    const row =
      await one(sql`insert into connect_referrals(athlete,company,city,rate,months,manual)
 select athlete,${label.parse(b.company)},${label.parse(b.city)},rate,months,true from connect_members where active and athlete=${user}
 on conflict do nothing returning id`);
    check(row, "Indicação já registrada ou acesso pausado.");
    return row;
  }
  check(admin, "Entre no painel administrativo.");
  if (action === "connectAdmin") return dashboard(null);
  if (action === "connectMember") {
    const { rate, months, active } = terms.parse(b);
    const row = await one(
      b.id
        ? sql`update connect_members set rate=${rate},months=${months},active=${active} where athlete=${uuid.parse(b.id)} returning athlete`
        : sql`insert into connect_members(athlete,rate,months,active) select id,${rate},${months},${active} from athletes where email=${emailSchema.parse(b.email)} on conflict do nothing returning athlete`,
    );
    check(row, "Confira se a conta existe e se já participa do Connect.");
    return row;
  }
  const id = uuid.parse(b.id);
  if (action === "connectApprove") {
    const sponsor = uuid.parse(b.sponsor);
    try {
      const row =
        await one(sql`update connect_referrals r set sponsor_id=${sponsor} from athletes a,sponsors s
 where r.id=${id} and r.athlete=a.id and s.id=${sponsor} and not r.rejected and r.sponsor_id is null
 and (r.request_id is null or exists(select 1 from contact_requests where id=r.request_id and sponsor_id=s.id))
 and not exists(select 1 from contact_requests where sponsor_id=s.id and lower(email)=lower(a.email))
 returning r.id`);
      check(
        row,
        "Confira a indicação e a ativação do parceiro. Não vale autoindicação.",
      );
      return row;
    } catch (e: any) {
      check(
        (e.cause?.code || e.code) !== "23505",
        "Parceiro já vinculado a outra indicação.",
      );
      throw e;
    }
  }
  if (action === "connectReject") {
    const row = await one(
      sql`update connect_referrals set rejected=true where id=${id} and not rejected and sponsor_id is null returning id`,
    );
    check(row, "Indicação já analisada.");
    return row;
  }
  if (action === "connectReceipt") {
    const period =
      z
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
        .parse(b.period) + "-01";
    const amount = z.number().int().min(1).max(99999999).parse(b.amount);
    const day = today();
    check(period <= day, "Não registre meses futuros.");
    // Unique installment and period guard concurrent requests for the same referral.
    const row = await one(sql`with due as (
 select r.id,r.months,round(${amount}::numeric*r.rate/10000)::int as commission,
 (select count(*)::int+1 from connect_receipts where referral=r.id) as n
 from connect_referrals r left join contact_requests p on p.sponsor_id=r.sponsor_id
 where r.id=${id} and r.sponsor_id is not null
 and ${period}::date>=date_trunc('month',r.created_at at time zone 'America/Sao_Paulo')::date
 and (p.id is null or (p.paid_from<=${day} and p.paid_from<=(${period}::date+interval '1 month - 1 day')::date)))
 insert into connect_receipts(referral,period,installment,amount,commission)
 select id,${period},n,${amount},commission from due where n<=months and commission>0 on conflict do nothing returning id`);
    check(
      row,
      "Confira se o mês já foi lançado, se o plano está pago e se há parcelas disponíveis. Comissão mínima de R$ 0,01.",
    );
    return row;
  }
  check(action === "connectSettle", "Operação inválida.");
  const row = await one(
    sql`update connect_receipts set settled_at=now() where id=${id} and settled_at is null returning id`,
  );
  check(row, "Repasse inexistente ou já confirmado.");
  return row;
}
