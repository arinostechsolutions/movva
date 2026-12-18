import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { digest, emailSchema } from "./auth";
import { one } from "./db";
import { check, Notice } from "./shared";

const invalid =
  "Este convite expirou, foi cancelado ou já foi utilizado. Abra o convite mais recente ou fale com a MOVVA.";
const changed = "A candidatura mudou. Atualize a lista antes de continuar.";

export async function issueInvite(id: string, version: string) {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = emailSchema.safeParse(process.env.RESEND_FROM_EMAIL);
  check(key && from.success, "Configure o envio de e-mails no Resend.");
  const candidate = await one(
    sql`select email from ambassador_applications c where c.id=${id} and invite_version=${version} and reviewed_at is null and not exists(select 1 from athletes a join ambassadors m on m.athlete=a.id where a.email=c.email and m.active)`,
  );
  check(candidate, "Confira a candidatura. A pessoa pode já ter acesso.");
  const token = randomBytes(32).toString("hex");
  const url = "https://movvaaplicativo.com.br/embaixadores/ativar#" + token;
  const title = "Sua candidatura foi aprovada!";
  const intro =
    "Queremos você com a gente para movimentar a Região dos Lagos. Como embaixador MOVVA, você pode criar sua equipe, organizar corres e recomendar eventos.";
  const instructions =
    "Entre ou crie sua conta com este e-mail e aceite o convite. O link é pessoal, de uso único e válido por 7 dias. Não o compartilhe.";
  const button = "Ativar meu perfil de embaixador";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": "movva-amb-invite-" + digest(token),
      },
      body: JSON.stringify({
        from: "MOVVA <" + from.data + ">",
        to: [candidate.email],
        subject: "Você foi escolhido para representar a MOVVA!",
        text: [title, intro, instructions, button, url].join("\n\n"),
        html: `<div lang="pt-BR" style="max-width:540px;margin:auto;background:#101110;color:white;border-radius:20px;overflow:hidden;font:16px/1.6 Arial,sans-serif">
 <div style="padding:18px 26px;font:italic bold 25px Arial;background:#e3ff00;color:#111">MOVVA &nbsp; / &nbsp; EMBAIXADORES</div>
 <div style="padding:26px"><h1 style="color:#e3ff00;line-height:1.1;font-size:30px">${title}</h1><p>${intro}</p><p>${instructions}</p>
 <a href="${url}" style="display:inline-block;padding:14px 18px;border-radius:12px;background:#e3ff00;color:#111;font-weight:bold;text-decoration:none">${button} →</a>
 <p style="color:#ccc;font-size:13px">Se você não enviou uma candidatura, ignore esta mensagem.</p></div></div>`,
      }),
    });
    if (!res.ok || !(await res.json()).id) throw Error();
  } catch {
    throw new Notice(
      "Não foi possível confirmar o envio pelo Resend. O convite anterior permanece inalterado.",
    );
  }
  check(
    await one(sql`update ambassador_applications set invite_hash=${digest(token)},invite_expires=now()+interval '168 hours',invite_version=gen_random_uuid()
 where id=${id} and invite_version=${version} and reviewed_at is null returning id`),
    changed,
  );
  return {};
}

export async function useInvite(
  action: string,
  b: Record<string, unknown>,
  user?: { id: string; email: string | null },
) {
  const hash = digest(
    z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .parse(b.token),
  );
  const valid = sql`invite_hash=${hash} and invite_expires>now() and reviewed_at is null`;
  if (action === "inviteInfo") {
    const row =
      await one(sql`select c.name,c.email,exists(select 1 from athletes where email=c.email) as registered
 from ambassador_applications c where ${valid}`);
    check(row, invalid);
    return {
      ...row,
      session: !user ? "none" : user.email === row.email ? "match" : "other",
    };
  }
  check(
    action === "inviteAccept" && user?.email && b.accept === true,
    "Entre com a conta convidada e confirme o aceite.",
  );
  const result = await one(sql`with claimed as (
 update ambassador_applications set accepted_at=now(),reviewed_at=now(),invite_hash=null,invite_version=gen_random_uuid()
 where ${valid} and email=${user.email} and email=(select email from athletes where id=${user.id}) returning id)
 insert into ambassadors(athlete) select ${user.id} from claimed
 on conflict(athlete) do update set active=true returning code`);
  check(result, invalid);
  return { active: true };
}

export async function remindAmbassador(code: string) {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = emailSchema.safeParse(process.env.RESEND_FROM_EMAIL);
  check(key && from.success, "Configure o envio de e-mails no Resend.");
  const member = await one(sql`select a.name,a.email from athletes a join ambassadors m on m.athlete=a.id
    where m.code=${code} and m.active and not m.published and a.email is not null`);
  check(member, "Perfil já publicado ou acesso indisponível.");
  const url = "https://movvaaplicativo.com.br/embaixadores?configurar=1";
  const title = "Vamos apresentar você à comunidade?";
  const body = "Seu perfil de embaixador ainda está privado. Entre com este e-mail e confirme sua cidade e modalidade. Você escolhe se quer publicar depois de ver a prévia. Ao publicar, seu convite e QR Code ficam disponíveis.";
  const name = String(member.name).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json",
        "Idempotency-Key": "movva-profile-" + code + "-" + new Date().toISOString().slice(0,10) },
      body: JSON.stringify({
        from: "MOVVA <" + from.data + ">", to: [member.email], subject: title,
        text: `Olá, ${member.name}!\n\n${body}\n\nFinalizar meu perfil: ${url}`,
        html: `<div lang="pt-BR" style="max-width:520px;margin:auto;padding:28px;background:#101110;color:white;border-radius:20px;font:16px/1.6 Arial,sans-serif">
          <b style="color:#e3ff00">MOVVA / EMBAIXADORES</b><h2>Olá, ${name}!</h2><p>${body}</p>
          <a style="display:inline-block;background:#e3ff00;color:#111;padding:14px;border-radius:12px;font-weight:bold" href="${url}">Finalizar meu perfil →</a></div>`,
      }),
    });
    if (!res.ok || !(await res.json()).id) throw Error();
  } catch {
    throw new Notice("Não foi possível confirmar o envio do lembrete.");
  }
}
