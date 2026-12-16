import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { version } from "./legal";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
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
const person = z
  .string()
  .trim()
  .min(2)
  .max(90)
  .regex(/^[\p{L}\p{M} .’'-]+$/u)
  .regex(/\p{L}/u);
const profileSchema = z.object({
  full_name: person,
  name: person.max(28).optional(),
  birth_date: z.iso.date(),
  gender: z.enum(genders),
  activities: z
    .array(z.enum(sports))
    .min(1)
    .max(sports.length)
    .transform((v) => [...new Set(v)]),
  whatsapp: z.string().max(22).optional(),
});
function parseProfile(raw: unknown) {
  const p = profileSchema.parse(raw);
  check(
    p.birth_date < today() && p.birth_date >= "1900-01-01",
    "Confira sua data de nascimento.",
  );
  const phone = p.whatsapp?.replace(/\D/g, "").replace(/^55(?=\d{11}$)/, "");
  check(
    !p.whatsapp?.trim() || /^[1-9]\d9\d{8}$/.test(phone || ""),
    "Confira o WhatsApp com DDD.",
  );
  const first = p.full_name.split(/\s+/)[0];
  return {
    ...p,
    name: p.name || (first.length > 1 ? first.slice(0, 28) : "Atleta"),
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
async function verify(raw: unknown, encoded?: string) {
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
export async function signedIn(token?: string) {
  if (!token) return;
  const key = digest(token);
  return one(sql`select a.id,a.name,a.full_name,a.email,to_char(a.birth_date,'YYYY-MM-DD') birth_date,a.gender,a.activities,a.whatsapp
 from athletes a where (a.email is null and a.session_hash=${key}) or a.id=(select athlete from athlete_sessions where token_hash=${key} and expires>now())`);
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
) {
  const key = digest(token);
  try {
    if (action === "signIn") {
      const email = emailSchema.parse(raw.email);
      await quota("signin:" + digest(email), 12);
      await quota("signin-total", 600);
      const a = await one(
        sql`select id,password_hash from athletes where email=${email}`,
      );
      await verify(raw.password, a?.password_hash);
      check(
        await one(
          sql`insert into athlete_sessions(token_hash,athlete) select ${key},id from athletes where id=${a.id} and password_hash=${a.password_hash} for update returning athlete`,
        ),
        "Tente entrar novamente.",
      );
      return;
    }
    const p = parseProfile(raw);
    if (action === "register") {
      check(
        raw.termsVersion === version,
        "Leia e aceite os Termos de Uso atuais antes de continuar.",
      );
      await quota("register", 80);
      const email = emailSchema.parse(raw.email);
      const encoded = await encode(raw.password);
      const legacy = existingSession ? digest(existingSession) : null;
      const account = legacy
        ? sql`update athletes set name=${p.name},full_name=${p.full_name},email=${email},password_hash=${encoded},birth_date=${p.birth_date},gender=${p.gender},activities=${p.activities}::jsonb,terms_version=${version},accepted_at=now(),session_hash=null where session_hash=${legacy} and email is null returning id`
        : sql`insert into athletes(name,full_name,email,password_hash,birth_date,gender,activities,terms_version,accepted_at) values(${p.name},${p.full_name},${email},${encoded},${p.birth_date},${p.gender},${p.activities}::jsonb,${version},now()) returning id`;
      check(
        await one(
          sql`with account as (${account}) insert into athlete_sessions(token_hash,athlete) select ${key},id from account returning athlete`,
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
export async function changePassword(
  id: string,
  current: unknown,
  next: unknown,
  token: string,
) {
  const a = await one(sql`select password_hash from athletes where id=${id}`);
  await verify(current, a.password_hash);
  const encoded = await encode(next);
  check(
    await one(sql`with account as (update athletes set password_hash=${encoded},reset_hash=null,reset_expires=null,reset_tries=0 where id=${id} and password_hash=${a.password_hash} returning id),
 revoked as (delete from athlete_sessions where athlete in(select id from account))
 insert into athlete_sessions(token_hash,athlete) select ${digest(token)},id from account returning athlete`),
    "Entre novamente.",
  );
}
