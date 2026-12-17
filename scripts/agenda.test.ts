import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import { myPlan, saveEvent, regionalFeed } from "../lib/agenda";
import { calendarEntry, hasKm, thisWeekend, eventNotice } from "../lib/planner";
import { clockRJ } from "../lib/races";
import { dateAdd } from "../lib/shared";

test("Favoritos privados, alterações, equipe, indicações públicas e cancelamento", async () => {
  delete process.env.DATABASE_URL;
  const [{ id: a }, { id: b }] = await q(
    sql`insert into athletes(name) values('A'),('B') returning id`,
  );
  const { id } = await one(
    sql`insert into radar_events(title,city,sport,place,starts,kind) values('Volta','Araruama','Corrida','Praça','2098-01-01 06:00','Prova') returning id`,
  );
  await saveEvent(a, { event: id, save: true });
  await saveEvent(a, { event: id, save: true });
  assert.equal((await myPlan(b)).favorites.length, 0);
  const first = await myPlan(a);
  assert.equal(first.favorites.length, 1);
  assert.deepEqual(first.favorites[0].changes, []);
  await q(
    sql`update radar_events set price=2000,registration='Inscrições abertas',info='{"lot":"2"}' where id=${id}`,
  );
  const changed = (await myPlan(a)).favorites[0];
  assert.match(eventNotice(changed, clockRJ()), /Inscrições abertas/);
  assert.ok(changed.changes.includes("Lote"));
  await q(
    sql`insert into ambassadors(athlete,published,active) values(${a},true,true)`,
  );
  await q(
    sql`insert into ambassador_recommendations(event_id,athlete,sponsored) values(${id},${a},false)`,
  );
  assert.equal((await regionalFeed()).length, 1);
  const { id: team } = await one(
    sql`insert into teams(owner_id,name,city,story) values(${a},'Orla','Araruama','História') returning id`,
  );
  const { id: run } = await one(
    sql`insert into team_runs(team,weekday,at_time,place,first_week) values(${team},1,'08:00','Orla','2026-12-14') returning id`,
  );
  await q(
    sql`insert into team_dates(run,week,starts,place,cancelled) values(${run},'2026-12-14','2026-12-16 08:00','Praça',true)`,
  );
  assert.equal((await myPlan(b, "2026-12-14T08:00")).runs.length, 0);
  await q(
    sql`insert into team_members(team,athlete,approved) values(${team},${b},true)`,
  );
  const runs = (await myPlan(b, "2026-12-14T08:00")).runs;
  assert.equal(runs.length, 2);
  assert.ok(runs[0].cancelled);
  assert.equal(runs[1].place, "Orla");
  await q(sql`update radar_events set registration='Cancelado' where id=${id}`);
  assert.equal((await regionalFeed()).length, 0);
  assert.equal(
    eventNotice((await myPlan(a)).favorites[0], clockRJ()),
    "Evento cancelado",
  );
  await assert.rejects(saveEvent(b, { event: id, save: true }));
  await saveEvent(a, { event: id, save: false });
  assert.equal((await myPlan(a)).favorites.length, 0);
});
test("Agenda exporta no horário do RJ sem inventar hora nem injetar campos", () => {
  const event = {
    id: "abc",
    title: "Prova\r\nATTENDEE:teste",
    place: "Praça",
    city: "Saquarema",
    starts: "2026-12-20T06:00",
  };
  const content = calendarEntry(event);
  assert.match(content, /DTSTART:20261220T090000Z/);
  assert.ok(!content.includes("\r\nATTENDEE"));
  assert.match(
    calendarEntry({ ...event, info: { unknown: true } }),
    /DTSTART;VALUE=DATE:20261220/,
  );
  assert.ok(thisWeekend(event.starts, "2026-12-20"));
  assert.ok(thisWeekend(event.starts, "2026-12-16"));
  assert.ok(!thisWeekend(event.starts, dateAdd("2026-12-20", 1)));
  assert.ok(hasKm({ distance: "5 km e 10 km" }, 10));
  assert.ok(!hasKm({ distance: "15 km" }, 5));
  assert.ok(!hasKm({ distance: "5,8 km" }, 5));
  assert.ok(hasKm({ distance: "5 e 10 km" }, 5));
  assert.ok(hasKm({ distance: "21,1 km" }, 21));
});
