import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import { authenticate, signedIn } from "../lib/auth";
import { version } from "../lib/legal";
import { personal } from "../lib/personal";
import { deleteAccount } from "../lib/account-delete";
import { autoGoal, runKey, training } from "../lib/training";

delete process.env.DATABASE_URL;
const password = ["senha", "de", "teste"].join("-");
async function person(n: string, terms = version) {
  const email = n + "@example.test";
  await authenticate("register", { full_name: "Teste Conta", email, email_confirm: email, password, termsVersion: terms }, "sessao-" + n, async () => {});
  return (await signedIn("sessao-" + n)).id as string;
}
const run = (day: string, end: number, more = {}) => ({ day, end, title: "Corrida livre", duration: 30, seconds: 1800, km: 5, walk: false, ...more });
const plan = (goal: string) => ({ ready: true, goal, mins: 30, week: [1, 3], height: 180, weight: 80, birthDate: "1990-01-01", gps: true });
const sync = (me: string, b: object) => training("trainingSync", b as Record<string, unknown>, me) as Promise<any>;

test("dois aparelhos juntam treinos, e o que foi apagado não volta", async () => {
  const me = await person("junta");
  const a = run("2027-01-02", 100), b = run("2027-01-03", 200), c = run("2027-01-04", 300);
  let r = await sync(me, { profile: plan("five"), profileAt: 1000, runs: [a, b], earned: { first: true } });
  assert.equal(r.runs.length, 2);
  assert.deepEqual(["height", "weight", "birthDate", "gps"].filter((k) => k in r.profile), []);
  // Aparelho novo, sem nada: recebe tudo.
  r = await sync(me, {});
  assert.equal(r.profile.goal, "five");
  assert.equal(r.runs[0].day, "2027-01-03");
  assert.equal(r.earned.first, true);
  assert.deepEqual(await sync(me, { rev: r.rev }), { rev: r.rev });
  // Segundo aparelho envia outro treino e apaga um.
  r = await sync(me, { rev: r.rev, runs: [b, c], erased: [runKey(a)] });
  assert.deepEqual(r.runs.map((x: any) => x.end), [300, 200]);
  // O primeiro ainda tem o apagado e não o ressuscita.
  r = await sync(me, { profile: plan("five"), profileAt: 1000, runs: [a, b] });
  assert.deepEqual(r.runs.map((x: any) => x.end), [300, 200]);
  assert.ok(r.gone.includes(runKey(a)));
  // Vale o plano mudado por último. Relógio adiantado não trava o plano.
  assert.equal((await sync(me, { profile: plan("ten"), profileAt: 2000 })).profile.goal, "ten");
  assert.equal((await sync(me, { profile: plan("walk"), profileAt: 1500 })).profile.goal, "ten");
  assert.ok((await sync(me, { profile: plan("half"), profileAt: 9e15 })).profileAt <= Date.now());
  // Primeiro envio de um aparelho parado não troca o plano. Com treino mais novo, troca.
  assert.equal((await sync(me, { profile: plan("walk"), profileAt: 1, last: "2026-12-01" })).profile.goal, "half");
});

test("envios ao mesmo tempo não perdem treino, e dado inválido fica de fora", async () => {
  const me = await person("junto");
  await sync(me, { profile: plan("five"), profileAt: 1 });
  await Promise.all([1, 2, 3].map((n) => sync(me, { runs: [run("2027-01-0" + n, n)] })));
  const r = await sync(me, { runs: [{ day: "ontem", title: "x", duration: 1 }, run("2027-01-05", 5, { ascent: 90, route: [1, 2] })] });
  assert.equal(r.runs.length, 4);
  assert.ok(!("route" in r.runs[0]) && !("ascent" in r.runs[0]));
});

test("quem não viu o aviso novo é perguntado antes, e desligar apaga a cópia", async () => {
  const me = await person("aviso", "2026-12-25.1");
  assert.deepEqual(await sync(me, { runs: [run("2027-01-02", 1)] }), { ask: true });
  assert.equal(await one(sql`select 1 from athlete_training where athlete=${me}`), undefined);
  assert.equal((await sync(me, { agree: true, runs: [run("2027-01-02", 1)] })).runs.length, 1);
  assert.equal((await sync(me, {})).runs.length, 1);
  assert.deepEqual(await training("trainingOff", { off: true }, me), { off: true });
  assert.deepEqual(await sync(me, { runs: [run("2027-01-02", 1)] }), { off: true });
  assert.equal((await one(sql`select jsonb_array_length(runs) as n from athlete_training where athlete=${me}`)).n, 0);
  await training("trainingOff", { off: false }, me);
  assert.equal((await sync(me, { runs: [run("2027-01-02", 1)] })).runs.length, 1);
  const w = await sync(me, { wipe: true });
  assert.deepEqual([w.profile, w.runs.length], [null, 0]);
  assert.equal((await sync(me, { runs: [run("2027-01-02", 1)] })).runs.length, 0);
  await deleteAccount(me, { password }, async () => {});
  assert.equal(await one(sql`select 1 from athlete_training where athlete=${me}`), undefined);
});

test("treino marca o desafio pessoal e respeita quem desfez", async () => {
  const me = await person("desafio"), today = "2027-01-10";
  for (const id of ["ritmo", "lagos", "passo", "pedal"]) await personal("joinGoal", id, me, "2027-01-08");
  const days = [
    { day: "2027-01-07", walk: false, minutes: 40 },
    { day: "2027-01-08", walk: false, minutes: 30 },
    { day: "2027-01-09", walk: true, minutes: 8 },
    { day: "2027-01-10", walk: false, minutes: 3 },
    { day: "2027-01-10", walk: true, minutes: 12 },
    { day: "2027-01-11", walk: false, minutes: 30 },
  ];
  const count = async () => Object.fromEntries((await q(sql`select slug,cardinality(days)::int as n from personal_challenges where athlete=${me}`)).map((r: any) => [r.slug, r.n]));
  const r = await autoGoal(days, me, today);
  assert.deepEqual(await count(), { ritmo: 1, lagos: 3, passo: 1, pedal: 0 });
  assert.equal(r.personal.find((x: any) => x.slug === "lagos").marked, true);
  await autoGoal(days, me, today);
  await personal("undoGoal", "lagos", me, today);
  await autoGoal(days, me, today);
  assert.equal((await count()).lagos, 2);
  await personal("markGoal", "lagos", me, today);
  assert.equal((await count()).lagos, 3);
  await autoGoal(["12", "13", "14", "15", "16", "17"].map((d) => ({ day: "2027-01-" + d, walk: false, minutes: 30 })), me, "2027-01-20");
  assert.deepEqual(await count(), { ritmo: 3, lagos: 7, passo: 1, pedal: 0 });
});
