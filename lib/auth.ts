import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { acceptedVersions } from "./legal";
import { validPost } from "./creative";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { ambassadorOf } from "./friends";
import { check, genders, Notice, sports, today, passwordMin } from "./shared";
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const lifetime = 30 * 24 * 3600;
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email());
export const person = z
  .string()
  .trim()
  .min(2)
  .max(90)
  .regex(/^[\p{L}\p{M} .’'-]+$/u)
  .regex(/\p{L}/u);
const nameSchema = z.object({
  full_name: person,
  name: person.max(28).optional(),
});
const detailsSchema = z.object({
  birth_date: z.iso.date(),
  gender: z.enum(genders, { error: "Escolha o gênero." }),
  activities: z
    .array(z.enum(sports))
    .min(1)
    .max(sports.length)
    .transform((v) => [...new Set(v)]),
});
const profileSchema = nameSchema.extend({
  ...detailsSchema.shape,
  whatsapp: z.string().max(22).optional(),
});
function parseDetails(raw: unknown) {
  const d = detailsSchema.parse(raw);
  check(
    d.birth_date < today() && d.birth_date >= "1900-01-01",
    "Confira sua data de nascimento.",
  );
  return { ...d, activities: JSON.stringify(d.activities) };
}
export function publicName(full: string, nick?: string) {
  const first = full.split(/\s+/)[0];
  return nick || (first.length > 1 ? first.slice(0, 28) : "Atleta");
}
function parseProfile(raw: unknown) {
  const p = profileSchema.parse(raw);
  parseDetails(p);
  const phone = p.whatsapp?.replace(/\D/g, "").replace(/^55(?=\d{11}$)/, "");
  check(
    !p.whatsapp?.trim() || /^[1-9]\d9\d{8}$/.test(phone || ""),
    "Confira o WhatsApp com DDD.",
  );
  return {
    ...p,
    name: publicName(p.full_name, p.name),
    activities: JSON.stringify(p.activities),
    phone: phone || null,
  };
}
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}
export async function encode(raw: unknown) {
  const password = z.string().min(passwordMin).max(128).parse(raw);
  const salt = randomBytes(16).toString("hex");
  return ["s1", salt, (await derive(password, salt)).toString("hex")].join(":");
}
export async function verifyPassword(raw: unknown, encoded?: string) {
  const password = z.string().min(1).max(128).parse(raw);
  const [, salt, stored] = encoded?.split(":") || [];
  const actual = await derive(
    password,
    salt || randomBytes(16).toString("hex"),
  );
  check(
    stored && timingSafeEqual(actual, Buffer.from(stored, "hex")),
    "E-mail ou senha incorretos.",
  );
}
export const founderEnrollmentOpen = () => process.env.FOUNDER_ENROLLMENT_OPEN !== "false";

export async function signedIn(token?: string) {
  if (!token) return;
  const key = digest(token);
  return one(sql`select a.id,a.mobile_onboarded_at,a.prep_ai_v1_at,a.founding_member_at,(select jsonb_build_object('badge',badge,'published',published,'photo',info->>'photo','cover',info->>'cover') from ambassadors where athlete=a.id and active) as ambassador,a.name,a.full_name,a.email,to_char(a.birth_date,'YYYY-MM-DD') birth_date,a.gender,a.activities,a.whatsapp,a.uf,a.home_city
 from athletes a where (a.email is null and a.session_hash=${key}) or a.id=(select athlete from athlete_sessions where token_hash=${key} and expires>now())`);
}
// Quem usa a MOVVA continua conectado. O prazo só vence para quem fica 30 dias sem abrir.
export async function renewSession(token: string) {
  return !!(await one(sql`update athlete_sessions set expires=now()+interval '30 days'
    where token_hash=${digest(token)} and expires>now() and expires<now()+interval '23 days' returning athlete`));
}
export async function endSession(token: string) {
  const key = digest(token);
  await q(
    sql`with removed as (delete from athlete_sessions where token_hash=${key}) update athletes set session_hash=null where session_hash=${key} and email is null`,
  );
}
export async function authenticate(
  action: "register" | "signIn",
  raw: Record<string, unknown>,
  token: string,
  quota: (key: string, max: number) => Promise<void>,
  existingSession?: string,
  referral?: string,
) {
  const key = digest(token);
  try {
    if (action === "signIn") {
      const email = emailSchema.parse(raw.email);
      await quota("signin:" + digest(email), 50);
      await quota("signin-total", 6000);
      const a = await one(
        sql`select id,password_hash from athletes where email=${email}`,
      );
      await verifyPassword(raw.password, a?.password_hash);
      check(
        await one(
          sql`insert into athlete_sessions(token_hash,athlete) select ${key},id from athletes where id=${a.id} and password_hash=${a.password_hash} for update returning athlete`,
        ),
        "Tente entrar novamente.",
      );
      return;
    }
    // Short signup: name, e-mail and password. Birth date, gender and sports come later in the completion modal.
    const n = nameSchema.parse(raw);
    const p = { full_name: n.full_name, name: publicName(n.full_name, n.name) };
    if (action === "register") {
      check(
        acceptedVersions.includes(raw.termsVersion),
        "Leia e aceite os Termos de Uso atuais antes de continuar.",
      );
      const version = String(raw.termsVersion);
      const email = emailSchema.parse(raw.email);
      check(
        emailSchema.safeParse(raw.email_confirm).data === email,
        "Os e-mails não conferem. Digite o mesmo e-mail nos dois campos.",
      );
      await quota("register", 5000);
      const encoded = await encode(raw.password);
      const legacy = existingSession ? digest(existingSession) : null;
      const prepAt=raw.prepAIv1===true?sql`now()`:sql`null`;
      const friend = z.uuid().safeParse(raw.friend).data ?? null;
      const account = legacy
        ? sql`update athletes set name=${p.name},full_name=${p.full_name},email=${email},password_hash=${encoded},terms_version=${version},accepted_at=now(),prep_ai_v1_at=${prepAt},session_hash=null where session_hash=${legacy} and email is null returning id`
        : sql`insert into athletes(name,full_name,email,password_hash,terms_version,accepted_at,prep_ai_v1_at,founding_member_at,referred_by,invited_by) values(${p.name},${p.full_name},${email},${encoded},${version},now(),${prepAt},case when ${founderEnrollmentOpen()} then now() end,coalesce((select code from ambassadors where active and published and code::text=${referral??""}),(select ${ambassadorOf(sql`i.id`)} from athletes i where i.friend_code=${friend} and i.email is not null)),(select id from athletes where friend_code=${friend} and email is not null)) returning id`;
      check(
        await one(
          sql`with account as (${account}), attribution as (
            update creative_organic set signups=signups+1 where campaign=${validPost(raw.campaign)}
              and ${!legacy} and exists(select 1 from account)
          ), onboarding as (
            insert into first_steps(athlete) select id from account where ${!legacy}
          ) insert into athlete_sessions(token_hash,athlete) select ${key},id from account returning athlete`,
        ),
        "Sessão alterada. Atualize a página.",
      );
    }
  } catch (err: any) {
    if ((err.cause?.code || err.code) === "23505")
      throw new Notice(
        "Não foi possível criar a conta com esse e-mail. Se já tem cadastro, entre com sua senha.",
      );
    throw err;
  }
}
export async function editProfile(id: string, raw: unknown) {
  const p = parseProfile(raw);
  try {
    await q(
      sql`update athletes set name=${p.name},full_name=${p.full_name},birth_date=${p.birth_date},gender=${p.gender},activities=${p.activities}::jsonb,whatsapp=${p.phone} where id=${id} and email is not null`,
    );
  } catch (err: any) {
    if ((err.cause?.code || err.code) === "23505")
      throw new Notice("Não foi possível usar esse WhatsApp.");
    throw err;
  }
}
export async function completeDetails(id: string, raw: unknown) {
  const d = parseDetails(raw);
  await q(
    sql`update athletes set birth_date=${d.birth_date},gender=${d.gender},activities=${d.activities}::jsonb where id=${id} and email is not null`,
  );
}
export async function changePassword(
  id: string,
  current: unknown,
  next: unknown,
  token: string,
) {
  const a = await one(sql`select password_hash from athletes where id=${id}`);
  await verifyPassword(current, a.password_hash);
  const encoded = await encode(next);
  check(
    await one(sql`with account as (update athletes set password_hash=${encoded},reset_hash=null,reset_expires=null,reset_tries=0 where id=${id} and password_hash=${a.password_hash} returning id),
 revoked as (delete from athlete_sessions where athlete in(select id from account))
 insert into athlete_sessions(token_hash,athlete) select ${digest(token)},id from account returning athlete`),
    "Entre novamente.",
  );
}
