// Results of a sponsor's shared link (/desafio/[id]): daily totals per channel, no visitor data.
import { sql } from "drizzle-orm";
import { q } from "./db";
import { channel } from "./channels";

const columns = {
  visits: sql`visits`,
  taps: sql`taps`,
  joins: sql`joins`,
};

export async function countLink(
  slot: string,
  step: keyof typeof columns,
  via: unknown,
) {
  const c = columns[step];
  await q(
    sql`insert into challenge_links(slot,day,via,${c}) select id,(now() at time zone 'America/Sao_Paulo')::date,${channel(via)},1 from challenge_slots where id=${slot} and status='approved' on conflict(slot,day,via) do update set ${c}=challenge_links.${c}+1`,
  );
}
