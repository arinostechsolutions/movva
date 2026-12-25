import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import { allDay, findRace, findStatus, judge, pastRaces, perDay, type Answer, type Found } from "../lib/race-find";
import { mentionsDate, mentionsTime, nameScore, sameRace, similar } from "../lib/race-match";
import { clockRJ } from "../lib/races";
import { dateAdd } from "../lib/shared";

const day = dateAdd(clockRJ().slice(0, 10), 60);
const br = day.split("-").reverse().join("/");
const person = async () =>
  (await one(sql`insert into athletes(name,email) values('Bia',${randomUUID() + "@example.test"}) returning id`)).id as string;
const race = (x: Partial<Found> = {}): Found => ({
  found: true, title: "Corrida do Farol Azul", date: day, time: "06:30", city: "Recife", uf: "PE",
  venue: "Praça do Marco", distances: ["5 km", "10 km", "42 km"], url: "https://farolazul.example/prova", ...x,
});
const page = (text = `Corrida do Farol Azul. Dia ${br}, largada 6h30 na Praça do Marco, Recife. Percursos de 5km e 10km.`) => ({ url: "https://farolazul.example/prova", text });
const answer = (x: Partial<Answer> = {}): Answer => ({ race: race(), links: ["https://farolazul.example/prova"], pages: [page()], usd: 0.02, ...x });
const ask = async (me: string, a: Answer | Error, name = "Corrida do Farol Azul", web = true) => {
  const r = (await findRace(me, { name, consent: true, web }, async (_, step) => {
    step(2);
    if (a instanceof Error) throw a;
    return a;
  })) as { status: string; id: string; work?: Promise<void> };
  await r.work;
  return r.id ? findStatus(me, r.id) : r;
};

test("compara nomes de provas", () => {
  assert.ok(nameScore("são sebastião", "39ª Corrida de São Sebastião 2027") >= 0.75);
  assert.ok(nameScore("meia maratona do rio", "Meia Maratona de Recife") < 0.75);
  assert.ok(sameRace("3ª Corrida do Farol Azul", "Corrida Farol Azul 2027"));
  assert.ok(!sameRace("Meia Maratona de Recife", "Meia Maratona de Olinda"));
  assert.ok(mentionsDate("Domingo, 7 de março de 2027", "2027-03-07"));
  assert.ok(mentionsDate("07/03/27", "2027-03-07"));
  assert.ok(!mentionsDate("7 de março de 2026", "2027-03-07"));
  assert.ok(mentionsTime("Largada às 6h", "06:00"));
});

test("sugere nomes parecidos antes de ir à internet", async () => {
  const fire = "Fire Run, Correndo com Heróis";
  for (const s of ["fire run araruama 2026", "frie run", "firerun araruama", "correndo com herois", "fire run araruma", "corendo com heroi"]) assert.ok(similar(s, fire, "Araruama") >= 0.65, s);
  for (const s of ["corrida do farol araruama", "volta da pampulha", "night run", "fluir run"]) assert.ok(similar(s, fire, "Araruama") < 0.65, s); assert.equal(similar("frie run", "Uma Onda de Inclusão", "Cabo Frio"), 0);
  const before = dateAdd(clockRJ().slice(0, 10), -30), me = await person();
  await q(sql`insert into radar_events(title,city,sport,kind,starts,place) values('Travessia Pedra Ruiva','Búzios (RJ)','Corrida','Prova',${before}::timestamp,'Orla')`);
  assert.equal((await pastRaces("travesia pedra ruiva")).items[0].title, "Travessia Pedra Ruiva");
  // Mesmo na busca de provas futuras, sem gastar IA.
  const r = (await findRace(me, { name: "pedra ruva", consent: true }, async () => { throw Error("não deve buscar"); })) as { status: string; items: { title: string }[] };
  assert.deepEqual([r.status, r.items[0].title], ["known", "Travessia Pedra Ruiva"]);
});

test("só confirma o que está na página aberta", () => {
  const query = { name: "Farol Azul", place: "" };
  const ok = judge(query, answer());
  assert.equal(ok.status, "ok");
  if (ok.status === "ok") {
    assert.equal(ok.race.city, "Recife (PE)");
    assert.equal(ok.race.starts, day + "T06:30");
    assert.match(ok.race.details, /5 km, 10 km\./);
  }
  const loose = judge(query, answer({ pages: [page(`Corrida do Farol Azul em ${br}`)] }));
  assert.ok(loose.status === "ok" && loose.race.starts.endsWith("T00:00") && loose.race.place === "Local a confirmar");
  assert.equal(judge(query, answer({ pages: [page("Corrida do Farol Azul, em breve")] })).status, "maybe");
  assert.equal(judge(query, answer({ pages: [] })).status, "maybe");
  assert.equal(judge(query, answer({ race: race({ url: "https://golpe.example/x" }) })).status, "none");
  assert.equal(judge(query, answer({ race: race({ url: "javascript:alert(1)" }) })).status, "none");
  assert.equal(judge(query, answer({ race: race({ date: "2020-01-01" }) })).status, "none");
  assert.equal(judge(query, answer({ race: race({ found: false }) })).status, "none");
  assert.equal(judge({ name: "Volta da Pampulha", place: "" }, answer()).status, "none");
});

test("cadastra uma vez e mostra a mesma prova a quem procurar depois", async () => {
  const [a, b] = [await person(), await person()];
  const first = await ask(a, answer());
  assert.equal(first.status, "found");
  const saved = "items" in first ? first.items![0] : null;
  assert.equal(saved.title, "Corrida do Farol Azul");
  assert.equal(saved.registration, "A confirmar");
  const again = await ask(b, answer({ race: race({ title: "2ª Corrida Farol Azul" }), pages: [page(`2ª Corrida Farol Azul ${br}`)] }));
  assert.equal(again.status, "known");
  assert.equal((await one(sql`select count(*)::int as n from radar_events where title like '%Farol Azul%'`)).n, 1);
  assert.equal((await ask(b, Error("não deve buscar"), "farol azul", false)).status, "known");
  const row = await one(sql`select id from race_searches where athlete=${a}`);
  await assert.rejects(findStatus(b, row.id), /não encontrada/);
});

test("acha e cadastra uma prova que já aconteceu", async () => {
  const me = await person(), before = dateAdd(clockRJ().slice(0, 10), -40), said = before.split("-").reverse().join("/");
  const old = answer({ race: race({ title: "Corrida da Pedra Verde", date: before }), pages: [page(`Corrida da Pedra Verde, ${said}, Recife`)] });
  const query = { name: "Pedra Verde", place: "" };
  assert.equal(judge(query, old).status, "none");
  assert.equal(judge({ ...query, past: true }, old).status, "ok");
  assert.equal(judge({ name: "Farol Azul", place: "", past: true }, answer()).status, "none");
  const r = (await findRace(me, { name: "Pedra Verde", consent: true, web: true, past: true }, async () => old)) as { id: string; work: Promise<void> };
  await r.work;
  assert.equal((await findStatus(me, r.id)).status, "found");
  const hits = (await pastRaces("pedra RECIFE")).items;
  assert.deepEqual([hits.length, hits[0].title, hits[0].starts.slice(0, 10)], [1, "Corrida da Pedra Verde", before]);
  assert.ok((await pastRaces(undefined)).items.every((e) => e.starts.slice(0, 10) < clockRJ().slice(0, 10)));
  assert.equal((await pastRaces("farol azul")).items.length, 0);
});

test("trata falha, página sem data e limites", async () => {
  const me = await person();
  assert.equal((await ask(me, Error("rede"))).status, "error");
  const maybe = await ask(me, answer({ race: race({ title: "Corrida Sem Data" }), pages: [] }), "Corrida Sem Data");
  assert.deepEqual([maybe.status, "url" in maybe && maybe.url], ["maybe", "https://farolazul.example/prova"]);
  await assert.rejects(findRace(me, { name: "Prova", consent: false }, async () => answer()));
  for (let i = 1; i < perDay; i++) assert.equal((await ask(me, answer({ race: null }))).status, "none");
  assert.equal((await ask(me, answer())).status, "limit");
  const other = await person();
  await q(sql`insert into race_searches(athlete,name) values(${other},'Em andamento')`);
  assert.equal((await ask(other, answer())).status, "limit");
  await q(sql`update race_searches set updated_at=now()-interval '5 minutes' where athlete=${other}`);
  assert.equal((await ask(other, answer({ race: null }))).status, "none");
  assert.ok(allDay > perDay);
});
