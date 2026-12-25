import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import { authenticate, signedIn } from "../lib/auth";
import { deleteAccount, deleteOptions, type Media } from "../lib/account-delete";
import { addressKey, perAddress, totp, validTotp } from "../lib/guard";
import { version } from "../lib/legal";

const quota = async () => {};
async function person(n: string) {
  const email = n + "@example.test";
  await authenticate(
    "register",
    { full_name: "Teste " + n, email, email_confirm: email, password: "senha-" + n, termsVersion: version },
    "sessao-" + n,
    quota,
  );
  return (await signedIn("sessao-" + n)).id as string;
}
const count = async (s: ReturnType<typeof sql>) => Number((await one(s)).n);

test("excluir a conta apaga a pessoa e preserva as comunidades dos outros", async () => {
  assert.ok(!process.env.DATABASE_URL);
  const [ana, bia, caio] = [await person("ana"), await person("bia"), await person("caio")];
  const team = async (name: string) =>
    (await one(sql`insert into teams(owner_id,name,city,story,photo) values(${ana},${name},'Araruama','x','movva/amb/'||${name}::text) returning id`)).id;
  const managed = await team("Gerida"), oldest = await team("Antiga"), alone = await team("Sozinha"), clash = await team("Repetida");
  await q(sql`insert into teams(owner_id,name,city,story) values(${bia},'Repetida','Araruama','x')`);
  await q(sql`insert into team_members(team,athlete,approved,requested,manager) values
    (${managed},${bia},true,now()-interval '9 days',false),(${managed},${caio},true,now(),true),
    (${oldest},${bia},true,now()-interval '9 days',false),(${oldest},${caio},true,now(),false),
    (${alone},${bia},false,now(),false),(${clash},${bia},true,now()-interval '9 days',false),(${clash},${caio},true,now(),false)`);
  const event = (await one(sql`insert into radar_events(title,city,sport,kind,starts,place) values('P','A','Corrida','Prova',now(),'x') returning id`)).id;
  await q(sql`insert into event_reviews(event_id,athlete,stars,comment) values(${event},${ana},5,'Muito boa mesmo')`);
  const challenge = (await one(sql`insert into challenges(month,title) values('2027-01-01','D') returning id`)).id;
  await q(sql`insert into submissions(athlete,challenge,image,hash) values(${ana},${challenge},'movva/ana/1','h')`);
  const sponsor = (await one(sql`insert into sponsors(name,category,logo) values('S','S','') returning id`)).id;
  const coupon = (await one(sql`insert into coupons(sponsor,benefit) values(${sponsor},'b') returning id`)).id;
  await q(sql`insert into coupon_claims(coupon,athlete,challenge) values(${coupon},${ana},${challenge})`);
  await q(sql`insert into connect_members(athlete,rate,months) values(${ana},100,1)`);
  await q(sql`insert into connect_referrals(athlete,company,city,rate,months) values(${ana},'E','A',100,1)`);
  await q(sql`insert into athlete_profiles(athlete,photo) values(${ana},'movva/athletes/ana')`);
  await q(sql`update athletes set invited_by=${ana} where id=${bia}`);
  const battle = (await one(sql`insert into battles(creator,title,days) values(${ana},'B',7) returning id`)).id;
  await q(sql`insert into battle_members(battle,athlete,side) values(${battle},${ana},1),(${battle},${bia},2)`);

  let media: Media[] = [];
  const drop = async (m: Media[]) => void (media = m);
  assert.equal((await deleteOptions(ana)).teams, 4);
  await assert.rejects(deleteAccount(ana, { password: "errada" }, drop), /Senha incorreta/);
  await assert.rejects(deleteAccount(ana, { confirm: "EXCLUIR" }, drop), /Digite sua senha/);
  assert.ok(await signedIn("sessao-ana"));
  await deleteAccount(ana, { password: "senha-ana" }, drop);

  assert.equal(await signedIn("sessao-ana"), undefined);
  assert.equal(await count(sql`select count(*) n from athletes where id=${ana}`), 0);
  for (const table of ["submissions", "coupon_claims", "event_reviews", "connect_members", "connect_referrals", "battle_members", "team_members"])
    assert.equal(await count(sql`select count(*) n from ${sql.identifier(table)} where athlete=${ana}`), 0, table);
  const owner = async (id: string) => (await one(sql`select owner_id from teams where id=${id}`))?.owner_id;
  assert.equal(await owner(managed), caio);
  assert.equal(await owner(oldest), bia);
  assert.equal(await owner(clash), caio);
  assert.equal(await owner(alone), undefined);
  assert.equal(await count(sql`select count(*) n from team_members where team=${managed} and athlete=${caio}`), 0);
  assert.equal((await one(sql`select creator from battles where id=${battle}`)).creator, bia);
  assert.ok(await signedIn("sessao-bia"));
  assert.deepEqual(media.map((m) => m.id).sort(), ["movva/amb/Sozinha", "movva/ana/1", "movva/athletes/ana"]);
});

test("conta sem senha confirma por palavra e comissão registrada pede a equipe", async () => {
  const drop = async () => {};
  const dani = await person("dani");
  await q(sql`update athletes set password_hash=null where id=${dani}`);
  await assert.rejects(deleteAccount(dani, { confirm: "sim" }, drop), /EXCLUIR/);
  await q(sql`insert into connect_members(athlete,rate,months) values(${dani},100,1)`);
  const ref = (await one(sql`insert into connect_referrals(athlete,company,city,rate,months) values(${dani},'E','A',100,1) returning id`)).id;
  await q(sql`insert into connect_receipts(referral,period,installment,amount,commission) values(${ref},'2027-01-01',1,100,10)`);
  await assert.rejects(deleteAccount(dani, { confirm: "excluir" }, drop), /comissões/);
  assert.ok(await signedIn("sessao-dani"));
  await q(sql`delete from connect_receipts where referral=${ref}`);
  await deleteAccount(dani, { confirm: "excluir" }, drop);
  assert.equal(await signedIn("sessao-dani"), undefined);
});

test("chave da conexão não revela o IP e o código do painel segue a RFC 6238", () => {
  const h = (ip?: string) => new Headers(ip ? { "x-real-ip": ip } : {});
  assert.equal(addressKey(h()), null);
  assert.equal(addressKey(h("1.2.3.4")), addressKey(h("1.2.3.4")));
  assert.notEqual(addressKey(h("1.2.3.4")), addressKey(h("1.2.3.5")));
  assert.ok(!addressKey(h("1.2.3.4"))!.includes("1.2.3"));
  // Uma única conexão não pode consumir o limite geral de cadastros (5000) nem o de entradas (6000).
  assert.ok(perAddress.register * 10 <= 5000 && perAddress.signIn * 10 <= 6000);
  // Vetor da RFC: "12345678901234567890" em base32, instante 59 s, 94287082.
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(totp(secret, 59000), "287082");
  assert.ok(validTotp(secret, "287082", 80000));
  assert.ok(!validTotp(secret, "287082", 200000));
  assert.ok(!validTotp(secret, undefined));
});
