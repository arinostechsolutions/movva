import { sql } from "drizzle-orm";
import { z } from "zod";
import { one } from "./db";
import { check } from "./shared";

// Perguntas a mais por mês, para quem convida (até 10 amigos) e para quem aceita.
export const friendBonus = (athlete: string) => sql`(20*least(coalesce((select registrations from friend_progress where athlete=${athlete}),0),10)
  +case when exists(select from athletes where id=${athlete} and invited_by is not null) then 20 else 0 end)::int`;
export const canClaim = (athlete: string) =>
  sql`exists(select from athletes where id=${athlete} and invited_by is null and created_at>now()-interval '14 days')`;

export async function claimFriend(me: string, raw: unknown) {
  const username = z.string().trim().min(1).max(45).parse(raw).replace(/^@/, "").toLowerCase();
  // Só vale convite de conta mais antiga, para duas contas novas não se indicarem.
  const friend = await one(sql`update athletes a set invited_by=i.id from athletes i
    where a.id=${me} and a.email is not null and ${canClaim(me)} and i.username=${username}
    and i.id<>a.id and i.email is not null and i.created_at<a.created_at returning i.username`);
  check(friend, "Confira o nome de usuário. O convite vale nos primeiros 14 dias da conta.");
  return { ok: true };
}
