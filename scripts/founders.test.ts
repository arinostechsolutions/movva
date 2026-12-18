import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readFileSync } from "node:fs";
import { founderAction } from "../lib/founders";
import { current, one, summary } from "../lib/db";
import { participate } from "../lib/slots";
import { today } from "../lib/shared";
import { digest } from "../lib/auth";
import { sponsorSubject } from "../lib/pricing";

test("parceria • conversão única, convite, virada de ano, vencimento e plano pago", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  const schema = readFileSync("schema.sql", "utf8");
  await pg.exec(schema);
  await pg.exec(schema);
  const db = drizzle(pg);
  (globalThis as any).movvaDb = Promise.resolve(
    async (s: import("drizzle-orm").SQL) => (await db.execute(s)).rows,
  );
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2026-12-16T16:00:00Z"),
  });
  const exec = (act: string, b: Record<string, unknown>) =>
    founderAction(act, b, async () => {});
  const email = "loja@example.invalid";
  const lead = await one(
    sql`insert into contact_requests(email,subject,message,details) values(${email},${sponsorSubject},'Pedido de exemplo','{}') returning id`,
  );
  const input = {
    id: lead.id,
    name: "Parceiro local",
    category: "Café",
    benefit: "15% de desconto",
  };
  await one(
    sql`update contact_requests set resolved_at=now() where id=${lead.id} returning id`,
  );
  const { id } = await exec("founderConvert", input);
  const archived = await one(
    sql`select sponsor_id, resolved_at is not null as resolved from contact_requests where id=${lead.id}`,
  );
  assert.deepEqual(archived, { sponsor_id: id, resolved: true });
  assert.equal(
    (await one(sql`select active from coupons where sponsor=${id}`)).active,
    true,
  );
  await assert.rejects(exec("founderConvert", input), /convertido/);
  process.env.RESEND_FROM_EMAIL = "contato@example.invalid";
  process.env.RESEND_API_KEY = "mock";
  let sent = "";
  t.mock.method(globalThis, "fetch", async (_: string, init: RequestInit) => {
    sent = JSON.parse(String(init.body)).text;
    return new Response("{}", { status: 200 });
  });
  await exec("founderInvite", { id, email });
  const key = sent.split("\n\n")[2];
  const access = () =>
    one(sql`select key_hash from partner_access where sponsor=${id}`);
  assert.ok(key.length > 20);
  assert.equal((await access()).key_hash, digest(key));
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("", { status: 502 }),
  );
  await assert.rejects(exec("founderInvite", { id, email }), /Resend/);
  assert.equal((await access()).key_hash, digest(key));
  const params = {
    id,
    trial: true,
    title: "Cuide de Você",
    proposal: "Caminhe na orla.",
    start: today(),
    couponEnabled: true,
    benefit: input.benefit,
    prizeEnabled: true,
    prize: "Um vale",
    prizes: ["Um vale", "Uma camisa"],
    winnerCount: 2,
    deadline: "2027-01-12T20:00",
  };
  await assert.rejects(exec("founderPublish", params), /configuração/);
  const slot = await exec("founderPublish", { ...params, verified: true });
  await assert.rejects(
    exec("founderPublish", { ...params, verified: true }),
    /Já existe/,
  );
  const a = await one(
    sql`insert into athletes(name) values('Pessoa') returning id`,
  );
  const act = async (action: string) =>
    participate(action, slot.id, a.id, (await current(today())).id);
  const view = async () =>
    summary(
      today(),
      await current(today()),
      a,
      false,
      today().slice(0, 7) + "-01",
    );
  assert.equal((await view()).partners.find((p) => p.id === id)?.founder, true);
  const first = await act("participate");
  assert.equal((await view()).slots[0].finish, "2027-01-14");
  const extend = (until:string, agreed=true)=>exec("founderExtend",{id,until,agreed});
  await assert.rejects(extend("2027-01-14"),/prazo/);
  await pg.exec("begin");
  try {
    t.mock.timers.setTime(Date.parse("2027-01-12T16:00:00Z"));
    await assert.rejects(extend("2027-01-14",false),/aceite/);
    assert.equal((await extend("2027-01-14")).finish,"2027-02-13");
    await assert.rejects(extend("2027-01-14"),/prazo/);
    t.mock.timers.setTime(Date.parse("2027-02-13T16:00:00Z"));
    assert.equal((await extend("2027-02-13")).finish,"2027-03-15");
    t.mock.timers.setTime(Date.parse("2027-03-15T16:00:00Z"));
    await assert.rejects(extend("2027-03-15"),/prazo/);
  } finally { await pg.exec("rollback"); }
  t.mock.timers.setTime(Date.parse("2027-01-02T16:00:00Z"));
  assert.equal((await act("participate")).code, first.code);
  assert.equal((await view()).pastDraws.length, 0);
  await assert.rejects(exec("founderPaid", { id, cents: 15000 }), /aceite/);
  await exec("founderPaid", { id, cents: 15000, agreed: true });
  assert.equal((await view()).partners.find((p) => p.id === id)?.founder, true);
  assert.equal(
    (
      await one(
        sql`select paid_from::text from contact_requests where sponsor_id=${id}`,
      )
    ).paid_from,
    "2027-01-15",
  );
  t.mock.timers.setTime(Date.parse("2027-01-14T16:00:00Z"));
  assert.equal((await view()).slots.length, 1);
  await act("use");
  await assert.rejects(act("use"), /usado/);
  t.mock.timers.setTime(Date.parse("2027-01-15T16:00:00Z"));
  await assert.rejects(act("participate"), /disponível/);
  assert.equal((await view()).slots.length, 0);
  assert.equal((await view()).pastDraws.length, 1);
  await exec("founderPublish", {
    ...params,
    trial: false,
    prizeEnabled: false,
    start: today(),
    end: "2027-02-13",
  });
  assert.equal((await view()).slots.length, 1);
});
import { challengeNames } from "../lib/challenge-names";
import { decideCampaign, submitCampaign, editCampaign } from "../lib/slots";
test("sugestões mantêm a grafia da marca e o limite do título", () => {
  assert.equal(
    challengeNames("Farmácia de Manipulação Natpharma")[0],
    "Desafio da Natpharma",
  );
  assert.equal(
    challengeNames("Colorê moda infantil")[1],
    "Colorê em Movimento",
  );
  assert.ok(challengeNames("X".repeat(100)).every((n) => n.length <= 90));
});
test("parceiro cria, edita e só inicia o benefício após aprovação da versão atual", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec(readFileSync("schema.sql", "utf8"));
  const db = drizzle(pg);
  (globalThis as any).movvaDb = Promise.resolve(
    async (s: import("drizzle-orm").SQL) => (await db.execute(s)).rows,
  );
  const p = await one(
    sql`with s as(insert into sponsors(name,category,logo) values('Marca','Loja','') returning id) insert into coupons(sponsor,benefit) select id,'Cupom' from s returning sponsor as id,id as coupon,active,true as founder`,
  );
  const form = {
    title: "Meu desafio",
    proposal: "Caminhe na orla",
    benefit: "15% de desconto",
    month: "2026-12",
  };
  const send = (title: string) =>
    submitCampaign(p, { ...form, title }, "2026-12-31");
  const view = async (day: string, admin = false) =>
    (
      await summary(
        day,
        await current(day),
        null,
        admin,
        day.slice(0, 7) + "-01",
      )
    ).slots;
  await assert.rejects(send(" "));
  await send(form.title);
  const [first] = await view("2026-12-31", true);
  assert.equal(first.title, form.title);
  assert.equal(first.finish, null);
  assert.equal((await view("2026-12-31")).length, 0);
  await send("Segundo nome");
  const [next] = await view("2026-12-31", true);
  assert.equal(next.id, first.id);
  const approve = (revision: string) =>
    decideCampaign(
      { id: first.id, status: "approved", title: next.title, revision },
      "2027-01-02",
    );
  await assert.rejects(approve(first.revision), /mudou/);
  await approve(next.revision);
  const [active] = await view("2027-01-02");
  assert.equal(active.title, "Segundo nome");
  assert.equal(active.finish, "2027-01-31");
  assert.equal((await view("2027-02-01")).length, 0);
  await assert.rejects(send("Tentativa de troca"));
  const day = "2027-01-12";
  const state = async () => (await view(day, true))[0];
  const owner = await state();
  const base = {
    id: owner.id,
    revision: owner.revision,
    proposal: "Novo convite para caminhar",
    amount: "20",
  };
  const extra = {
    ...base,
    prizeEnabled: true,
    prize: "Camisa",
    deadline: "2027-01-30T12:00",
  };
  await assert.rejects(editCampaign(p, { ...base, amount: 10 }, day));
  await assert.rejects(editCampaign(p, base, "2027-02-01"));
  await assert.rejects(editCampaign({ ...p, coupon: p.id }, base, day));
  const month = await current(day);
  const athlete = await one(
    sql`insert into athletes(name) values('Julia') returning id`,
  );
  const voucher = await one(sql`insert into coupon_claims(athlete,challenge,coupon,issued,used,code,ticket,participant)
    values(${athlete.id},${month.id},${p.coupon},now(),now(),'USADO',42,'Julia') returning ticket`);
  await one(sql`with a as (insert into athletes(name) values('João') returning id)
    insert into coupon_claims(athlete,challenge,coupon,issued,code)
    select a.id,${month.id},${p.coupon},now(),'LEGADO' from a returning id`);
  await editCampaign(p, extra, day);
  await assert.rejects(editCampaign(p, base, day));
  const live = await state();
  assert.equal(live.status, "approved");
  assert.equal(live.benefit, "20% de desconto");
  assert.equal(live.proposal, base.proposal);
  assert.equal(live.redeemed, 1);
  assert.equal(live.issued, 2);
  const { drawAction } = await import("../lib/draw");
  const roster = await drawAction("merchantRoster", owner.id, p.coupon);
  assert.equal(roster.people.length, 2);
  assert.ok(roster.people.every((x: any) => x.eligible));
  assert.equal(
    roster.people.find((x: any) => x.name === "Julia").ticket,
    voucher.ticket,
  );
  const expand = {
    ...extra,
    revision: live.revision,
    winnerCount: 2,
    prizes: ["Camisa", "Garrafa"],
  };
  await assert.rejects(
    editCampaign(p, { ...expand, deadline: "2027-01-31T12:00" }, day),
  );
  await assert.rejects(
    editCampaign(
      p,
      { ...expand, prize: "Outro", prizes: ["Outro", "Garrafa"] },
      day,
    ),
  );
  const results = await Promise.allSettled([
    editCampaign(p, expand, day),
    editCampaign(p, expand, day),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const expanded = await state();
  assert.equal(expanded.giveaway.winnerCount, 2);
  await assert.rejects(
    editCampaign(p, { ...extra, revision: expanded.revision }, day),
  );
  await editCampaign(p, { ...base, revision: expanded.revision }, day);
  assert.deepEqual((await state()).giveaway, expanded.giveaway);
  await submitCampaign(
    { ...p, founder: false, fee: 10000 },
    { ...form, month: "2027-02" },
    "2027-02-01",
  );
  assert.equal((await view("2027-02-01", true)).length, 2);
});
