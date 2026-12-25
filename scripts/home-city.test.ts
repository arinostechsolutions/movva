import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import { states } from "../lib/event-place";
import { cityReport, givenPlace, homePlace, saveHome } from "../lib/home-city";
import { phoneApp } from "../lib/phone-app";
import cities from "../public/cidades.json";

const list = cities as Record<string, string[]>;
test("lista os municípios de todos os estados", () => {
  assert.deepEqual(Object.keys(list).sort(), Object.keys(states).sort());
  assert.equal(Object.values(list).flat().length, 5571);
  assert.ok(Object.values(list).every((v) => new Set(v).size === v.length && v.every((c) => c.length <= 60)));
});
test("aceita só cidade do próprio estado", () => {
  assert.deepEqual(homePlace.parse({ uf: "RJ", homeCity: "Araruama" }), { uf: "RJ", homeCity: "Araruama" });
  for (const bad of [{ uf: "SP", homeCity: "Araruama" }, { uf: "XX", homeCity: "Araruama" }, { uf: "toString", homeCity: "a" }, { uf: "RJ" }]) assert.ok(!homePlace.safeParse(bad).success);
  // Versões anteriores do app não enviam a cidade.
  assert.equal(givenPlace({ email: "a@example.test" }), null);
  assert.throws(() => givenPlace({ uf: "RJ", homeCity: "Cidade Falsa" }));
});
test("salva a cidade e soma por cidade no painel", async () => {
  const add = async (place?: [string, string]) => {
    const { id } = await one(sql`insert into athletes(name,email) values('Bia',${randomUUID() + "@example.test"}) returning id`);
    if (place) await saveHome(id, { uf: place[0], homeCity: place[1] });
    return id as string;
  };
  await add(["RJ", "Araruama"]);
  await add(["RJ", "Araruama"]);
  const moved = await add(["PE", "Recife"]);
  await add();
  await saveHome(moved, { uf: "SP", homeCity: "Santos" });
  await q(sql`insert into radar_events(title,city,sport,kind,starts,place) values('Corrida A','Araruama','Corrida','Prova','2099-01-01','Orla'),('Corrida B','Santos (SP)','Corrida','Prova','2099-01-01','Orla')`);
  const r = await cityReport();
  assert.deepEqual([r.accounts, r.informed], [4, 3]);
  assert.deepEqual(r.rows.map((x: any) => [x.uf, x.city, x.athletes, x.recent, x.races]), [["RJ", "Araruama", 2, 2, 1], ["SP", "Santos", 1, 1, 1]]);
  await assert.rejects(saveHome(randomUUID(), { uf: "RJ", homeCity: "Araruama" }));
});
test("abre o app novo só na entrada do site pelo celular", () => {
  const android = "Mozilla/5.0 (Linux; Android 14) Chrome/142 Mobile Safari/537.36", iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1) AppleWebKit/605.1.15 Mobile/15E148";
  const go = (userAgent: string, search = "", x: { pathname?: string; standalone?: boolean; framed?: boolean } = {}) => {
    let to = "";
    const self = {};
    new Function("navigator", "location", "self", "top", phoneApp)({ userAgent, standalone: x.standalone }, { pathname: x.pathname ?? "/", search, replace: (v: string) => (to = v) }, self, x.framed ? {} : self);
    return to;
  };
  assert.equal(go(android), "/m");
  assert.equal(go(android, "?utm_source=tiktok"), "/m?utm_source=tiktok");
  assert.equal(go(android, "?amigo=x"), "/m?amigo=x");
  assert.equal(go(android, "?convite=x"), "/m?convite=x");
  assert.equal(go(iphone + " Version/26 Safari/604.1"), "/m");
  assert.equal(go(iphone, "", { standalone: true }), "/m");
  // Janela interna do app do iPhone, links com destino, outras páginas, computador e buscadores ficam no site.
  for (const stay of [go(iphone), go(android, "?prova=1"), go(android, "?web=1"), go(android, "", { pathname: "/contato" }), go(android, "", { framed: true }), go("Mozilla/5.0 (Windows NT 10.0) Chrome/142"), go(android + " (compatible; Googlebot/2.1)")]) assert.equal(stay, "");
});
