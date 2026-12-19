import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { q, one } from "../lib/db";
import { authenticate } from "../lib/auth";
import { version } from "../lib/legal";
import { firstStep, readMetrics } from "../lib/metric-store";

test("Primeira escolha por cadastro, confirmação real e aprovação posterior", async () => {
  delete process.env.DATABASE_URL;
  const email = "first@example.org";
  await authenticate(
    "register",
    {
      email,
      email_confirm: email,
      password: "localTest",
      full_name: "Teste Conta",
      termsVersion: version,
    },
    "session",
    async () => {},
  );
  const { athlete: a } = await one(sql`select athlete from first_steps`);
  await firstStep(a, "shown");
  await firstStep(a, "race");
  await firstStep(a, "shown");
  await firstStep(a, "challenge");
  await assert.rejects(firstStep(a, "invalid"));
  const { id: event } = await one(
    sql`insert into radar_events(title,city,sport,place,starts,kind) values('Prova','Araruama','Corrida','Orla','2098-01-01','Prova') returning id`,
  );
  const stats = async () => (await readMetrics(7)).activation;
  assert.equal((await stats()).paths[0].completed, 0);
  await q(
    sql`insert into saved_events(athlete,event_id,baseline) values(${a},${event},'{}')`,
  );
  await q(sql`delete from saved_events where athlete=${a}`);
  assert.equal((await stats()).paths[0].completed, 1);
  async function add(choice: string) {
    const { id } = await one(
      sql`insert into athletes(name) values('Teste') returning id`,
    );
    await q(sql`insert into first_steps(athlete) values(${id})`);
    await firstStep(id, choice);
    return id;
  }
  const b = await add("challenge"),
    c = await add("challenge"),
    d = await add("community"),
    e = await add("challenge");
  await add("skip");
  await add("shown");
  await q(
    sql`update first_steps set chosen_at=now()-interval '8 days' where athlete=${e}`,
  );
  await q(
    sql`insert into personal_challenges(athlete,slug,joined) values(${b},'run',current_date),(${b},'walk',current_date),(${e},'run',current_date)`,
  );
  const { id: s } = await one(
    sql`insert into sponsors(name,category,logo) values('Parceiro','Teste','logo') returning id`,
  );
  const { id: coupon } = await one(
    sql`insert into coupons(sponsor,benefit) values(${s},'Teste') returning id`,
  );
  const { id: challenge } = await one(
    sql`insert into challenges(month,title) values('2098-02-01','Desafio') returning id`,
  );
  await q(
    sql`insert into coupon_claims(athlete,coupon,challenge,issued) values(${c},${coupon},${challenge},now())`,
  );
  await q(sql`insert into ambassadors(athlete,active) values(${a},true)`);
  const { id: team } = await one(
    sql`insert into teams(owner_id,name,city,story) values(${a},'Orla','Araruama','Teste') returning id`,
  );
  await q(sql`insert into team_members(team,athlete) values(${team},${d})`);
  const result = await stats();
  assert.equal(result.shown, 7);
  assert.equal(result.skipped, 1);
  assert.equal(result.undecided, 1);
  assert.equal(result.paths[1].completed, 2);
  assert.equal(result.paths[1].expired, 1);
  assert.equal(result.paths[2].requested, 1);
  assert.equal(result.paths[2].completed, 0);
  await q(sql`update team_members set approved=true where athlete=${d}`);
  assert.equal((await stats()).paths[2].completed, 1);
});
