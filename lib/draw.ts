import { z } from "zod";
import { sql } from "drizzle-orm";
import { check } from "./shared";
import { one, q, eligible } from "./db";
import { clockRJ } from "./races";

const label = z.string().trim().min(3).max(120);
const link = z
  .url({ protocol: /^https$/ })
  .max(900)
  .refine((s) => {
    const url = new URL(s);
    return !url.username && !url.password;
  });
export function giveaway(b: Record<string, unknown>, month: string) {
  if (!b.prizeEnabled) return null;
  const prize = label.parse(b.prize);
  const winnerCount = z.coerce
    .number()
    .int()
    .min(1)
    .max(100000)
    .default(1)
    .parse(b.winnerCount);
  const config = z
    .object({
      certificate: label,
      rules: link,
      deadline: z.iso
        .datetime({ local: true, precision: -1 })
        .refine((value) => value.length === 16),
      extraction: z.iso.date(),
    })
    .parse(b);
  check(
    config.deadline.slice(0, 7) === month.slice(0, 7) &&
      config.deadline > clockRJ() &&
      config.deadline.slice(0, 10) < config.extraction,
    "Encerre a participação dentro do mês e antes do dia da extração.",
  );
  return { ...config, prize, winnerCount };
}
export async function recordFederal(b: unknown) {
  const data = z
    .object({
      id: z.uuid(),
      contest: z.string().regex(/^\d{1,10}$/),
      number: z.string().regex(/^\d{5}$/),
      source: link,
      confirmed: z.literal(true),
    })
    .parse(b);
  const official = new URL(data.source).hostname;
  check(
    official === "caixa.gov.br" || official.endsWith(".caixa.gov.br"),
    "Informe o link da Caixa.",
  );
  const proof = {
    contest: data.contest,
    number: data.number,
    source: data.source,
    registered: clockRJ(),
  };
  check(
    await one(
      sql`update challenge_slots set federal=${JSON.stringify(proof)}::jsonb where id=${data.id} and status in ('approved','paused') and giveaway->>'certificate' is not null and giveaway->>'extraction'<=${clockRJ().slice(0, 10)} and federal is null and outcome is null returning id`,
    ),
    "Confira a data e se o resultado já foi registrado.",
  );
  return {};
}

export async function drawAction(
  action: string,
  input: unknown,
  coupon: string,
) {
  const id = z.uuid().parse(input);
  const owned = await one(
    sql`select id,status,giveaway,outcome from challenge_slots where id=${id} and coupon=${coupon}`,
  );
  check(owned, "Campanha indisponível.");
  if (action === "merchantRoster") {
    const people = await q(
      sql`select k.ticket,k.participant as name,coalesce(${eligible},false) as eligible from coupon_claims k join challenge_slots t on k.challenge=t.challenge and k.coupon=t.coupon where t.id=${id} and t.coupon=${coupon} and k.ticket is not null order by k.ticket`,
    );
    return { people, outcome: owned.outcome };
  }
  check(owned.giveaway, "Esta campanha não oferece sorteio.");
  if (owned.outcome) return owned.outcome;
  const limit = owned.giveaway.winnerCount ?? 1;
  const picked = await one(sql`with candidates as (
    select k.ticket,count(*) over ()::int as total,
    (k.ticket-(t.federal->>'number')::integer+100000)%100000 as distance
    from coupon_claims k join challenge_slots t on t.challenge=k.challenge and t.coupon=k.coupon
    where t.id=${id} and t.coupon=${coupon} and t.federal is not null and k.ticket is not null and ${eligible}
    order by distance limit ${limit}
  ), winners as (
    select array_agg(ticket order by distance) as tickets,max(total) as total from candidates
  )
  update challenge_slots t set outcome=jsonb_build_object('ticket',w.tickets[1],'tickets',w.tickets,'count',w.total,'at',now())
  from winners w where t.id=${id} and t.coupon=${coupon} and t.status in ('approved','paused') and t.outcome is null and w.total>0 returning t.outcome`);
  const result =
    picked ||
    (await one(
      sql`select outcome from challenge_slots where id=${id} and coupon=${coupon}`,
    ));
  check(
    result?.outcome,
    "Confira a aprovação, a lista de inscritos elegíveis e o resultado da extração.",
  );
  return result.outcome;
}
