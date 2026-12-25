import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { authenticate } from "../lib/auth";
import { one, q } from "../lib/db";
import { claimFriend, inviteReport, readInvite } from "../lib/friends";
import { version } from "../lib/legal";

const person = async (name: string, days = 90) =>
  (await one(sql`insert into athletes(name,email,friend_code,created_at,uf,home_city) values(${name},${randomUUID() + "@example.test"},gen_random_uuid(),now()-make_interval(days=>${days}::int),'RJ','Araruama') returning id,username,friend_code as code`)) as { id: string; username: string; code: string };
const lead = async (id: string, published = true) =>
  (await one(sql`insert into ambassadors(athlete,active,published) values(${id},true,${published}) returning code`)).code as string;
const signUp = async (x: Record<string, unknown>, referral?: string) => {
  const email = randomUUID() + "@example.test";
  await authenticate("register", { full_name: "Nova Pessoa", email, email_confirm: email, password: randomUUID(), termsVersion: version, ...x }, randomUUID(), async () => {}, undefined, referral);
  return one(sql`select id,invited_by,referred_by from athletes where email=${email}`);
};
test("reconhece o dono do convite e só mostra o apelido", async () => {
  const [ana, leo, off] = [await person("Ana"), await person("Leo"), await person("Rui")];
  const [code, draft] = [await lead(leo.id), await lead(off.id, false)];
  assert.deepEqual(await readInvite("friend", ana.code), { kind: "friend", code: ana.code, name: "Ana" });
  assert.equal((await readInvite("ambassador", code))?.name, "Leo");
  for (const none of [await readInvite("friend", code), await readInvite("ambassador", draft), await readInvite("friend", "x"), await readInvite("friend", undefined), await readInvite("friend", ana.code, ana.id)]) assert.equal(none, null);
});
test("conta o cadastro para amigo e embaixador por qualquer link", async () => {
  const [ana, leo] = [await person("Ana"), await person("Leo")], code = await lead(leo.id);
  const friend = await signUp({ friend: ana.code });
  assert.deepEqual([friend.invited_by, friend.referred_by], [ana.id, null]);
  const viaLead = await signUp({}, code);
  assert.deepEqual([viaLead.invited_by, viaLead.referred_by], [null, code]);
  // O embaixador compartilhou pelo "Convide e ganhe" do app.
  const both = await signUp({ friend: leo.code });
  assert.deepEqual([both.invited_by, both.referred_by], [leo.id, code]);
  const alone = await signUp({});
  assert.deepEqual([alone.invited_by, alone.referred_by], [null, null]);
  // Quem se cadastrou no iPhone informa o @ do embaixador.
  await claimFriend(alone.id, "@" + leo.username);
  assert.deepEqual(await one(sql`select invited_by,referred_by from athletes where id=${alone.id}`), { invited_by: leo.id, referred_by: code });

  const r = await inviteReport(), row = (u: string) => r.rows.find((x: any) => x.username === u);
  // Vindo pelos dois caminhos, conta uma vez só.
  assert.deepEqual([row(leo.username).total, row(leo.username).recent, row(leo.username).ambassador, row(leo.username).city], [3, 3, true, "Araruama"]);
  assert.deepEqual([row(ana.username).total, row(ana.username).ambassador], [1, false]);
  assert.equal(r.invited, 4);
  await q(sql`delete from athletes where id=${friend.id}`);
});
