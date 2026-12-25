import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import { balance, askCoach } from "../lib/coach";
import { claimFriend } from "../lib/friends";
import { myPlan } from "../lib/agenda";

const month = sql`date_trunc('month',now() at time zone 'America/Sao_Paulo')::date`;
const person = async (name: string, days = 0, inviter: string | null = null) =>
  (await one(sql`insert into athletes(name,email,friend_code,created_at,invited_by)
    values(${name},gen_random_uuid()::text||'@example.test',gen_random_uuid(),now()-make_interval(days=>${days}::int),${inviter}) returning id,username`)) as { id: string; username: string };
const ask = (id: string, fail = false) =>
  askCoach(
    id,
    { requestId: randomUUID(), text: "Treino?", goal: "5 km", level: "iniciante", consent: true },
    async () => {
      if (fail) throw Error("offline");
      return { input: 100, output: 20, answer: { action: "week", focus: "session" } as const };
    },
  );

test("Convite dá 20 perguntas por mês aos dois lados", async () => {
  delete process.env.DATABASE_URL;
  assert.notEqual(process.env.NODE_ENV, "production");
  const host = await person("Ana", 60);
  assert.equal((await balance(host.id)).remaining, 100);

  // Pelo link do site, a indicação entra no cadastro.
  const web = await person("Bia", 0, host.id);
  assert.equal((await balance(web.id)).remaining, 120);
  assert.equal((await balance(web.id)).canClaim, false);
  assert.equal((await balance(host.id)).remaining, 120);

  // Pelo app, a pessoa informa quem convidou.
  const app = await person("Caio");
  assert.equal((await balance(app.id)).canClaim, true);
  await claimFriend(app.id, " @" + host.username.toUpperCase());
  const state = await balance(host.id);
  assert.deepEqual([state.friends, state.bonus, state.remaining], [2, 40, 140]);
  assert.equal((await balance(app.id)).remaining, 120);
  assert.equal((await myPlan(host.id)).friends, 2);

  // Não repete, não vale para si, para conta mais nova nem fora do prazo.
  await assert.rejects(claimFriend(app.id, host.username));
  await assert.rejects(claimFriend(host.id, app.username));
  const late = await person("Lia", 20);
  assert.equal((await balance(late.id)).canClaim, false);
  await assert.rejects(claimFriend(late.id, host.username));
  const solo = await person("Davi");
  await assert.rejects(claimFriend(solo.id, solo.username));
  await assert.rejects(claimFriend(solo.id, "ninguem_000"));
  assert.equal((await balance(host.id)).friends, 2);

  // A cota maior vale na hora de perguntar e devolve em caso de falha.
  await q(sql`insert into coach_months(athlete,period,credits,used) values(${host.id},${month},100,139)`);
  assert.equal((await ask(host.id, true)).wallet.remaining, 1);
  assert.equal((await ask(host.id)).wallet.remaining, 0);
  assert.equal((await ask(host.id)).status, "blocked");

  // Até 10 amigos.
  await q(sql`insert into athletes(name,email,invited_by) select 'E',gen_random_uuid()::text||'@example.test',${host.id} from generate_series(1,12)`);
  assert.equal((await balance(host.id)).bonus, 200);
});
