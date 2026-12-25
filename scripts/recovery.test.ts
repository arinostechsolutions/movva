import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { q, one } from "../lib/db";
import { signedIn, authenticate, changePassword } from "../lib/auth";
import { requestCode, resetPassword } from "../lib/recovery";
import { version } from "../lib/legal";

test("Recuperação com Resend simulado, uso único, expiração e revogação", async (t) => {
  delete process.env.DATABASE_URL;
  delete process.env.RESEND_API_KEY;
  const email = "conta@example.org",
    quota = async () => {},
    jobs: (() => Promise<void>)[] = [];
  const issue = async (address = email) => {
    await requestCode(address, quota, (job) => jobs.push(job));
    await jobs.shift()!();
  };
  await assert.rejects(issue(), /indisponível/);
  process.env.RESEND_API_KEY = randomBytes(20).toString("hex");
  process.env.RESEND_FROM_EMAIL = "movva@example.org";
  const codes: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "https://api.resend.com/emails");
    const payload = JSON.parse(String(init.body));
    assert.deepEqual(payload.to, [email]);
    codes.push(payload.text.match(/\b\d{6}\b/)[0]);
    return Response.json({ id: "test" });
  });
  const initial = randomBytes(3).toString("hex"),
    password = randomBytes(3).toString("hex");
  await authenticate(
    "register",
    {
      email,
      password: initial,
      full_name: "Teste Conta",
      termsVersion: version,
      email_confirm: email,
    },
    "session",
    quota,
  );
  await issue("ausente@example.org");
  assert.equal(codes.length, 0);
  await issue(email.toUpperCase());
  await issue();
  assert.equal(codes.length, 1);
  const reset = (code: string, p = password) =>
    resetPassword({ email, code, password: p }, quota);
  const row = await one(
    sql`select id,reset_hash from athletes where email=${email}`,
  );
  assert.equal(row.reset_hash.length, 64);
  await assert.rejects(reset(codes[0], "curta"));
  const bad = codes[0] === "000000" ? "000001" : "000000";
  for (let n = 0; n < 5; n++) await assert.rejects(reset(bad), /inválido/);
  await assert.rejects(reset(codes[0]), /inválido/);
  await q(sql`update athletes set reset_expires=now()-interval '1 minute'`);
  await issue();
  await q(sql`update athletes set reset_expires=now()-interval '1 minute'`);
  await assert.rejects(reset(codes[1]), /expirado/);
  await issue();
  const outcomes = await Promise.allSettled([reset(codes[2]), reset(codes[2])]);
  assert.equal(outcomes.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(await signedIn("session"), undefined);
  await assert.rejects(reset(codes[2]));
  await assert.rejects(
    authenticate("signIn", { email, password: initial }, "old", quota),
  );
  await authenticate("signIn", { email, password }, "new", quota);
  await issue();
  await changePassword(row.id, password, initial, "next");
  await assert.rejects(reset(codes[3]));
  assert.ok(await signedIn("next"));
  // Conta criada com Apple ou Google recebe o código e cria a primeira senha.
  await q(sql`update athletes set password_hash=null,reset_expires=null`);
  await issue();
  assert.equal(codes.length, 4);
  await q(sql`insert into mobile_identities(provider,subject,athlete) values('apple','teste',${row.id})`);
  await issue();
  assert.equal(codes.length, 5);
  await reset(codes[4]);
  await authenticate("signIn", { email, password }, "primeira", quota);
  assert.ok(await signedIn("primeira"));
});
