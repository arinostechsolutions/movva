import test from "node:test";
import assert from "node:assert/strict";
import { decide, office, runOffice, officeBrief } from "../lib/office";
import { activity, observe } from "../lib/activity";
import { sql } from "drizzle-orm";
import { q } from "../lib/db";
test("Escritório: concorrência, pausa, revisão, foco e campanhas", async () => {
  delete process.env.DATABASE_URL;
  await Promise.all([runOffice(), runOffice()]);
  const { rounds, config } = await office();
  assert.equal(rounds.length, 1);
  const { s, draft } = rounds[0].plan;
  assert.ok((await officeBrief()).includes(draft));
  assert.equal(decide("accounts", { ...s, published: 3 }).key, "invite");
  assert.equal(
    decide("accounts", { ...s, opens: 30, complete: true }).key,
    "form",
  );
  assert.equal(decide("accounts", { ...s, accounts: 1000 }).key, "challenge");
  await assert.rejects(office({ ...config, focus: "send" }));
  const paused = await office({ ...config, paused: true });
  await runOffice();
  assert.equal((await office()).rounds.length, 1);
  assert.equal(await officeBrief(), "");
  await assert.rejects(office(config));
  const next = await office({
    ...paused.config,
    paused: false,
    focus: "partners",
  });
  assert.equal(next.rounds[0].plan.key, "sale");
  assert.equal(next.rounds.length, 2);
});

test("Escritório ao vivo • simultaneidade, término, falha e perda de sinal", async () => {
  delete process.env.DATABASE_URL;
  await observe("studio", async () => {
    await observe("growth", async () => {
      const rows = await activity();
      assert.deepEqual(
        rows
          .filter((x) => x.state === "running")
          .map((x) => x.seat)
          .sort(),
        ["growth", "studio"],
      );
    });
    const rows = await activity();
    assert.equal(rows.find((x) => x.seat === "growth").state, "finished");
    assert.equal(rows.find((x) => x.seat === "studio").state, "running");
  });
  await assert.rejects(
    observe("sales", async () => {
      throw Error("synthetic");
    }),
    /synthetic/,
  );
  await q(
    sql`insert into office_activity(seat,pulse) values('geo',now()-interval '2 minutes')`,
  );
  await q(
    sql`insert into radar_log(day,task,status) values(current_date,'synthetic','running')`,
  );
  const rows = await activity();
  assert.equal(rows.find((x) => x.seat === "sales").state, "error");
  assert.equal(rows.find((x) => x.seat === "geo").state, "stale");
  assert.equal(rows.find((x) => x.seat === "radar").state, "running");
  assert.ok(!JSON.stringify(rows).includes("synthetic"));
  await observe("geo", async () => true);
  await q(
    sql`insert into radar_log(day,task,status) values(current_date,'synthetic','ok')`,
  );
  assert.ok(
    (await activity())
      .filter((x) => ["geo", "radar"].includes(x.seat))
      .every((x) => x.ended && x.state === "finished"),
  );
});
