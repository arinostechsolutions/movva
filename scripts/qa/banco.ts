import test from "node:test";
import assert from "node:assert/strict";
import { database } from "./fixture";

test("Favoritos: unicidade, integridade referencial, rollback e cascata", async (t) => {
  const pg = await database(t);
  await pg.exec(`insert into athletes(name) values('Teste QA');
    insert into radar_events(title,city,sport,place,starts,kind)
    values('Teste','Araruama','Corrida','Praça',current_date+1,'Prova')`);
  const save =
    "insert into saved_events(athlete,event_id,baseline) select a.id,e.id,'{}' from athletes a cross join radar_events e";
  const count = async () =>
    (await pg.query<{ n: number }>("select count(*)::int n from saved_events"))
      .rows[0].n;
  await pg.exec(save);
  assert.equal(await count(), 1);
  await assert.rejects(pg.exec(save), { code: "23505" });
  await assert.rejects(
    pg.exec("update saved_events set event_id=gen_random_uuid()"),
    { code: "23503" },
  );
  await pg.exec("begin; delete from radar_events; rollback");
  assert.equal(await count(), 1);
  await pg.exec("delete from radar_events");
  assert.equal(await count(), 0);
});
