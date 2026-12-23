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
  await assert.rejects(teams("teamSave", input));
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
  const code = (
    await pg.query<{ code: string }>(
      "update ambassadors set published=true where athlete=$1 returning code",
      [owner],
    )
  ).rows[0].code;
  const nextRun = async () => {
    const profile = await community(
      "ambDirectory",
      { code },
      null,
      false,
      async () => {},
    );
    assert.ok("people" in profile && profile.people);
    return profile.people[0].teams[0].nextRun;
  };
  assert.equal(await nextRun(), "25/12 · 07:00");
  await call("Join", member);
  const role = { athlete: member, manager: true };
  await assert.rejects(call("Role", owner, role));
  await assert.rejects(call("Check", member, ref));
  assert.equal(
    (await call("People", owner, { kind: "pending" })).items[0].name,
    "Bia",
  );
  await call("Decide", owner, { athlete: member, accept: true });
  await assert.rejects(call("Check", member, ref));
  await call("Change", owner, change);
  assert.equal(await nextRun(), "17/12 · 09:10");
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
  await call("Join", other, { shareManagement: true });
  await call("Decide", owner, { athlete: other, accept: true });
  await call("Check", other, ref);
  assert.equal((await call("Detail", owner)).runs[0].total, 2);
  assert.equal((await call("People", owner, list)).items.length, 2);

  const range = { from: "2026-12-01", until: "2026-12-17" };
  await assert.rejects(call("Impact", member, range));
  await assert.rejects(call("Role", member, role));
  await call("Role", owner, role);
  const delegated = await call("Detail", member);
  assert.ok(delegated.mine && !delegated.owner);
  const visible = await call("People", member, list);
  assert.equal(visible.items.length, 1);
  assert.equal(visible.items[0].name, "Caio");
  assert.equal(
    (await call("People", member, { kind: "members" })).items.length,
    1,
  );
  await assert.rejects(
    call("Impact", member, { ...range, until: "2026-12-20" }),
  );
  await assert.rejects(call("Role", member, { ...role, athlete: other }));
  await assert.rejects(
    call("Decide", owner, { athlete: member, accept: false, member: true }),
  );
  await call("Save", member, {
    ...input,
    kind: "Extensão universitária",
    institution: "Universidade",
    founding: true,
  });
  assert.equal((await call("Detail", owner)).founding, false);
  const grant = (admin: boolean) =>
    community(
      "ambFounding",
      { team: id, founding: true },
      null,
      admin,
      async () => {},
    );
  await assert.rejects(grant(false));
  await grant(true);
  assert.equal((await call("Detail", member)).founding, true);
  assert.equal(
    (await call("List", member, { search: "Universidade" })).items.length,
    1,
  );
  const action = {
    day: "2026-12-17",
    time: "10:00",
    campaign: "Corrida solidária",
    purpose: "Arrecadar alimentos",
    place: "Campus",
  };
  await call("Campaign", member, action);
  const meeting = (await call("Detail", owner)).runs.find(
    (r: any) => r.campaign,
  );
  const record = { run: meeting.id, week, outcome: "10 kg de alimentos" };
  await assert.rejects(call("Outcome", member, record));
  t.mock.timers.setTime(Date.parse("2026-12-17T13:10Z"));
  await call("Outcome", member, record);
  let report = await call("Impact", member, range);
  assert.equal(report.meetings, 1);
  assert.equal(report.sessions.length, 2);
  await call("Check", member, record);
  report = await call("Impact", owner, range);
  assert.deepEqual(
    [report.visits, report.attendees, report.returning, report.meetings],
    [3, 2, 1, 2],
  );
  assert.equal(report.sessions[1].outcome, record.outcome);
  assert.ok(!JSON.stringify(report).includes(member));
  assert.equal(
    (await call("Detail", other)).runs.some((r: any) => "outcome" in r),
    false,
  );
  await call("Role", owner, { ...role, manager: false });
  await assert.rejects(call("Impact", member, range));
  await assert.rejects(call("Save", member, input));
  await assert.rejects(call("Campaign", member, action));
  await call("Decide", owner, { athlete: other, accept: false, member: true });
  await call("Leave", member);
  assert.ok(
    (await call("People", owner, list)).items.some(
      (p: { name: string }) => p.name === "Bia",
    ),
  );
  await call("End", owner, ref);
  assert.equal((await call("Detail", owner, { offset: 1 })).runs.length, 0);
  const people=await pg.query<{username:string}>("insert into athletes(name,full_name) values ('Afonso','Afonso Oliveira'),('Afonso Oliveira',null),('João Sá',null) returning username")
  const names=people.rows.map(p=>p.username)
  assert.match(names[0],/^afonso_oliveira_\d{3,}$/)
  assert.match(names[2],/^joao_sa_\d{3,}$/)
  assert.equal(new Set(names).size,3)
  const group=await teams("teamSave",{...input,name:"Aberta",access:"public"},owner)
  const groupCall=(action:string,u:string,data:object={})=>teams("team"+action,{id:group.id,...data},u)
  await groupCall("Join",member)
  assert.equal((await groupCall("Detail",member)).approved,true)
  assert.equal((await groupCall("Detail",owner)).members,2)
  await groupCall("Run",owner,{weekday:4,time:"07:00",place:"Praça"})
  await groupCall("Save",owner,{...input,name:"Fechada",access:"private"})
  assert.equal((await groupCall("Detail",other)).runs.length,0)
  await assert.rejects(groupCall("Join",other,{approved:true}))
  const username=(await pg.query<{username:string}>("select username from athletes where id=$1",[other])).rows[0].username
  await assert.rejects(groupCall("Invite",member,{username}))
  await groupCall("Invite",owner,{username:"@"+username})
  assert.equal((await groupCall("List",other)).items[0].invited,true)
  await groupCall("Join",other)
  assert.equal((await groupCall("Detail",other)).members,3)
  await groupCall("Leave",other)
  await assert.rejects(groupCall("Join",other))
  await pg.query("update ambassadors set active=false where athlete=$1", [
    owner,
  ]);
  await assert.rejects(call("Detail", owner));
});
