import test from "node:test";
import assert from "node:assert/strict";
import { decide, office, runOffice, officeBrief } from "../lib/office";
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
