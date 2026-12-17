import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { emailSchema, digest } from "./auth";
import { check } from "./shared";
import { issueInvite } from "./amb-invites";

const application = z.object({
  name: z
    .string()
    .trim()
    .min(2)
    .max(90)
    .regex(/^[\p{L}\p{M} .’'-]+$/u),
  city: z.string().trim().min(2).max(80),
  email: emailSchema,
  instagram: z
    .string()
    .trim()
    .transform((s) => s.replace(/^@/, "").toLowerCase())
    .pipe(z.string().regex(/^(?!\.)(?!.*\.\.)(?!.*\.$)[a-z0-9._]{1,30}$/)),
  whatsapp: z
    .string()
    .max(25)
    .regex(/^[+\d ().-]+$/)
    .transform((v) => v.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, ""))
    .pipe(z.string().regex(/^[1-9]\d[2-9]\d{7,8}$/)),
  motivation: z.string().trim().min(20).max(900),
  consent: z.literal(true),
});
export async function confirmApplication(id: string) {
  const row = await one(
    sql`update ambassador_applications set attempted_at=now() where id=${id} and receipt is null and (attempted_at is null or attempted_at<now()-interval '1 minute') returning email`,
  );
  if (!row) return false;
  const key = process.env.RESEND_API_KEY?.trim(),
    from = emailSchema.safeParse(process.env.RESEND_FROM_EMAIL);
  if (!key || !from.success) return false;
  const subject = "Recebemos sua candidatura · Embaixadores MOVVA";
  const intro =
    "Obrigado por querer movimentar a Região dos Lagos com a gente!";
  const next =
    "Nossa equipe vai ler sua história e entrar em contato pelo WhatsApp ou e-mail informado para conversar sobre os próximos passos.";
  const link = "https://movvaaplicativo.com.br/embaixadores";
  const note =
    "Esta mensagem confirma o recebimento da candidatura. A participação depende da seleção da equipe MOVVA.";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": "movva-amb-" + id,
      },
      body: JSON.stringify({
        from: "MOVVA <" + from.data + ">",
        to: [row.email],
        subject,
        text: [intro, next, note, link].join("\n\n"),
        html: `<div lang="pt-BR" style="background:#101110;color:#fff;max-width:540px;margin:auto;border-radius:20px;font:16px/1.6 Arial,sans-serif;overflow:hidden">
 <div style="background:#e3ff00;color:#101110;padding:18px 28px;font:bold italic 26px Arial">MOVVA <span style="font:700 12px Arial"> &nbsp; / &nbsp; EMBAIXADORES</span></div>
 <div style="padding:26px"><h1 style="font-size:29px;line-height:1.1;margin:0;color:#e3ff00">Candidatura recebida!</h1><p>${intro}</p><p>${next}</p>
 <a style="display:inline-block;background:#e3ff00;color:#111;padding:11px 18px;text-decoration:none;border-radius:10px;font-weight:bold" href="${link}">Conheça a comunidade →</a>
 <p style="color:#ccc;font-size:13px;margin-top:26px">${note}</p></div></div>`,
      }),
    });
    if (!response.ok) return false;
    const { id: receipt } = await response.json();
    if (typeof receipt !== "string" || !receipt) return false;
    await q(
      sql`update ambassador_applications set receipt=${receipt} where id=${id}`,
    );
    return true;
  } catch {
    return false;
  }
}
export async function applications(
  action: string,
  b: Record<string, unknown>,
  admin: boolean,
  quota: (k: string, n: number) => Promise<void>,
  defer: (work: () => Promise<void>) => void,
) {
  if (action === "applicationSubmit") {
    const a = application.parse(b);
    await quota("amb-form:" + digest(a.email), 4);
    await quota("amb-form-total", 120);
    const saved =
      await one(sql`insert into ambassador_applications(name,email,city,instagram,whatsapp,motivation)
 values(${a.name},${a.email},${a.city},${a.instagram},${a.whatsapp},${a.motivation}) on conflict do nothing returning id`);
    if (saved)
      defer(async () => {
        await confirmApplication(saved.id);
      });
    return { ok: true };
  }
  check(admin, "Entre no painel.");
  if (action === "applicationList") {
    const archived = z.boolean().parse(b.archived);
    const page = z.number().int().min(0).max(10000).parse(b.page);
    const items =
      await q(sql`select id,name,email,city,instagram,whatsapp,motivation,to_char(created_at at time zone 'America/Sao_Paulo','DD/MM/YYYY HH24:MI') as received,
 case when receipt is not null then 'sent' when coalesce(attempted_at,created_at)>now()-interval '1 minute' then 'sending' else 'retry' end as delivery
 ,invite_version as version,to_char(invite_expires at time zone 'America/Sao_Paulo','DD/MM/YYYY HH24:MI') as expires,
 case when accepted_at is not null then 'accepted' when declined_at is not null then 'declined'
 when reviewed_at is not null then 'archived' when invite_hash is null then 'pending'
 when invite_expires<=now() then 'expired' else 'sent' end as status
 from ambassador_applications where (reviewed_at is null)=${!archived} order by created_at desc,id limit 16 offset ${page * 15}`);
    return { items: items.slice(0, 15), more: items.length > 15 };
  }
  const id = z.uuid().parse(b.id);
  if (action === "applicationInvite") {
    await quota("amb-invites:" + id, 10);
    return issueInvite(id, z.uuid().parse(b.version));
  }
  if (action === "applicationCancel" || action === "applicationDecline") {
    const decline = action === "applicationDecline";
    check(
      await one(sql`update ambassador_applications set invite_hash=null,invite_expires=null,
      invite_version=gen_random_uuid(),declined_at=case when ${decline} then now() end,
      reviewed_at=case when ${decline} then now() end
      where id=${id} and invite_version=${z.uuid().parse(b.version)} and reviewed_at is null returning id`),
      "Atualize a lista de candidaturas.",
    );
    return {};
  }
  if (action === "applicationRetry") {
    check(
      await confirmApplication(id),
      "Confira o envio do Resend e tente novamente em um minuto.",
    );
    return {};
  }
  check(action === "applicationReview", "Operação inválida.");
  const archived = z.boolean().parse(b.archived);
  check(
    await one(sql`update ambassador_applications set reviewed_at=case when ${archived} then now() else null end,declined_at=null,invite_version=gen_random_uuid() where id=${id}
 and invite_hash is null and accepted_at is null and (reviewed_at is null)=${archived} returning id`),
    "Atualize as candidaturas.",
  );
  return {};
}
