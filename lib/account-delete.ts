import { sql } from "drizzle-orm";
import { z } from "zod";
import { one } from "./db";
import { appleRevocation } from "./apple-access";
import { verifyPassword } from "./auth";
import { check, Notice } from "./shared";

export type Media = { id: string; private: boolean };
// Quem entrou só com Apple ou Google não tem senha e confirma digitando a palavra.
export async function deleteOptions(me: string) {
  return one(sql`select a.password_hash is not null as password,
    exists(select from connect_receipts r join connect_referrals f on f.id=r.referral where f.athlete=a.id) as blocked,
    (select count(*)::int from teams where owner_id=a.id) as teams
    from athletes a where a.id=${me} and a.email is not null`);
}
export async function deleteAccount(
  me: string,
  raw: unknown,
  drop: (media: Media[]) => Promise<void>,
  later: (work: () => Promise<void>) => Promise<void> | void = (work) => work().catch((e) => console.error("apple-revoke", e.message)),
) {
  const b = z
    .object({ password: z.string().max(128).optional(), confirm: z.string().max(20).optional() })
    .parse(raw);
  const options = await deleteOptions(me);
  check(options, "Entre novamente.");
  if (options.password) {
    const a = await one(sql`select password_hash from athletes where id=${me}`);
    check(b.password, "Digite sua senha.");
    await verifyPassword(b.password, a.password_hash).catch(() => {
      throw new Notice("Senha incorreta.");
    });
  } else check(b.confirm?.trim().toUpperCase() === "EXCLUIR", "Digite EXCLUIR para confirmar.");
  check(
    !options.blocked,
    "Sua conta tem comissões registradas no MOVVA Connect. Fale com a equipe para encerrar os pagamentos e concluir a exclusão.",
  );
  // Tudo ou nada: a função roda em uma única transação.
  // Se a leitura falhar, a exclusão segue. O pedido da pessoa vem primeiro.
  const revoke = await appleRevocation(me).catch(() => null);
  const { media } = await one(sql`select delete_athlete(${me}::uuid) as media`);
  await drop(media);
  if (revoke) await later(revoke);
  return { ok: true };
}
