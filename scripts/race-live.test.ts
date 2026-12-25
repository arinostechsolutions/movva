import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import { readFacts } from "../lib/page-facts";
import { liveStatus, perDay, startLive, verify, type Live } from "../lib/race-live";
import { clockRJ } from "../lib/races";
import { dateAdd } from "../lib/shared";
import { activities, sportsGroups, sportsTickets, summary, symplaTickets } from "../lib/tickets";
import type { Research } from "../lib/web-research";

const today = clockRJ().slice(0, 10), day = dateAdd(today, 60), end = dateAdd(today, 40);
const br = (d: string) => d.split("-").reverse().join("/");
const url = "https://duna.example/prova";
const body = `Corrida da Duna Branca, dia ${br(day)}, largada às 6h30 na Praça do Marco.
Inscrições abertas até ${br(end)}. Lote 1: R$ 59,90 esgotado. Lote 2: R$ 89,90 até ${br(end)}. Kit premium R$ 139,00.
A prova tem corrida infantil gratuita para crianças de 4 a 12 anos. Percursos de 5km e 10km. Realização Duna Eventos.`;
const live = (x: Partial<Live> = {}): Live => ({
  found: true, url, time: "06:30", venue: "Praça do Marco", organizer: "Duna Eventos", distances: ["5 km", "10 km", "21 km"],
  registration: "Inscrições abertas até " + br(end), closes: end, notice: "", newDate: "",
  lots: [
    { name: "Lote 1", audience: "", price: "R$ 59,90", until: "", current: false },
    { name: "Lote 2", audience: "", price: "R$ 89,90", until: end, current: true },
    { name: "Kit premium", audience: "", price: "R$ 139,00", until: "", current: true },
    { name: "Kit premium", audience: "", price: "R$ 19,00", until: "", current: true },
  ],
  pickup: "", highlight: "A prova tem corrida infantil gratuita para crianças de 4 a 12 anos.", highlightType: "Família", ...x,
});
const found = (x: Partial<Live> = {}, text = body): Research => ({ input: live(x), links: [url], pages: [{ url, text }], usd: 0.02 });
const base = {
  title: "Corrida da Duna Branca", city: "Natal (RN)", starts: day + "T00:00", website: "", price: null, registration: "A confirmar" as const,
  organizer: "", place: "Local a confirmar", details: "Horário a confirmar. Link de inscrição não confirmado.", closes: null, info: { unknown: true, noHighlight: true },
};
const race = async () =>
  (await one(sql`insert into radar_events(title,city,sport,kind,starts,place,details,info) values(${base.title},${base.city},'Corrida','Prova',${base.starts}::timestamp,${base.place},${base.details},${JSON.stringify(base.info)}::jsonb) returning id`)).id as string;
const person = async () => (await one(sql`insert into athletes(name,email) values('Bia',${randomUUID() + "@example.test"}) returning id`)).id as string;
type Started = { status: string; work?: Promise<void> };

test("aceita só o que a página desta edição mostra", () => {
  const p = verify(base, found())!;
  assert.equal(p.price, 8990);
  assert.equal(p.registration, "Inscrições abertas");
  assert.equal(p.starts, day + "T06:30");
  assert.equal(p.website, url);
  assert.equal(p.place, "Praça do Marco");
  assert.equal(p.info.distance, "5 km, 10 km");
  assert.equal(p.info.deadline, end);
  assert.equal(p.info.highlightType, "Família");
  assert.equal(p.details, "Horário a confirmar.");
  assert.deepEqual((p.info.kits as { name: string; value: number }[]).map((k) => [k.name, k.value]), [["Lote 2", 89.9], ["Kit premium", 139]]);
  assert.equal(verify(base, found({}, body.replaceAll(br(day), "01/01/2020"))), null);
  assert.equal(verify(base, found({ found: false })), null);
  assert.equal(verify(base, { ...found(), pages: [] }), null);
});

test("não confunde lote com inscrição nem troca dado já confirmado", () => {
  const closed = (s: string) => verify(base, found({ registration: s }, body + "\n" + s))!.registration;
  assert.equal(closed("Lote 1 encerrado"), undefined);
  assert.equal(closed("Lote 1 esgotado"), undefined);
  assert.equal(closed("Inscrições encerradas"), "Inscrições encerradas");
  assert.equal(closed("Vagas esgotadas"), "Esgotado");
  const kept = verify({ ...base, price: 5000, registration: "Esgotado", website: "https://oficial.example/", organizer: "Outra", info: { distance: "8 km" } }, found())!;
  assert.deepEqual([kept.price, kept.registration, kept.website, kept.organizer, kept.starts, kept.info.distance], [undefined, undefined, undefined, undefined, undefined, undefined]);
  assert.equal(verify({ ...base, city: "Araruama" }, found())!.info.highlight, undefined);
});

test("atualiza preço, lote e prazo só pela página oficial", () => {
  const now = { ...base, website: url, price: 5990, registration: "Inscrições encerradas" as const, info: { deadline: dateAdd(today, 5), kits: [{ name: "Lote 1", audience: "", value: 59.9, fee: null, total: null, lot: "", items: "" }] } };
  const p = verify(now, found())!;
  assert.deepEqual([p.price, p.registration, p.info.deadline], [8990, "Inscrições abertas", end]);
  assert.equal((p.info.kits as unknown[]).length, 2);
  assert.ok(p.filled.some((f) => /^preço \(antes R\$\s59,90\)$/.test(f)));
  const other = verify({ ...now, website: "https://oficial.example/" }, found())!;
  assert.deepEqual([other.price, other.registration, other.info.kits], [undefined, undefined, undefined]);
  const kids = verify(base, found({ lots: [{ name: "Infantil", audience: "", price: "R$ 30,00", until: "", current: true }, { name: "Lote 2", audience: "", price: "R$ 89,90", until: "", current: true }] }, body + " Infantil R$ 30,00"))!;
  assert.equal(kids.price, 8990);
});

test("cancela ou muda a data só com aviso literal da organização", () => {
  const known = { ...base, website: url }, moved = dateAdd(today, 90);
  const say = (notice: string, x: Partial<Live> = {}, e = known) => verify(e, found({ notice, ...x }, body + "\n" + notice))!;
  const off = say("Comunicamos que a prova foi cancelada pela organização.");
  assert.equal(off.registration, "Cancelado");
  assert.deepEqual(off.info.cancellation, { notice: "Comunicamos que a prova foi cancelada pela organização.", url });
  for (const s of ["Em caso de evento cancelado, o valor será devolvido.", "A prova poderá ser cancelada por mau tempo.", "Inscrição cancelada não dá direito a reembolso na prova.", "O evento não foi cancelado e segue confirmado."])
    assert.notEqual(say(s).registration, "Cancelado");
  assert.notEqual(say("Comunicamos que a prova foi cancelada pela organização.", {}, { ...base, website: "https://oficial.example/" }).registration, "Cancelado");
  assert.notEqual(verify(known, found({ notice: "Comunicamos que a prova foi cancelada pela organização." }))!.registration, "Cancelado");
  const later = say(`A corrida foi adiada para ${br(moved)}.`, { newDate: moved });
  assert.equal(later.starts, moved + "T00:00");
  assert.notEqual(say("A corrida foi adiada para breve.", { newDate: moved }).starts, moved + "T00:00");
});

test("lê a situação nos dados do site de inscrição", () => {
  const ld = (x: object) => `<script type="application/ld+json">${JSON.stringify({ "@type": "SportsEvent", startDate: day + "T06:00", eventStatus: "https://schema.org/EventScheduled", ...x })}</script>`;
  const shop = readFacts(ld({ offers: { availability: "https://schema.org/SoldOut" } }))!;
  assert.deepEqual(shop, { day, cancelled: false, open: false });
  const none = { ...found({ found: false }), facts: shop };
  assert.deepEqual(verify(base, none), { info: {}, filled: ["inscrições"], registration: "Inscrições encerradas" });
  assert.equal(verify({ ...base, starts: dateAdd(day, 1) + "T00:00" }, none), null);
  const next = readFacts(`<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { hydrationData: { eventHydration: { event: { startDate: day + " 08:00:00", cancelled: true } } } } } })}</script>`)!;
  assert.equal(verify({ ...base, website: url }, { ...found(), facts: next })!.registration, "Cancelado");
  assert.equal(readFacts("<html></html>"), null);
  const pitch = "O evento foi pensado para proporcionar muito mais que uma experiência esportiva.";
  assert.equal(verify(base, found({ highlight: pitch, highlightType: "Experiência" }, body + "\n" + pitch))!.info.highlight, undefined);
});

test("preenche preço e ingressos com os dados da plataforma", () => {
  const t = (name: string, cents: number, status = "STARTED", x = {}) => ({ name, status, show: true, isPrivate: false, endDate: end + " 20:00:00", netValueMonetary: { integer: cents }, feeMonetary: { integer: cents / 10 }, ...x });
  const facts = { day, cancelled: false, open: null };
  const list = symplaTickets({ tickets: [t("Lote 1", 6000, "CLOSED"), t("Lote 2", 9000), t("Infantil", 3000), t("Camisa", 0), t("Oculto", 100, "STARTED", { isPrivate: true })], groups: [{ tickets: [t("Kit premium", 14000)] }] });
  const p = verify({ ...base, website: url }, { ...found({ found: false }), facts, tickets: list })!;
  assert.deepEqual([p.price, p.registration, p.filled], [9000, "Inscrições abertas", ["inscrições", "preço", "ingressos"]]);
  assert.deepEqual((p.info.kits as { name: string; total: number }[]).map((k) => [k.name, k.total]), [["Lote 2", 99], ["Kit premium", 154], ["Infantil", 33]]);
  const same = { ...base, website: url, price: 9000, registration: "Inscrições abertas" as const, info: { ...base.info, kits: p.info.kits as never } };
  assert.equal(verify(same, { ...found({ found: false }), facts, tickets: list }), null);
  assert.equal(verify({ ...base, starts: dateAdd(day, 1) + "T00:00" }, { ...found({ found: false }), facts, tickets: list }), null);
  assert.equal(verify({ ...base, website: url }, { ...found(), facts, tickets: list })!.price, 9000);
  assert.equal(summary(symplaTickets({ tickets: [t("Lote 1", 6000, "SOLD_OUT"), t("PCD", 3000)] }), today)!.registration, "Esgotado");
  assert.equal(summary(symplaTickets({ tickets: [t("5 km", 0)] }), today)!.price, 0);
  assert.equal(summary(symplaTickets({ tickets: [t("Camisa", 0)] }), today), null);
  // Aulão à venda não reabre a corrida nem vira o preço dela.
  const party = summary(symplaTickets({ tickets: [t("Aulão Futevôlei 8h (iniciante)", 2000), t("After Run", 2000), t("Kit Run", 9900, "CLOSED")] }), today)!;
  assert.deepEqual([party.price, party.registration, party.kits], [null, "Inscrições encerradas", []]);
  const extras = symplaTickets({ tickets: [t("Aulão Futevôlei 8h (iniciante)", 2000), t("Aulão Futevôlei 9h", 2000), t("Aulão Beach Tennis 8h", 2500), t("After Run", 2000, "CLOSED"), t("Camisa", 100)] });
  assert.match(activities(extras, today), /^Além da corrida, tem Aulão Futevôlei e Aulão Beach Tennis, a partir de R\$\s20,00\.$/);
  const lit = (info: object) => verify({ ...base, city: "Natal (RN)", website: url, info }, { ...found(), facts, tickets: extras })!.info.highlight;
  assert.match(String(lit({ highlight: "Frase da IA", highlightAi: true })), /^Além da corrida/);
  assert.equal(lit({ highlight: "Escolha do painel" }), undefined);

  assert.deepEqual(sportsGroups('<div data-id="12" role="button"><span class="titulo-categoria-menor" > INSCREVA-SE -  KIT &amp; CAMISA </span></div>'), [{ id: "12", title: "KIT & CAMISA" }]);
  const option = (name: string, price: string, choose = "Escolher") => `<div class="radio bloco-radio"><div class="t-categoria col">${name}<b>${price}</b> </div><a class='btn' >${choose}</a></div>`;
  const run = sportsTickets(option("Corrida 5km - de R$99,90 por", "R$ 1.079,90 <span>+ R$ 9,59 taxa de serviço</span>") + option("Corrida 10km", "R$ 89,90", "Esgotado") + option("Público geral e 60+", "R$ 70,00"), "Lote 1");
  assert.deepEqual(run.map((x) => [x.name, x.audience, x.value, x.fee]), [["Corrida 5km", "Lote 1", 107990, 959], ["Público geral e 60+", "Lote 1", 7000, null]]);
  assert.equal(summary(run, today)!.price, 7000);
});

test("entrega o cancelamento a quem acompanhava a busca", async () => {
  const [event, me] = [await race(), await person()];
  await q(sql`update radar_events set website=${url} where id=${event}`);
  const notice = "Comunicamos que a prova foi cancelada pela organização.";
  await ((await startLive(me, event, async () => found({ notice }, body + "\n" + notice))) as Started).work;
  const r = await liveStatus(event);
  assert.ok(r.status === "done" && "item" in r && r.item!.registration === "Cancelado");
});

test("roda uma vez por prova e todos acompanham a mesma busca", async () => {
  const [event, a, b] = [await race(), await person(), await person()];
  assert.equal((await liveStatus(event)).status, "idle");
  let calls = 0, release = () => {};
  const gate = new Promise<void>((r) => (release = r));
  const looker = async () => { calls++; await gate; return found(); };
  const [x, y] = (await Promise.all([startLive(a, event, looker), startLive(b, event, looker)])) as Started[];
  assert.deepEqual([x.status, y.status], ["running", "running"]);
  assert.equal((await liveStatus(event)).status, "running");
  release();
  await Promise.all([x.work, y.work]);
  assert.equal(calls, 1);
  const done = await liveStatus(event);
  assert.equal(done.status, "done");
  assert.ok("filled" in done && done.filled!.includes("preço") && done.filled!.includes("inscrições"));
  const saved = await one(sql`select price,registration,website,info from radar_events where id=${event}`);
  assert.deepEqual([saved.price, saved.registration, saved.website, saved.info.unknown, saved.info.live], [8990, "Inscrições abertas", url, false, today]);
  assert.equal(((await startLive(b, event, looker)) as Started).status, "done");
  assert.equal(calls, 1);
});

test("libera depois de falha, respeita limites e ignora prova passada", async () => {
  const [event, me] = [await race(), await person()];
  await ((await startLive(me, event, async () => { throw Error("rede"); })) as Started).work;
  assert.equal((await liveStatus(event)).status, "error");
  await q(sql`update race_lookups set updated_at=now()-interval '11 minutes' where event=${event}`);
  assert.equal((await liveStatus(event)).status, "idle");
  await ((await startLive(me, event, async () => found({ found: false }))) as Started).work;
  assert.equal((await liveStatus(event)).status, "none");
  const other = await race();
  await q(sql`insert into race_lookups(event,status,updated_at) values(${other},'running',now()-interval '5 minutes')`);
  assert.equal((await liveStatus(other)).status, "error");
  for (let i = 2; i < perDay; i++) await q(sql`insert into race_lookups(event,athlete,status) values(${event},${me},'none')`);
  assert.equal(((await startLive(me, await race(), async () => found())) as Started).status, "limit");
  await q(sql`update athletes set race_searches_daily=40 where id=${me}`);
  const freed = (await startLive(me, await race(), async () => found())) as Started;
  await freed.work;
  assert.equal(freed.status, "running");
  await q(sql`update radar_events set starts='2020-01-01' where id=${event}`);
  assert.equal((await liveStatus(event)).status, "off");
  await assert.rejects(startLive(me, event, async () => found()), /indisponível/);
});
