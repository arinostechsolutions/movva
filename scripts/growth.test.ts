import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { q } from "../lib/db";
import { growth } from "../lib/growth";

test("Crescimento conta atletas uma vez por semana e exclui hoje no horário do RJ", async () => {
  delete process.env.DATABASE_URL;
  const [a, b, c] =
    await q(sql`insert into athletes (name,email,created_at) values
    ('A','a@example.org','2026-12-16 12:00Z'),('B','b@example.org','2026-12-17 02:59Z'),('C','c@example.org','2026-12-17 03:00Z') returning id`);
  await q(sql`insert into personal_challenges(athlete,slug,joined,days) values
   (${a.id},'a','2026-12-03','{2026-12-10,2026-12-16}'),
   (${b.id},'b','2026-12-09','{2026-12-17}'),(${c.id},'c','2026-12-02','{2026-12-13}')`);
  const r = await growth("2026-12-17");
  assert.deepEqual(r.retention, {
    previous: 2,
    recent: 2,
    returning_accounts: 1,
  });
  assert.equal(r.windows[0].accounts, 2);
  assert.equal(r.windows[1].start, "2026-12-10");
  assert.equal(r.windows[2].finish, "2026-12-09");
  assert.equal(r.current.radar_sent, null);
  assert.ok(!JSON.stringify(r).includes("@"));
});
