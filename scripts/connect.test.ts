import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { connectAction, contactWithReferral } from "../lib/connect";
import { one, q } from "../lib/db";
import { today } from "../lib/shared";
delete process.env.DATABASE_URL;
test("Connect: indicação, aprovação, mensalidades, limites e privacidade", async () => {
  const run = (action: string, b = {}, user?: string, admin = false) =>
    connectAction("connect" + action, b, user, admin, async () => {});
  const admin = (action: string, b = {}) => run(action, b, undefined, true);
  const email = "teste@example.org";
  const { id: user } = await one(
    sql`insert into athletes(name,email) values('Indicação',${email}) returning id`,
  );
  const member = { email, rate: 1250, months: 1, active: true };
  await assert.rejects(run("Member", member, user));
  await assert.rejects(run("Panel"));
  await assert.rejects(admin("Member", { ...member, rate: 10001 }));
  await admin("Member", member);
  const { athlete: other } = await admin("Member", {
    ...member,
    email: (
      await one(
        sql`insert into athletes(name,email) values('Outro','outro@example.org') returning email`,
      )
    ).email,
  });
  const panel = () => run("Panel", {}, user);
  const { code } = (await panel()).members[0];
  const info = { company: "Loja", city: "Araruama" };
  const { id } = await run("Suggest", info, user);
  await assert.rejects(run("Suggest", { ...info, company: "LOJA" }, user));
  const ticket = (store: string, mail: string) =>
    one(
      contactWithReferral(
        sql`insert into contact_requests(email,subject,message) values(${mail},'Proposta','Contato') returning id`,
        code,
        { store, city: info.city },
        mail,
      ),
    );
  await ticket("Própria", email);
  await ticket("Outra", "outra@example.org");
  const t = await ticket("Loja", "loja@example.org");
  assert.equal((await panel()).referrals.length, 1);
  assert.equal((await admin("Admin")).referrals.length, 2);
  const { id: sponsor } = await one(
    sql`insert into sponsors(name,category,logo,fee) values('Loja','Teste','',10000) returning id`,
  );
  await assert.rejects(admin("Approve", { id, sponsor }));
  await q(
    sql`update contact_requests set sponsor_id=${sponsor} where id=${t.id}`,
  );
  await admin("Approve", { id, sponsor });
  const otherLead = await run("Suggest", info, other);
  await assert.rejects(admin("Approve", { id: otherLead.id, sponsor }));
  await admin("Reject", otherLead);
  await admin("Member", {
    ...member,
    id: user,
    rate: 2000,
    months: 4,
    active: false,
  });
  await assert.rejects(run("Suggest", { ...info, company: "Nova" }, user));
  const receipt = { id, period: today().slice(0, 7), amount: 10004 };
  await assert.rejects(admin("Receipt", receipt));
  await q(
    sql`update contact_requests set paid_from=${today()} where id=${t.id}`,
  );
  await assert.rejects(admin("Receipt", { ...receipt, period: "2999-12" }));
  await assert.rejects(run("Receipt", receipt, user));
  const results = await Promise.allSettled([
    admin("Receipt", receipt),
    admin("Receipt", receipt),
  ]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  const {
    receipts: [bill],
    referrals: [lead],
  } = await panel();
  assert.equal(bill.commission, 1251);
  assert.equal(lead.months, 1);
  assert.equal(lead.ticket, null);
  assert.equal((await run("Panel", {}, other)).receipts.length, 0);
  await assert.rejects(run("Settle", bill, user));
  await admin("Settle", bill);
  await assert.rejects(admin("Settle", bill));
  assert.ok((await panel()).receipts[0].settled_at);
  await q(
    sql`update connect_referrals set created_at='2020-01-01' where id=${id}`,
  );
  await q(
    sql`update contact_requests set paid_from='2020-01-01' where id=${t.id}`,
  );
  await assert.rejects(admin("Receipt", { ...receipt, period: "2021-01" }));
});
