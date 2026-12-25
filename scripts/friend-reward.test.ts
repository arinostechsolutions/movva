import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import { balance, askCoach } from "../lib/coach";
import { myPlan } from "../lib/agenda";

test("Convide e ganhe: um mês e 100 perguntas a mais", async () => {
  delete process.env.DATABASE_URL;
  assert.notEqual(process.env.NODE_ENV, "production");
  const { id } = await one(
    sql`insert into athletes(name,email,friend_code) values('A','a@example.test',gen_random_uuid()) returning id`,
  );
  const add = (n: number) =>
    q(
      sql`insert into athletes(name,email,invited_by) select 'B',gen_random_uuid()::text||'@example.test',${id} from generate_series(1,${n}::int)`,
    );
  await add(29);
  assert.equal((await myPlan(id)).friends, 29);
  assert.equal((await balance(id)).remaining, 100);
  await add(1);
  const earned = await balance(id);
  assert.equal(earned.remaining, 200);
  // Cota do mês esgotada: a partir daqui só o bônus é consumido.
  await q(sql`insert into coach_months(athlete,period,credits,used) values(${id},date_trunc('month',now() at time zone 'America/Sao_Paulo')::date,100,100)`);
  assert.ok(earned.giftUntil);
  await add(1);
  assert.deepEqual((await balance(id)).giftUntil, earned.giftUntil);
  const ask = (requestId = randomUUID(), fail = false) =>
    askCoach(
      id,
      {
        requestId,
        text: "Treino?",
        goal: "5 km",
        level: "iniciante",
        consent: true,
      },
      async () => {
        if (fail) throw Error("offline");
        return {
          input: 100,
          output: 20,
          answer: { action: "week", focus: "session" } as const,
        };
      },
    );
  assert.equal((await ask(randomUUID(), true)).wallet.remaining, 100);
  const key = randomUUID();
  assert.equal((await ask(key)).wallet.remaining, 99);
  assert.equal((await ask(key)).status, "blocked");
  await q(
    sql`update coach_months set period=period-interval '1 month' where athlete=${id}`,
  );
  assert.equal((await ask()).wallet.remaining, 198);
  await q(sql`update coach_months set used=100 where athlete=${id} and period=date_trunc('month',now() at time zone 'America/Sao_Paulo')::date`);
  assert.equal((await ask()).wallet.remaining, 98);
  await q(sql`update friend_progress set spent=99 where athlete=${id}`);
  const pair = await Promise.all([ask(), ask()]);
  assert.equal(pair.filter((x) => x.status === "ok").length, 1);
  assert.equal((await balance(id)).remaining, 0);
  await q(
    sql`update friend_progress set spent=20, earned_at=now()-interval '2 months' where athlete=${id}`,
  );
  await add(29);
  assert.equal((await ask()).status, "blocked");
  assert.equal((await myPlan(id)).giftLeft, 0);
  await q(sql`update coach_months set credits=credits+4 where athlete=${id}`);
  assert.equal((await ask()).wallet.remaining, 3);
});
