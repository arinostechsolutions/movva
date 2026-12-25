import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { check } from "./shared";

// Perguntas a mais por mês, para quem convida (até 10 amigos) e para quem aceita.
export const friendBonus = (athlete: string) => sql`(20*least(coalesce((select registrations from friend_progress where athlete=${athlete}),0),10)
  +case when exists(select from athletes where id=${athlete} and invited_by is not null) then 20 else 0 end)::int`;
export const canClaim = (athlete: string) =>
  sql`exists(select from athletes where id=${athlete} and invited_by is null and created_at>now()-interval '14 days')`;

// Embaixador ativo também conta a pessoa nos próprios resultados, por qualquer um dos links dele.
export const ambassadorOf = (athlete: SQL) => sql`(select code from ambassadors where athlete=${athlete} and active and published)`;

export async function claimFriend(me: string, raw: unknown) {
  const username = z.string().trim().min(1).max(45).parse(raw).replace(/^@/, "").toLowerCase();
  // Só vale convite de conta mais antiga, para duas contas novas não se indicarem.
  const friend = await one(sql`update athletes a set invited_by=i.id,referred_by=coalesce(a.referred_by,${ambassadorOf(sql`i.id`)}) from athletes i
    where a.id=${me} and a.email is not null and ${canClaim(me)} and i.username=${username}
    and i.id<>a.id and i.email is not null and i.created_at<a.created_at returning i.username`);
  check(friend, "Confira o nome de usuário. O convite vale nos primeiros 14 dias da conta.");
  return { ok: true };
}

// Quem é o dono de um link de convite. Só o apelido sai daqui.
export type Invite = { kind: "friend" | "ambassador"; code: string; name: string };
export async function readInvite(kind: Invite["kind"], raw: unknown, me?: string): Promise<Invite | null> {
  const code = z.uuid().safeParse(raw).data;
  if (!code) return null;
  const owner = await one(
    kind === "friend"
      ? sql`select name from athletes where friend_code=${code} and email is not null and id is distinct from ${me ?? null}::uuid`
      : sql`select a.name from ambassadors m join athletes a on a.id=m.athlete where m.code=${code} and m.active and m.published and a.id is distinct from ${me ?? null}::uuid`,
  );
  return owner ? { kind, code, name: owner.name } : null;
}
// Painel: quem mais trouxe gente. Uma conta conta uma vez, mesmo vinda pelos dois caminhos.
export async function inviteReport() {
  const [total, rows] = await Promise.all([
    one(sql`select count(*)::int as accounts,count(*) filter (where invited_by is not null or referred_by is not null)::int as invited from athletes where email is not null`),
    q(sql`with links as (
        select a.id as guest,a.created_at,a.invited_by as host from athletes a where a.email is not null and a.invited_by is not null
        union select a.id,a.created_at,m.athlete from athletes a join ambassadors m on m.code=a.referred_by where a.email is not null
      ) select h.name,h.username,h.uf,h.home_city as city,exists(select from ambassadors where athlete=h.id and active) as ambassador,
        count(*)::int as total,count(*) filter (where l.created_at>=now()-interval '30 days')::int as recent
      from links l join athletes h on h.id=l.host where l.guest<>l.host group by h.id order by total desc,recent desc,h.username limit 200`),
  ]);
  return { ...total, rows };
}
