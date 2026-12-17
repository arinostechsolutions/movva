import { z } from "zod";
import { sql } from "drizzle-orm";
import { check } from "./shared";
import { one, q, eligible } from "./db";
import { clockRJ } from "./races";

const label = z.string().trim().min(3).max(120);
export function giveaway(
  b: Record<string, unknown>,
  month: string,
  end?: string,
) {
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
      deadline: z.iso
        .datetime({ local: true, precision: -1 })
        .refine((value) => value.length === 16),
    })
    .parse(b);
  check(
    (end
      ? config.deadline.slice(0, 10) >= month &&
        config.deadline.slice(0, 10) <= end
      : config.deadline.slice(0, 7) === month.slice(0, 7)) &&
      config.deadline > clockRJ(),
    "Encerre a participação dentro do período da campanha.",
  );
  const prizes =
    b.prizes === undefined
      ? [prize]
      : z.array(label).min(1).max(winnerCount).parse(b.prizes);
  check(
    prizes[0] === prize &&
      (prizes.length === winnerCount ||
        (winnerCount > 20 && b.repeatPrize === true)),
    "Preencha um prêmio por colocação.",
  );
  return { ...config, prize, prizes, winnerCount };
}
export async function drawAction(
  action: string,
  input: unknown,
  coupon: string,
) {
  const id = z.uuid().parse(input);
  const owned = await one(
    sql`select id,status,giveaway,outcome,(now() at time zone 'America/Sao_Paulo') >= (giveaway->>'deadline')::timestamp as closed from challenge_slots where id=${id} and coupon=${coupon}`,
  );
  check(owned, "Campanha indisponível.");
  if (action === "merchantRoster") {
    const people = await q(
      sql`select k.ticket,k.participant as name,coalesce(${eligible},false) as eligible from coupon_claims k join challenge_slots t on k.challenge=t.challenge and k.coupon=t.coupon where t.id=${id} and t.coupon=${coupon} and k.ticket is not null order by k.ticket`,
    );
    return { people, closed: owned.closed, outcome: owned.outcome };
  }
  check(owned.giveaway, "Esta campanha não oferece sorteio.");
  if (owned.outcome) return owned.outcome;
  check(owned.closed, "As inscrições ainda estão abertas.");
  const limit = owned.giveaway.winnerCount ?? 1;
  const picked = await one(sql`with candidates as (
    select k.ticket,count(*) over ()::int as total,
    gen_random_uuid() as draw_key
    from coupon_claims k join challenge_slots t on t.challenge=k.challenge and t.coupon=k.coupon
    where t.id=${id} and t.coupon=${coupon} and (now() at time zone 'America/Sao_Paulo') >= (t.giveaway->>'deadline')::timestamp and k.ticket is not null and ${eligible}
    order by draw_key limit ${limit}
  ), winners as (
    select array_agg(ticket order by draw_key) as tickets,max(total) as total from candidates
  )
  update challenge_slots t set outcome=jsonb_build_object('descending',true,'ticket',w.tickets[1],'tickets',w.tickets,'count',w.total,'at',now())
  from winners w where t.id=${id} and t.coupon=${coupon} and t.status in ('approved','paused') and t.outcome is null and w.total>0 returning t.outcome`);
  const result =
    picked ||
    (await one(
      sql`select outcome from challenge_slots where id=${id} and coupon=${coupon}`,
    ));
  check(
    result?.outcome,
    "Confira a aprovação da campanha e a lista de inscritos elegíveis.",
  );
  return result.outcome;
}
