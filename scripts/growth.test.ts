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

import { phase, milestone } from "../lib/movvers";
import { score, campaignReport } from "./movva-1000";
test("MOVVA 1000 · marcos, coorte completa de sete dias e fechamento", async () => {
  delete process.env.DATABASE_URL;
  assert.equal(phase("2026-12-17"), null);
  assert.equal(phase("2027-01-16")?.target, 200);
  assert.equal(phase("2027-01-17")?.target, 500);
  assert.equal(phase("2027-02-16")?.target, 1000);
  assert.equal(phase("2027-03-17")?.n, 90);
  assert.equal(phase("2027-03-19"), null);
  assert.equal(milestone(500), 750);
  const [a, b] = await q(sql`insert into athletes(name,email,created_at) values
 ('t','test1@example.org','2026-11-20 12:00Z'),('u','test2@example.org','2026-11-20 10:00Z') returning id`);
  await q(sql`insert into personal_challenges(athlete,slug,joined,days) values
 (${a.id},'a','2026-11-20','{2026-12-11,2026-12-17}'),(${b.id},'b','2026-11-20','{2026-12-10,2026-12-18}')`);
  const s = await growth("2026-12-18");
  assert.equal(s.cohort.eligible, 2);
  assert.equal(score(s)["Retorno D22–28 (%)"], 50);
  assert.match(campaignReport(s).join(" "), /Dia 1\/90/);
});

import { offerAction, offers } from "../lib/community-offers";
import { sponsorSubject } from "../lib/pricing";
import { today } from "../lib/shared";
test("Clube gratuito · autorização, privacidade, uso único e encerramento", async () => {
  delete process.env.DATABASE_URL;
  const [u] = await q(
    sql`insert into athletes(name,email) values('Test','offer@example.org') returning id`,
  );
  const [r] = await q(
    sql`insert into contact_requests(subject,email,message,details) values(${sponsorSubject},'shop@example.org','teste','{"store":"Loja","city":"Araruama"}') returning id`,
  );
  const body = { id: r.id, agreed: true, until: today(), benefit: "Café 10%" };
  await assert.rejects(offerAction("offerPublish", body, false, u.id));
  await assert.rejects(
    offerAction("offerPublish", { ...body, agreed: false }, true),
  );
  await offerAction("offerPublish", body, true);
  await assert.rejects(offerAction("offerPublish", body, true));
  const [o] = await offers(false);
  assert.equal(o.request_id, undefined);
  await assert.rejects(offerAction("offerUse", o, false));
  await offerAction("offerUse", o, false, u.id);
  await assert.rejects(offerAction("offerUse", o, false, u.id));
  assert.equal((await offers(true))[0].uses, 1);
  await offerAction("offerStop", o, true);
  assert.equal((await offers(false)).length, 0);
});
