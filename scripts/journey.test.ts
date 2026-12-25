import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import { journeyReport, recordJourney } from "../lib/journey";

const send = (device: string, list: [string, string, number?][], x: { ago?: number; platform?: string; from?: number } = {}) =>
  recordJourney({ device, platform: x.platform ?? "web-android", build: "abc", events: list.map(([kind, detail, ms], i) => ({ n: (x.from ?? 0) + i + 1, ago: x.ago ?? 0, kind, detail, ms })) });
const hour = 3600000;
test("mostra onde cada aparelho parou e quem terminou", async () => {
  const [ana, bia, caio, davi, eva] = Array.from({ length: 5 }, () => randomUUID());
  await send(ana, [["open", "abriu"], ["step", "inicio"], ["left", "inicio", 4000], ["step", "nome"], ["fill", "nome:ok"], ["step", "cadastro"], ["field", "criar.email:sem-arroba"], ["auth", "register:ok"], ["done", "onboarding"], ["screen", "hub"]]);
  await send(bia, [["step", "inicio"], ["left", "inicio", 8000], ["step", "nome"], ["fill", "nome:ok"], ["step", "nascimento"], ["fill", "nascimento:pulou"], ["step", "cidade"]], { ago: 2 * hour, platform: "app-ios" });
  await send(caio, [["step", "inicio"], ["step", "entrar"], ["auth", "signIn:ok"]], { ago: 2 * hour });
  await send(davi, [["step", "inicio"]]);
  await send(eva, [["screen", "events"], ["fail", "rate:conexao"], ["crash", "TypeError@10:20"]]);
  const r = await journeyReport({ days: 7, from: "" }), at = (k: string) => r.funnel.find((x: any) => x.step === k)?.devices;
  assert.deepEqual([r.devices, r.begun, r.done, r.existing, r.stopped, r.going], [5, 4, 1, 1, 1, 1]);
  assert.deepEqual([at("inicio"), at("nome"), at("cidade"), at("cadastro")], [4, 2, 1, 1]);
  assert.deepEqual(r.stops, [{ step: "cidade", devices: 1 }]);
  assert.equal(r.times.find((x: any) => x.step === "inicio").ms, 6000);
  assert.equal(r.problems.length, 2);
  const phone = await journeyReport({ days: 7, from: "app" });
  assert.deepEqual([phone.devices, phone.begun, phone.stopped], [1, 1, 1]);
  assert.equal((await journeyReport({ days: 1, from: "web-ios" })).begun, 0);
});
test("reenvio não duplica, e desligar apaga o registro", async () => {
  const id = randomUUID(), count = async () => (await one(sql`select count(*)::int as c from journey_events where device=${id}`)).c;
  await send(id, [["open", "abriu"], ["screen", "hub"]]);
  await send(id, [["open", "abriu"], ["screen", "hub"], ["screen", "events"]]);
  assert.equal(await count(), 3);
  await recordJourney({ device: id, erase: true, platform: "web-android", build: "", events: [] });
  assert.equal(await count(), 0);
});
test("recusa texto livre e não guarda nada que ligue à conta", async () => {
  for (const bad of ["Ana Maria", "ana(at)x", "x".repeat(61), "são"]) await assert.rejects(send(randomUUID(), [["field", bad]]));
  await assert.rejects(send(randomUUID(), [["outro", "x"]]));
  const cols = (await q(sql`select column_name as c from information_schema.columns where table_name='journey_events' order by 1`)).map((x: any) => x.c);
  assert.deepEqual(cols, ["at", "build", "detail", "device", "kind", "ms", "n", "platform"]);
});
test("conta quem volta no dia seguinte e na semana", async () => {
  const id = randomUUID(), before = (await journeyReport({ days: 1, from: "web-ios" })).back;
  await recordJourney({ device: id, platform: "pwa-ios", build: "", events: [{ n: 1, ago: 48 * hour, kind: "open", detail: "abriu" }, { n: 2, ago: 24 * hour, kind: "open", detail: "abriu" }] });
  const { back } = await journeyReport({ days: 1, from: "web-ios" });
  assert.deepEqual([back.d1of - before.d1of, back.d1 - before.d1, back.d7of], [1, 1, 0]);
});
