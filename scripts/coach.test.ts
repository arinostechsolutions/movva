import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import { askCoach, coachAdmin, balance } from "../lib/coach";
test("Coach mensal isolado", async () => {
  delete process.env.DATABASE_URL;
  assert.notEqual(process.env.NODE_ENV, "production");
  process.env.COACH_BRL_PER_USD = "5.50";
  const email = "qa@example.test";
  const { id } = await one(
    sql`insert into athletes(name,email) values ('Teste',${email}) returning id`,
  );
  const request = () => ({
    requestId: randomUUID(),
    text: "Próximo treino?",
    goal: "5 km",
    level: "iniciante",
    consent: true,
  });
  let hits = 0;
  const provider = async () => {
    hits++;
    return {
      input: 500,
      output: 20,
      answer: { action: "week", focus: "session" } as const,
    };
  };
  const access = (credits: number, enabled = true) =>
    coachAdmin("coachAccess", { credits, enabled, email });
  // Toda conta começa com 100 perguntas, sem liberação manual.
  const fresh = await one(sql`insert into athletes(name,email) values ('Nova','nova@example.test') returning id`);
  assert.deepEqual([(await balance(fresh.id)).enabled, (await balance(fresh.id)).remaining], [true, 100]);
  assert.equal((await askCoach(fresh.id, request(), provider)).status, "ok");
  assert.equal((await balance(fresh.id)).remaining, 99);
  await q(sql`update coach_months set credits=0,used=0 where athlete=${fresh.id}`);
  assert.equal((await balance(fresh.id)).remaining, 100);
  assert.equal((await askCoach(fresh.id, request(), provider)).status, "ok");
  assert.equal((await balance(fresh.id)).remaining, 99);
  await q(sql`delete from coach_months where athlete=${fresh.id}`);
  hits = 0;
  await access(1);
  await assert.rejects(
    askCoach(id, { ...request(), consent: false }, provider),
  );
  await assert.rejects(askCoach(id, { ...request(), cost: 0 }, provider));
  await assert.rejects(askCoach(id,{...request(),conversation:true,health:{km:10}},provider));
  const r = request();
  const answers = await Promise.all(
    [r, r, request()].map((x) => askCoach(id, x, provider)),
  );
  assert.equal(answers.filter((x) => x.status === "ok").length, 1);
  assert.equal(hits, 1);
  assert.equal((await balance(id)).remaining, 0);
  const report = await access(4);
  assert.equal(report.stats.cost, 0.00033);
  assert.equal((await askCoach(id, r, provider)).status, "blocked");
  const failed=await askCoach(id, request(), async () => {
    throw Error("timeout");
  });
  assert.equal(failed.status,"unavailable");
  assert.equal("reason" in failed && failed.reason,"provider");
  assert.equal((await balance(id)).remaining, 3);
  await askCoach(id, request(), async () => ({
    input: 100,
    output: 20,
    answer: null,
  }));
  assert.equal((await balance(id)).remaining, 3);
  await access(4, false);
  assert.equal((await askCoach(id, request(), provider)).status, "blocked");
  await access(4);
  await q(sql`update coach_months set brl=1.9999 where athlete=${id}`);
  await askCoach(id, request(), provider);
  const { stats, items } = await coachAdmin("coachReport", {});
  assert.equal(stats.alerts, 1);
  assert.equal(items[0].uncertain, 1);
  assert.equal(items[0].input, 1100);
  assert.equal((await askCoach(id, request(), provider)).status, "blocked");
  const { receipts } = await one(
    sql`select receipts from coach_months where athlete=${id}`,
  );
  assert.ok(!JSON.stringify(receipts).includes("treino"));
  await q(
    sql`update coach_months set period=period-interval '1 month' where athlete=${id}`,
  );
  assert.equal((await balance(id)).remaining, 100);
  await access(100);
  assert.equal((await balance(id)).remaining, 100);
});
