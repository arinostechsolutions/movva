import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import { teams } from "../lib/teams";
import { appleRevocation, keepAppleAccess } from "../lib/apple-access";
import { decent, removeReported } from "../lib/safety";

const person = async (name: string) => (await one(sql`insert into athletes(name,email) values(${name},${randomUUID() + "@example.test"}) returning id`)).id as string;
async function group() {
  const [owner, ana, bia, caio, davi] = await Promise.all(["Dona", "Ana", "Bia", "Caio", "Davi"].map(person));
  const id = (await one(sql`insert into teams(owner_id,name,city,story) values(${owner},${"Grupo " + randomUUID().slice(0, 8)},'Araruama','Corremos juntos') returning id`)).id as string;
  await q(sql`insert into team_members(team,athlete,approved) select ${id},x,true from unnest(array[${ana},${bia},${caio},${davi}]::uuid[]) x`);
  await teams("teamHubNotice", { id, message: "Treino amanhã às 7h" }, owner);
  const post = (await one(sql`select id from community_posts where team=${id}`)).id as string;
  const sees = async (me: string) => (await teams("teamHub", { id }, me)).posts.length;
  return { owner, ana, bia, caio, davi, id, post, sees };
}
test("denunciar esconde para quem denunciou, avisa a equipe e, com três, some para todos", async () => {
  const g = await group();
  await teams("teamHubReport", { id: g.id, post: g.post, type: "Ofensa ou assédio" }, g.ana);
  await teams("teamHubReport", { id: g.id, post: g.post, type: "qualquer" }, g.ana);
  assert.deepEqual([await g.sees(g.ana), await g.sees(g.bia), await g.sees(g.owner)], [0, 1, 1]);
  const asked = await q(sql`select subject,message from contact_requests where report_post=${g.post}`);
  assert.equal(asked.length, 1);
  assert.match(asked[0].message, /Ofensa ou assédio[\s\S]*Dona[\s\S]*Treino amanhã/);
  await teams("teamHubReport", { id: g.id, post: g.post, type: "Outro motivo" }, g.bia);
  assert.equal(await g.sees(g.davi), 1);
  await teams("teamHubReport", { id: g.id, post: g.post, type: "Outro motivo" }, g.caio);
  assert.deepEqual([await g.sees(g.davi), await g.sees(g.owner)], [0, 1]);
  await assert.rejects(teams("teamHubReport", { id: g.id, post: g.post, type: "Outro motivo" }, g.owner));
  await assert.rejects(teams("teamHubReport", { id: g.id, post: g.post, type: "Outro motivo" }, await person("Fora")));
  await removeReported(g.post);
  assert.equal(await g.sees(g.owner), 0);
  assert.equal((await q(sql`select from contact_requests where report_post=${g.post} and resolved_at is null`)).length, 0);
});
test("bloqueio vale para os dois lados e pode ser desfeito", async () => {
  const g = await group();
  await q(sql`insert into community_posts(team,athlete,message) values(${g.id},${g.ana},'Correu 20 min')`);
  assert.deepEqual([await g.sees(g.ana), await g.sees(g.owner)], [2, 2]);
  await teams("teamHubBlock", { id: g.id, post: g.post }, g.ana);
  assert.deepEqual([await g.sees(g.ana), await g.sees(g.owner), await g.sees(g.bia)], [1, 1, 2]);
  const { blocked } = await teams("teamHub", { id: g.id }, g.ana);
  assert.deepEqual(blocked.map((b: any) => b.name), ["Dona"]);
  await teams("teamHubUnblock", { id: g.id, athlete: g.owner }, g.ana);
  assert.equal(await g.sees(g.ana), 2);
});
test("qualquer conta pode denunciar uma comunidade, sem repetir", async () => {
  const g = await group(), out = await person("Eva");
  for (let i = 0; i < 2; i++) assert.deepEqual(await teams("teamReport", { id: g.id, type: "Golpe ou propaganda" }, out), { ok: true });
  assert.equal((await q(sql`select from contact_requests where message like ${"%" + g.id}`)).length, 1);
  await assert.rejects(teams("teamReport", { id: g.id, type: "x" }));
});
test("filtro barra ofensas e deixa passar nomes comuns", async () => {
  for (const bad of ["Seu OTÁRIO", "que merda de treino", "filho da puta", "cuzão"]) assert.throws(() => decent(bad), bad);
  decent("Corrida em Piranhas, Alagoas", "Reputação e disputa na orla", "Assessoria do Paulo", "Computador e escudo", null, undefined);
  const g = await group();
  await assert.rejects(teams("teamHubNotice", { id: g.id, message: "Vocês são uns merdas" }, g.owner));
});
test("cancela o acesso da Apple ao excluir a conta, sem guardar a autorização aberta", async () => {
  const me = await person("Lia"), calls: { url: string; body: URLSearchParams }[] = [];
  await q(sql`insert into mobile_identities(provider,subject,athlete) values('apple',${randomUUID()},${me})`);
  const send = (async (url: string, init: any) => (calls.push({ url, body: init.body }), Response.json({ refresh_token: "autorizacao-secreta" }))) as unknown as typeof fetch;
  // Sem a chave configurada, nada acontece.
  await keepAppleAccess(me, "codigo-de-teste-1", send);
  assert.equal(calls.length, 0);
  process.env.APPLE_SIGNIN_KEY = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ type: "pkcs8", format: "pem" }).toString().replaceAll("\n", "\\n");
  process.env.APPLE_SIGNIN_KEY_ID = "TESTE12345";
  try {
    await keepAppleAccess(me, "codigo-de-teste-1", send);
    assert.ok(!(await one(sql`select access from mobile_identities where athlete=${me}`)).access.includes("autorizacao"));
    await (await appleRevocation(me, send))!();
    assert.match(calls[1].url, /\/auth\/revoke$/);
    assert.equal(calls[1].body.get("token"), "autorizacao-secreta");
    assert.equal(calls[1].body.get("client_secret")!.split(".").length, 3);
  } finally {
    delete process.env.APPLE_SIGNIN_KEY;
    delete process.env.APPLE_SIGNIN_KEY_ID;
  }
});
