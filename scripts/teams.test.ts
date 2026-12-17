import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readFileSync } from "node:fs";
import { community } from "../lib/community";
import { teams } from "../lib/teams";
test("Equipes • aprovação, ajuste semanal, presença única, histórico e acesso", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  const schema = readFileSync("schema.sql", "utf8");
  await pg.exec(schema);
  await pg.exec(schema);
  const db = drizzle(pg);
  (globalThis as any).movvaDb = Promise.resolve(
    async (s: import("drizzle-orm").SQL) => (await db.execute(s)).rows,
  );
  const [owner, member, other] = (
    await pg.query<{ id: string }>(
      "insert into athletes(name) values ('Ana'),('Bia'),('Caio') returning id",
    )
  ).rows.map((a) => a.id);
  await pg.query("insert into ambassadors(athlete) values ($1),($2)", [
    owner,
    other,
  ]);
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2026-12-17T12:00Z"),
  });
  const input = { name: "Orla", city: "Araruama", story: "Corremos na orla" };
  await assert.rejects(teams("teamSave", input, member));
  const { id } = await teams("teamSave", input, owner);
  const call = (act: string, u: string, data: object = {}) =>
    teams("team" + act, { id, ...data }, u);
  assert.equal((await call("List", member)).items.length, 1);
  await call("Run", owner, { weekday: 4, time: "07:00", place: "Praça" });
  const { runs, week } = await call("Detail", owner);
  const ref = { week, run: runs[0].id };
  const change = {
    ...ref,
    day: "2026-12-17",
    time: "09:10",
    place: "Ponte",
    cancelled: false,
  };
  await assert.rejects(call("Change", other, change));
  await assert.rejects(call("Change", owner, { ...change, day: "2026-12-24" }));
  await call("Change", owner, { ...change, cancelled: true });
  const code = (await pg.query<{code:string}>(
    "update ambassadors set published=true where athlete=$1 returning code",[owner]
  )).rows[0].code;
  const nextRun = async () => {
    const profile = await community("ambDirectory",{code},null,false,async()=>{});
    assert.ok("people" in profile && profile.people);
    return profile.people[0].teams[0].nextRun;
  };
  assert.equal(await nextRun(),"25/12 · 07:00");
  await call("Join", member);
  await assert.rejects(call("Check", member, ref));
  assert.equal(
    (await call("People", owner, { kind: "pending" })).items[0].name,
    "Bia",
  );
  await call("Decide", owner, { athlete: member, accept: true });
  await assert.rejects(call("Check", member, ref));
  await call("Change", owner, change);
  assert.equal(await nextRun(),"17/12 · 09:10");
  assert.equal(
    (await call("Detail", member, { offset: 1 })).runs[0].place,
    "Praça",
  );
  await assert.rejects(call("Check", member, { ...ref, week: "2026-12-21" }));
  await call("Check", member, ref);
  await assert.rejects(call("Check", member, ref));
  await assert.rejects(call("Change", owner, change));
  assert.equal((await call("Detail", owner)).runs[0].total, 1);
  assert.equal((await call("Detail", member)).runs[0].total, undefined);
  const list = { kind: "attendance", ...ref };
  await assert.rejects(call("People", other, list));
  await call("Join", other);
  await call("Decide", owner, { athlete: other, accept: true });
  await call("Check", other, ref);
  assert.equal((await call("Detail", owner)).runs[0].total, 2);
  assert.equal((await call("People", owner, list)).items.length, 2);
  await call("Decide", owner, { athlete: other, accept: false, member: true });
  await call("Leave", member);
  assert.ok(
    (await call("People", owner, list)).items.some(
      (p: { name: string }) => p.name === "Bia",
    ),
  );
  await call("End", owner, ref);
  assert.equal((await call("Detail", owner, { offset: 1 })).runs.length, 0);
  await pg.query("update ambassadors set active=false where athlete=$1", [
    owner,
  ]);
  await assert.rejects(call("Detail", owner));
});
