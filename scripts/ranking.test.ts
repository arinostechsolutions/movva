import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { q } from "../lib/db";
import { teams } from "../lib/teams";
test("Comunidades abertas e ranking privado", async () => {
  delete process.env.DATABASE_URL;
  assert.notEqual(process.env.NODE_ENV, "production");
  const [a, b, c, d, e] = (
    await q(
      sql`insert into athletes(name) values ('A'),('B'),('C'),('D'),('E') returning id`,
    )
  ).map((r) => r.id);
  const { id } = await teams(
    "teamSave",
    { name: "Orla", city: "RJ", story: "Caminhada" },
    a,
  );
  assert.ok((await teams("teamList", {}, b)).create);
  const call = (op: string, user: string, args: object = {}) =>
    teams("team" + op, { id, ...args }, user);
  const board = { metric: "commitment", period: "week", type: "all", page: 0 };
  await assert.rejects(call("Rank", b, board));
  await assert.rejects(
    call("Save", b, { name: "Outro", city: "RJ", story: "teste" }),
  );
  await assert.rejects(call("RankDefault", b, { metric: "pace" }));
  await call("RankDefault", a, { metric: "days" });
  for (const [i, user] of [a, b, c, d].entries()) {
    if (i) {
      await call("Join", user);
      await assert.rejects(call("RankJoin", user, { goal: 1 }));
      await call("Decide", a, { athlete: user, accept: true });
    }
    await call("RankJoin", user, { goal: i + 1 });
  }
  const end = Date.now() - 5000;
  const send = (user: string, meters = 1200, offset = 0, walk = false) =>
    call("RankSync", user, {
      run: {
        start: end - 600000 - offset,
        end: end - offset,
        seconds: 600,
        meters,
        walk,
      },
    });
  assert.equal((await send(a)).counted, false);
  await q(sql`update rank_members set since_at=now()-interval '21 days'`);
  assert.equal(
    (await Promise.all([send(a), send(a, 1200, 2000)])).filter((r) => r.counted)
      .length,
    1,
  );
  await send(a, 1000, 7 * 86400000);
  await send(b, 900, 0, true);
  await send(c, 1800);
  await send(d, 1500);
  const rank = async (metric: string, type = "all") =>
    (await call("Rank", d, { ...board, metric, type, period: "all" })).items;
  assert.equal((await rank("distance"))[0].name, "A");
  assert.equal((await rank("pace"))[0].name, "C");
  assert.equal((await rank("days", "walk")).length, 1);
  assert.equal((await rank("streak"))[0].streak, 2);
  assert.ok((await rank("commitment")).some((r: any) => r.mine));
  assert.equal((await rank("growth"))[0].score, 20);
  await assert.rejects(call("Rank", e, board));
  await call("RankExit", c);
  assert.equal((await rank("days")).length, 3);
  await call("Leave", b);
  assert.equal((await rank("days")).length, 2);
  await assert.rejects(call("Rank", b, board));
});
