import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import sharp from "sharp";
import { one, q } from "../lib/db";
import { authenticate } from "../lib/auth";
import { version } from "../lib/legal";
import { campaignFrom, scriptFor, rankIdeas, dayOf } from "../lib/creative";
import {
  editions,
  recordOrganic,
  updateEdition,
  creativeSummary,
} from "../lib/creative-store";
import { produceDay } from "./creative";
test("Marina · 30 dias, 8 ideias, 3 níveis e origem fechada", () => {
  const posts = Array.from({ length: 30 }, (_, i) => scriptFor(i + 1, []));
  assert.equal(posts[29].day, "2027-01-18");
  assert.equal(new Set(posts.map((b) => b.idea)).size, 8);
  assert.equal(new Set(posts.map((b) => b.level)).size, 3);
  assert.equal(new Set(posts.map((b) => b.url)).size, 30);
  for (const b of posts) {
    assert.equal(campaignFrom(new URL(b.url).search), b.key);
    assert.equal(dayOf(b.day), b.n);
    assert.match(b.caption, /virtual/);
  }
  assert.throws(() => scriptFor(31, []));
  assert.equal(campaignFrom("?utm_content=marina01"), null);
  const rows = [0, 1, 2].map((idea) => ({
    n: idea + 1,
    idea,
    published: idea !== 2,
    visits: 30,
    signups: idea + 2,
    returns: 0,
  }));
  assert.equal(rankIdeas(rows)[0].idea, 1);
  assert.equal(scriptFor(8, rows).idea, 1);
  assert.equal(scriptFor(8, [rows[0]]).idea, 7);
});
test("Estúdio · pausa, idempotência, arte, cadastro real e confirmação manual", async () => {
  delete process.env.DATABASE_URL;
  await produceDay("2026-12-18");
  await produceDay("2027-01-19");
  await q(sql`update office_policy set paused=true`);
  await produceDay("2026-12-20");
  assert.equal((await editions()).length, 0);
  await q(sql`update office_policy set paused=false`);
  await Promise.all([produceDay("2026-12-19"), produceDay("2026-12-20")]);
  assert.equal((await editions()).length, 1);
  const { story } = await one(sql`select story from creative_organic`);
  const info = await sharp(Buffer.from(story, "base64")).metadata();
  assert.deepEqual([info.width, info.height], [1080, 1920]);
  const campaign = "marina01";
  await assert.rejects(recordOrganic({ event: "signups", campaign }));
  await assert.rejects(recordOrganic({ event: "visit", campaign: "marina99" }));
  await recordOrganic({ event: "visit", campaign });
  const email = "test@example.org";
  const register = () =>
    authenticate(
      "register",
      {
        campaign,
        email,
        email_confirm: email,
        password: "localTest",
        full_name: "Conta Teste",
        termsVersion: version,
      },
      "local",
      async () => {},
    );
  await register();
  await assert.rejects(register());
  assert.match(await creativeSummary("2026-12-20"), /0 publicações/);
  await updateEdition({ n: 1, published: true, reach: 100 });
  await recordOrganic({ event: "return7", campaign });
  assert.match(
    await creativeSummary("2026-12-20"),
    /1 visitas · 1 cadastros · 1 retornos/,
  );
  const [row] = await editions();
  assert.equal(row.reach, 100);
  assert.ok(!("story" in row));
});
