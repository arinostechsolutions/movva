import { createHmac, randomInt } from "node:crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { digest, emailSchema, encode } from "./auth";
import { one, q } from "./db";
import { check, passwordMin } from "./shared";

type Quota = (key: string, limit: number) => Promise<void>;
const invalid =
  "Código inválido ou expirado. Confira o e-mail ou solicite outro código.";
function config() {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = emailSchema.safeParse(process.env.RESEND_FROM_EMAIL);
  check(
    key && from.success,
    "A recuperação de senha está temporariamente indisponível. Tente mais tarde.",
  );
  return { key, from: from.data };
}
function fingerprint(key: string, email: string, code: string) {
  return createHmac("sha256", key)
    .update("movva:reset:" + email + ":" + code)
    .digest("hex");
}

export async function requestCode(
  raw: unknown,
  quota: Quota,
  defer: (fn: () => Promise<void>) => void,
) {
  const email = emailSchema.parse(raw);
  const { key, from } = config();
  await quota("recovery-total", 600);
  await quota("recovery:" + digest(email), 4);
  // Mesma resposta e mesmo caminho HTTP para todos os endereços.
  defer(async () => {
    const code = randomInt(1000000).toString().padStart(6, "0");
    const hash = fingerprint(key, email, code);
    try {
      const saved =
        await one(sql`update athletes set reset_hash=${hash},reset_expires=now()+interval '15 minutes',reset_tries=0
       where email=${email} and (password_hash is not null or exists(select from mobile_identities i where i.athlete=athletes.id)) and (reset_expires is null or reset_expires<=now()+interval '14 minutes') returning id`);
      if (!saved) return;
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "MOVVA <" + from + ">",
          to: [email],
          subject: "Redefina sua senha da MOVVA",
          text:
            "Seu código da MOVVA é " +
            code +
            ". Ele vale por 15 minutos e só pode ser usado uma vez. Não compartilhe este código. Se você não solicitou a troca, ignore este e-mail.",
          html: `<div lang="pt-BR" style="max-width:460px;margin:auto;padding:28px;border-radius:18px;background:#090909;color:#fff;font:16px/1.5 Arial,sans-serif"><b style="color:#e3ff00;font-size:24px"><i>MOVVA</i></b><h2>Redefina sua senha</h2><p>Digite este código na MOVVA. Ele vale por 15 minutos.</p><p style="font:bold 34px monospace;letter-spacing:5px;color:#e3ff00">${code}</p><p>Não compartilhe este código. Se você não solicitou a troca, ignore este e-mail.</p></div>`,
        }),
      });
      if (!response.ok) {
        await q(
          sql`update athletes set reset_hash=null,reset_expires=null where id=${saved.id} and reset_hash=${hash}`,
        );
        console.error("Resend · recuperação de senha", response.status);
      }
    } catch {
      console.error("Falha ao processar recuperação de senha");
    }
  });
}

export async function resetPassword(b: Record<string, unknown>, quota: Quota) {
  const email = emailSchema.parse(b.email);
  const code = z
    .string()
    .regex(/^\d{6}$/)
    .parse(b.code);
  const password = z.string().min(passwordMin).max(128).parse(b.password);
  const hash = fingerprint(config().key, email, code);
  await quota("reset-total", 600);
  await quota("reset:" + digest(email), 20);
  const attempt = await one(sql`update athletes set reset_tries=reset_tries+1
   where email=${email} and reset_expires>now() and reset_tries<5
   returning id,reset_hash=${hash} as valid`);
  check(attempt?.valid, invalid);
  const encoded = await encode(password);
  const changed = await one(sql`with changed as (
   update athletes set password_hash=${encoded},reset_hash=null,reset_expires=null,reset_tries=0
   where id=${attempt.id} and reset_hash=${hash} and reset_expires>now() returning id
 ), revoked as (delete from athlete_sessions where athlete in (select id from changed))
 select id from changed`);
  check(changed, invalid);
}
