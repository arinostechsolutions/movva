import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readFileSync } from "node:fs";
import { applications } from "../lib/applications";

test("Candidatura privada, deduplicação, falha do Resend, reenvio e arquivo", async (t) => {
  const pg = new PGlite();
  const env = process.env;
  t.after(async () => {
    process.env = env;
    await pg.close();
  });
  process.env = {
    ...env,
    RESEND_API_KEY: "mock",
    RESEND_FROM_EMAIL: "teste@example.org",
  };
  await pg.exec(readFileSync("schema.sql", "utf8"));
  const db = drizzle(pg);
  (globalThis as any).movvaDb = Promise.resolve(
    async (s: import("drizzle-orm").SQL) => (await db.execute(s)).rows,
  );
  const tasks: (() => Promise<void>)[] = [];
  const call = (action: string, b: Record<string, unknown>, admin = false) =>
    applications(
      "application" + action,
      b,
      admin,
      async () => {},
      (f) => tasks.push(f),
    );
  const input = {
    name: "Ana Luz",
    city: "Araruama",
    whatsapp: "+55 (22) 99999-1234",
    instagram: "@Ana.Luz",
    email: "ANA@example.org",
    motivation: "Quero incentivar caminhadas na lagoa.",
    consent: true,
  };
  const pending = { archived: false, page: 0 };
  await assert.rejects(call("Submit", { ...input, consent: false }));
  await assert.rejects(call("Submit", { ...input, instagram: "../x" }));
  await call("Submit", input);
  await call("Submit", input);
  assert.equal(tasks.length, 1);
  await assert.rejects(call("List", pending));
  const get = async (archived = false) =>
    ((await call("List", { archived, page: 0 }, true)) as any).items;
  const [r] = await get();
  assert.equal(r.instagram, "ana.luz");
  assert.equal(r.whatsapp, "22999991234");
  let success = false;
  const send = t.mock.method(
    globalThis,
    "fetch",
    async (_: unknown, opts: RequestInit) =>
      success
        ? Response.json({ id: "ok" })
        : new Response(null, { status: 500 }),
  );
  await tasks[0]();
  assert.equal((await get()).length, 1);
  await pg.exec(
    "update ambassador_applications set attempted_at=now()-interval '2 minutes'",
  );
  assert.equal((await get())[0].delivery, "retry");
  success = true;
  await assert.rejects(call("Retry", r));
  await call("Retry", r, true);
  const mail = JSON.parse(String(send.mock.calls[1].arguments[1]!.body));
  assert.deepEqual(mail.to, ["ana@example.org"]);
  assert.match(mail.html, /#e3ff00/);
  assert.ok(!mail.html.includes(input.motivation));
  assert.equal((await get())[0].delivery, "sent");
  await assert.rejects(call("Retry", r, true));
  await call("Review", { ...r, archived: true }, true);
  assert.equal((await get()).length, 0);
  assert.equal((await get(true)).length, 1);
  await call("Review", { ...r, archived: false }, true);
  assert.equal((await get()).length, 1);
});
