import test from "node:test";
import {
  parseDate,
  mask,
  shiftMonth,
  monthLabel,
  localDate,
} from "../lib/calendar";
test("Calendário em português, limites de mês e dias válidos", () => {
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2027-01", -1), "2026-12");
  assert.equal(monthLabel("2027-03"), "Março de 2027");
  assert.equal(parseDate(mask("29022024")), "2024-02-29");
  assert.equal(parseDate("29/02/2025"), "");
  assert.equal(parseDate("31/04/2027"), "");
  assert.equal(localDate("2027-05-03T08:30"), "03/05/2027");
  assert.equal(mask("0830", true), "08:30");
});
import { condition, labels } from "../lib/weather";
import { existsSync } from "node:fs";
test("Radar escolhe ícones por condição e período", () => {
  for (const [code, icon] of [
    [1000, "sol"],
    [1003, "parcial"],
    [1009, "nublado"],
    [1135, "nevoeiro"],
    [1153, "garoa"],
    [1189, "chuva"],
    [1240, "pancadas"],
    [1276, "temporal"],
    [1237, "granizo"],
    [1213, "neve"],
    [-1, "indefinido"],
  ] as const)
    assert.equal(condition(code, true), icon);
  assert.equal(condition(1000, false), "lua");
  assert.equal(condition(1003, false), "noite");
  for (const name of [...Object.keys(labels), "vento", "umidade", "amanhecer"])
    assert.ok(existsSync("public/clima/" + name + ".svg"), name);
});
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { classify } from "../lib/ai";
import { version, subjects } from "../lib/legal";
import { today } from "../lib/shared";
import { preview, story, sign } from "../lib/media";
test("Duas postagens da mesma data não indicam recorrência", async () => {
  const { overview } = await import("../lib/feedback");
  const p = {
    day: "2025-02-02",
    counts: { "-4": 2 },
    id: "",
    url: null,
    organizer: "",
    edition: "",
    sample: 4,
  };
  const [water] = overview([p, p]);
  assert.equal(water.editions, 1);
  assert.equal(water.total, 4);
  assert.equal(overview([p, { ...p, day: "2025-06-02" }])[0].editions, 2);
});
test("Resumo distingue evento, edições anteriores e outras provas", async () => {
  const { eventSummary } = await import("../lib/feedback");
  const race = {
    id: "1",
    organizer: "Equipe",
    edition: "Volta",
    day: "2026-05-10",
    url: null,
    sample: 8,
    counts: { "5": 4, "-4": 1 },
  };
  const other = { ...race, id: "2", edition: "Outra", counts: { "-3": 7 } };
  const posts = [other, race];
  assert.equal(
    eventSummary(posts, "Volta", race.day).text,
    "4 comentários destacam boa sinalização e 1 comentário aponta falta de água.",
  );
  assert.match(
    eventSummary(posts, "VOLTA", "2027-05-10").text,
    /^Em edições anteriores, 4/,
  );
  assert.match(
    eventSummary(posts, "Orla", "2027-05-10").text,
    /^Em provas dessa organizadora, /,
  );
  assert.equal(eventSummary([], "Orla", race.day).text, "");
});
test("Triagem e calendário", () => {
  const day = today();
  const w = {
    data_treino: day,
    distancia_km: 5,
    tempo_total: "00:26:00",
    ritmo_medio: "05:12",
    confianca: 0.99,
    modalidade: "Corrida",
    motivo_rejeicao: null,
  };
  assert.equal(classify(w, day).status, "approved");
  for (const change of [
    { confianca: 0.7 },
    { data_treino: "2026-02-31" },
    { data_treino: "2001-01-01" },
    { tempo_total: "00:00:01" },
    { modalidade: "Bike" },
    { motivo_rejeicao: "foto ilegível" },
  ])
    assert.equal(classify({ ...w, ...change }, day).status, "pending");
});
test("URLs assinadas e dimensões", () => {
  process.env.CLOUDINARY_API_SECRET = randomBytes(32).toString("hex");
  process.env.CLOUDINARY_API_KEY = randomBytes(12).toString("hex");
  process.env.CLOUDINARY_CLOUD_NAME = "test";
  const id = sign("test", false).fields.public_id;
  assert.match(preview(id), /authenticated\/s--/);
  assert.match(preview(id), /w_1024/);
  const card = story("João", 10.2, "movva/logos/abc");
  for (const fragment of [
    "h_1920",
    "w_1080",
    "l_movva:logos:abc",
    "fl_layer_apply",
    "movva/story.jpg",
  ])
    assert.ok(card.includes(fragment));
});
test("Abertura, encerramento e histórico no horário local", async () => {
  const { stage, cost, clockRJ } = await import("../lib/races");
  const event = {
    registration: "A confirmar" as const,
    opens: "2027-01-01T08:00",
    closes: "2027-01-06T12:00",
    starts: "2027-01-07T07:00",
    ends: "2027-01-07T10:00",
  };
  assert.equal(clockRJ(new Date("2027-01-01T01:00Z")), "2026-12-31T22:00");
  assert.equal(stage(event, "2027-01-01T07:59"), "Em breve");
  assert.equal(stage(event, event.opens), "Inscrições abertas");
  assert.equal(stage(event, event.closes), "Inscrições encerradas");
  assert.equal(stage(event, event.starts), "Em andamento");
  assert.equal(stage(event, event.ends), "Realizado");
  assert.equal(
    stage({ ...event, ends: null }, "2027-01-08T00:00"),
    "Realizado",
  );
  assert.equal(
    stage({ ...event, registration: "Cancelado" }, event.ends),
    "Cancelado",
  );
  assert.equal(cost(0), "Gratuito");
  assert.notEqual(cost(null), cost(0));
});
test("Busca somente aceita resultados da ferramenta e elimina rastreamento", async () => {
  const { sources } = await import("../lib/sources");
  const result = {
    type: "web_search_result",
    url: "https://example.org/abc?utm_source=test",
    title: "Prova",
  };
  const links = sources([
    {
      type: "web_search_tool_result",
      content: [result, result, { ...result, url: "javascript:alert(1)" }],
    },
    {
      type: "text",
      content: [{ ...result, url: "https://example.org/falso" }],
    },
  ]);
  assert.deepEqual([...links.keys()], ["https://example.org/abc"]);
});
test("Banco isolado, duplicidade, sorteios, cupons e painel", async (t) => {
  delete process.env.DATABASE_URL;
  process.env.ADMIN_PASSWORD = randomBytes(32).toString("hex");
  const map = new Map();
  t.mock.method(require("next/headers"), "cookies", async () => ({
    get: (k: string) => (map.has(k) ? { value: map.get(k) } : undefined),
    set: (k: string, v: string) => map.set(k, v),
    delete: (k: string) => map.delete(k),
  }));
  const { POST } = await import("../app/api/movva/route");
  const { one, q } = await import("../lib/db");
  async function call(action: string, values: object = {}, status = 200) {
    const result = await POST(
      new Request("http://localhost:3000/api/movva", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({ action, ...values }),
      }),
    );
    const body = await result.json();
    assert.equal(result.status, status, action + " " + body.error);
    return body;
  }
  const { catalogPage } = await import("../lib/reviews");
  assert.equal((await catalogPage("upcoming")).items.length, 0);
  await call("catalog", {}, 400);
  await call("merchantLogin", { sample: true }, 400);
  const { fixtures } = await import("./fixtures");
  await fixtures(q);
  const { GET } = await import("../app/api/events/route");
  const first = await GET(
    new Request("http://localhost/api/events?scope=past"),
  );
  assert.match(first.headers.get("cache-control") || "", /public, max-age=60/);
  const etag = first.headers.get("etag") || "";
  const pastPage = await first.json();
  assert.ok(pastPage.items.every((e: any) => e.starts <= today() + "T23:59"));
  const again = await GET(
    new Request("http://localhost/api/events?scope=past", {
      headers: { "if-none-match": etag },
    }),
  );
  assert.equal(again.status, 304);
  assert.equal(
    (await GET(new Request("http://localhost/api/events?scope=x"))).status,
    400,
  );
  const catalog = [...(await catalogPage("upcoming")).items, ...pastPage.items];
  const past = catalog.find((e: any) => e.sample && e.price === 5500);
  const upcoming = catalog.find((e: any) => e.sample && e.price === 6500);
  const vote = {
    event: past.id,
    stars: 4,
    comment: "Gostei do percurso, faltou água.",
    participated: true,
  };
  await call("ambAdmin",{},400);
  await call("rate", vote, 400);
  const password = randomBytes(18).toString("hex");
  const user = {
    termsVersion: version,
    full_name: "Teste Perfil",
    email: "TESTE@Example.org",
    password,
    email_confirm: " teste@example.ORG ",
    birth_date: "1998-04-14",
    gender: "Feminino",
    activities: ["Ciclismo", "Natação", "Natação"],
  };
  await call("join", { name: "Teste", phone: "22900000000" }, 400);
  await call("register", { ...user, email_confirm: undefined }, 400);
  await call("register", { ...user, email_confirm: "teste@example.com" }, 400);
  await call("register", { ...user, password: "curta" }, 400);
  await call("register", { ...user, termsVersion: undefined }, 400);
  await call("register", { ...user, termsVersion: "antiga" }, 400);
  const ticket = await call("contact", {
    subject: subjects[1],
    email: user.email,
    message: "Revisar data da prova de exemplo",
  });
  await call("resolveRequest", { id: ticket.id }, 400);
  assert.equal((await call("load")).requests, undefined);
  assert.equal((await call("load")).founderEnrollment, true);
  await call("register", user);
  const acceptance = await one(
    sql`select terms_version,accepted_at from athletes where email='teste@example.org'`,
  );
  assert.equal(acceptance.terms_version, version);
  assert.ok(acceptance.accepted_at);
  // Sem o aviso de IA na tela, o plano fica no aparelho. Com ele, a permissão é registrada.
  const allowed = () => one(sql`select prep_ai_v1_at from athletes where email='teste@example.org'`);
  assert.deepEqual(await call("accountPrep"), { localOnly: true });
  assert.equal((await allowed()).prep_ai_v1_at, null);
  await call("accountPrep", { aiNotice: true }, 400);
  assert.ok((await allowed()).prep_ai_v1_at);
  const firstToken = map.get("athlete");
  const { needsDetails } = await import("../lib/shared");
  const fresh = (await call("load")).profile;
  assert.ok(needsDetails(fresh));
  assert.equal(fresh.gender, null);
  await call("completeProfile", { ...user, activities: [] }, 400);
  await call("completeProfile", { ...user, activities: ["inexistente"] }, 400);
  await call("completeProfile", { ...user, birth_date: "2099-12-01" }, 400);
  await call(
    "completeProfile",
    { ...user, gender: "Prefiro não informar" },
    400,
  );
  await call("completeProfile", user);
  const profile = (await call("load")).profile;
  assert.ok(!needsDetails(profile));
  assert.equal(profile.foundingMember, true);
  assert.equal(profile.gender, "Feminino");
  assert.deepEqual(profile.activities, ["Ciclismo", "Natação"]);
  assert.equal(profile.email, "teste@example.org");
  assert.equal(profile.name, "Teste");
  assert.equal(profile.birth_date, user.birth_date);
  assert.equal(profile.password_hash, undefined);
  const stored = await one(
    sql`select password_hash from athletes where email='teste@example.org'`,
  );
  assert.notEqual(stored.password_hash, password);
  map.delete("athlete");
  assert.equal((await call("load")).profile, undefined);
  await call("profile", user, 400);
  await call("register", { ...user, email: "teste@example.org" }, 400);
  await call("signIn", { ...user, password: password + "errada" }, 400);
  await call("signIn", user);
  const secondToken = map.get("athlete");
  assert.notEqual(secondToken, firstToken);
  await call("profile", {
    ...user,
    name: "Nadador",
    activities: ["Corrida", "Natação"],
  });
  assert.equal((await call("load")).name, "Nadador");
  const newPassword = randomBytes(18).toString("hex");
  await call("password", { current: password, password: newPassword });
  const changed = map.get("athlete");
  for (const previous of [firstToken, secondToken]) {
    map.set("athlete", previous);
    assert.equal((await call("load")).profile, undefined);
  }
  map.set("athlete", changed);
  await call("signOut");
  map.set("athlete", changed);
  assert.equal((await call("load")).profile, undefined);
  await call("signIn", user, 400);
  await call("signIn", { email: user.email, password: newPassword });
  await call("rate", { ...vote, event: upcoming.id }, 400);
  await call("rate", { ...vote, stars: 6 }, 400);
  await call("rate", { ...vote, participated: false }, 400);
  await call("rate", vote);
  await call("rate", vote, 400);
  const mine = await call("opinions", vote);
  assert.equal(mine.stats.votes, 0);
  assert.equal(mine.reviews[0].status, "pending");
  const moderation = { id: mine.reviews[0].id, status: "approved" };
  await call("moderateOpinion", moderation, 400);
  const token = map.get("athlete");
  map.delete("athlete");
  assert.equal((await call("opinions", vote)).reviews.length, 0);
  map.set("athlete", token);
  const initial = await call("load");
  assert.equal(initial.ranking, undefined);
  const master = initial.partners[0];
  const { id } = initial.slots.find((s: any) => s.sponsor === master.id);
  await call("submit", {}, 400);
  await call("issue", { id }, 400);
  await call("merchantKey", { id: master.id }, 400);
  await call("merchantProfile", { bio: "teste", address: "a" }, 400);
  await call("merchantDecision", { id, status: "approved" }, 400);
  map.delete("athlete");
  await call("participate", { id }, 400);
  map.set("athlete", token);
  const { code } = await call("participate", { id });
  assert.ok(code);
  assert.equal((await call("participate", { id })).code, code);
  assert.equal(
    (await call("load")).slots.find((s: any) => s.id === id).code,
    code,
  );
  map.delete("athlete");
  assert.ok(!JSON.stringify(await call("load")).includes(code));
  map.set("athlete", token);
  await call("use", { id });
  await call("use", { id }, 400);
  assert.equal((await call("load", { panel: true })).admin, false);
  const race = (await call("load")).events.find((e: any) => e.kind === "Prova");
  const post = {
    event: race.id,
    organizer: race.organizer,
    edition: "Primeira edição",
    day: "2025-02-02",
    url: "https://example.org/provas/1?utm_source=teste",
    raw: "Água insuficiente\nKit ótimo\nBoa entrega do kit",
    rows: [[-4, -4], [2], [2]],
    reviewed: true,
    ai_assisted: true,
  };
  await call("publishFeedback", post, 400);
  await call("growth",{},400);
  await call("login", { password: process.env.ADMIN_PASSWORD });
  const snapshot=await call("growth");
  assert.equal(snapshot.windows.length,3);
  assert.ok(snapshot.current.accounts>0);
  assert.ok(!JSON.stringify(snapshot).includes("@"));
  assert.equal((await call("load", { panel: true })).moderation.length, 1);
  assert.equal((await call("load", { panel: true })).requests[0].id, ticket.id);
  await call("resolveRequest", { id: ticket.id });
  assert.equal((await call("load", { panel: true })).requests.length, 0);
  await call("moderateOpinion", moderation);
  assert.equal((await call("opinions", vote)).stats.score, 4);
  const org = await call("opinions", { event: upcoming.id });
  assert.equal(org.stats.average, 4);
  assert.equal(org.stats.votes, 0);
  assert.equal(org.history[0].comment, vote.comment);
  await call("moderateOpinion", { ...moderation, status: "rejected" });
  assert.equal((await call("opinions", vote)).stats.votes, 0);
  await call("rate", vote);
  await call("publishFeedback", { ...post, reviewed: false }, 400);
  await call("publishFeedback", { ...post, url: "javascript:alert(1)" }, 400);
  await call("publishFeedback", { ...post, rows: [[999], [2], [2]] }, 400);
  await call("publishFeedback", { ...post, raw: "Oi!\noi\nOi." }, 400);
  await call("publishFeedback", post);
  await call(
    "publishFeedback",
    { ...post, url: "https://example.org/provas/1" },
    400,
  );
  const feedback = (await call("load")).events.find(
    (e: any) => e.id === race.id,
  ).feedback;
  const published = feedback.find(
    (p: any) => p.url === "https://example.org/provas/1",
  );
  assert.equal(published.ai_assisted, true);
  assert.deepEqual(published.counts, { "-4": 1, "2": 2 });
  assert.ok(!JSON.stringify(feedback).includes("Kit ótimo"));
  await call("withdrawFeedback", { id: published.id });
  assert.ok(
    !JSON.stringify((await call("load")).events).includes(published.id),
  );
  const report = (await call("load", { panel: true })).partners[0];
  assert.deepEqual([report.clicks, report.issued, report.used], [2, 1, 1]);
  await call("event", {
    title: "Teste",
    city: "Araruama",
    sport: "Corrida",
    kind: "Treino",
    place: "Orla",
    details: "",
    starts: today() + "T15:30",
  });
  assert.equal((await call("load")).events[0].title, "Teste");
  const created = (await call("load")).events[0];
  const base = {
    id: created.id,
    title: "Teste",
    city: "Araruama",
    sport: "Corrida",
    kind: "Treino",
    place: "Orla",
    details: "",
    starts: today() + "T15:30",
  };
  const wa = "https://wa.me/5522999990000";
  await call("event",{...base,registrationWhatsapp:wa},400);
  await call("event",{...base,registrationWhatsapp:"https://wa.me.example.org/123",verifiedWhatsapp:"on"},400);
  await call("event",{...base,registrationWhatsapp:wa,verifiedWhatsapp:"on"});
  assert.equal((await call("load")).events[0].info.whatsapp,wa);
  await call("event",{...base,registrationWhatsapp:""});
  assert.equal((await call("load")).events[0].info.whatsapp,undefined);
  await call("event", {
    ...base,
    highlight: "Percurso   pela orla ao nascer do sol",
    sponsoredUntil: today(),
  });
  const cancelled = { ...base, registration: "Cancelado", cancelNotice: "Aviso", cancelUrl: "https://example.org/aviso" };
  await call("event", { ...cancelled, cancelUrl: "javascript:alert(1)" }, 400);
  await call("event", cancelled);
  const alert = (await call("load")).events.find((e:any) => e.id === created.id);
  assert.equal(alert.registration, "Cancelado");
  assert.equal(alert.info.cancellation.url, cancelled.cancelUrl);
  assert.equal((await catalogPage("upcoming")).items.find((e:any) => e.id === created.id)?.info.cancellation.notice, "Aviso");
  await call("event", base);
  const info = (
    await one(sql`select info from radar_events where id=${created.id}`)
  ).info;
  assert.equal(info.cancellation, undefined);
  assert.equal(info.highlight, "Percurso pela orla ao nascer do sol");
  assert.equal(info.highlightAi, false);
  assert.equal(info.sponsoredUntil, today());
  await call("event", { ...base, highlight: "", sponsoredUntil: "" });
  const cleared = (
    await one(sql`select info from radar_events where id=${created.id}`)
  ).info;
  assert.equal(cleared.highlight, undefined);
  assert.equal(cleared.noHighlight, true);
  assert.equal(cleared.sponsoredUntil, undefined);
  const { catalogPage: page, hotMin } = await import("../lib/reviews");
  const isHot = async () =>
    (await page("upcoming")).items.find((e: any) => e.id === created.id)?.hot;
  for (let i = 1; i < hotMin; i++) await call("view", { event: created.id });
  assert.equal(await isHot(), false);
  await call("view", { event: created.id });
  assert.equal(await isHot(), true);
  const { promoteSubject } = await import("../lib/legal");
  const promo = {
    subject: promoteSubject,
    email: "org@example.org",
    message: "Quero destacar a prova Teste",
  };
  await call("contact", promo, 400);
  await call("contact", { ...promo, whatsapp: "22 1234" }, 400);
  await call("contact", { ...promo, whatsapp: "(22) 99999-9999" });
  const { sponsorSubject, settle } = await import("../lib/pricing");
  const shop = {
    subject: sponsorSubject,
    email: "loja@example.org",
    message: "Queremos patrocinar um desafio de corrida",
    whatsapp: "22999998888",
    store: "Açaí da Orla",
    city: "Iguaba Grande",
    category: "Açaí",
    age: "Menos de 1 ano",
    units: "1 unidade",
  };
  await call("contact", { ...shop, store: undefined }, 400);
  await call("contact", { ...shop, whatsapp: undefined }, 400);
  await call("contact", { ...shop, age: "Desde sempre" }, 400);
  const sponsorTicket = await call("contact", shop);
  const saved = await one(
    sql`select details from contact_requests where id=${sponsorTicket.id}`,
  );
  assert.equal(saved.details.store, "Açaí da Orla");
  assert.equal(saved.details.link, "");
  assert.equal(settle({ tier: "A", value: 999, reasons: "x" }).value, 100);
  assert.equal(settle({ tier: "C", value: 10, reasons: "x" }).value, 250);
  assert.equal(settle({ tier: "B", value: 184, reasons: " a  b " }).value, 180);
  await call("partner", {
    name: "Teste",
    category: "Teste",
    fee: "125,90",
    benefit: "Desconto",
    active: true,
  });
  const business = (await call("load", { panel: true })).partners.find(
    (p: any) => p.name === "Teste",
  );
  const { key } = await call("merchantKey", { id: business.id });
  await call("merchantLogin", { key });
  assert.equal((await call("merchant")).partner.id, business.id);
  await call("merchantProfile", { bio: "Perfil local", address: "Orla" });
  assert.equal((await call("merchant")).partner.bio, "Perfil local");
  const amb={email:"teste@example.org",active:true};
  await call("ambSave",{},400);
  const pick={event:upcoming.id,recommend:true,sponsored:true};
  await call("ambRecommendations",pick,400);
  const member=(await call("ambActivate",amb)).members[0];
  await call("ambRecommendations",pick,400);
  assert.equal(member.published,false);
  const card={city:"Araruama",sport:"Corrida",instagram:"@teste",badge:"founder",published:true};
  await call("ambSave",{...card,photo:"movva/other/bad"},400);
  await call("ambSave",card);
  const picks=await call("ambRecommendations",pick);
  const badge=async()=> (await catalogPage("upcoming")).items.find((v:any)=>v.id===upcoming.id)?.recommended;
  assert.equal(await badge(),true);
  assert.equal(picks.people[0].mine,true);
  assert.equal(picks.people[0].sponsored,true);
  assert.equal(picks.people[0].email,undefined);
  await call("ambRecommendations",pick,400);
  const listing=await call("ambDirectory");
  const spotlight=await call("ambSpotlight");
  assert.deepEqual(Object.keys(spotlight.people[0]).sort(),["code","name","photo"]);
  const target={code:listing.people[0].code};
  const publicProfile=await call("ambDirectory",target);
  assert.equal(publicProfile.mine,null);
  assert.equal(publicProfile.people[0].picks[0].id,upcoming.id);
  assert.deepEqual(publicProfile.people[0].teams,[]);
  assert.equal(listing.people[0].picks[0].id,upcoming.id);
  assert.equal((await call("ambRecommendations",{...pick,recommend:false})).people.length,0);
  assert.equal(await badge(),false);
  await call("ambRecommendations",{...pick,sponsored:false});
  await call("ambSave",{...card,published:false});
  assert.deepEqual((await call("ambSpotlight")).people,[]);
  assert.deepEqual((await call("ambDirectory",target)).people,[]);
  assert.equal(await badge(),false);
  assert.equal((await call("ambRecommendations",{event:upcoming.id})).people.length,0);
  await call("ambSave",card);
  assert.equal(listing.mine.badge,"founder");
  assert.equal(listing.people[0].email,undefined);
  assert.equal(listing.people[0].registrations,undefined);
  assert.equal(listing.people[0].instagram,"teste");
  await call("ambIdea",{message:"Caminhada em grupo"});
  assert.equal((await call("ambAdmin")).ideas.length,1);
  const request = {
    founderExtra:"Brinde",ambassadorExtra:"Uma camiseta",
    month: today().slice(0, 7),
    title: "Caminhe com a loja",
    prizeEnabled: false,
    prize: "Kit da loja",
    proposal: "Caminhe no seu ritmo.",
    benefit: "Desconto de 10%",
  };
  await call(
    "merchantSlot",
    { ...request, prizeEnabled: false, couponEnabled: false },
    400,
  );
  await call("merchantSlot", request);
  const candidate = (await call("merchant")).slots[0];
  assert.equal(candidate.sponsor, undefined);
  assert.equal(candidate.status, "pending");
  assert.equal(candidate.title, request.title);
  assert.equal(candidate.fee, 12590);
  assert.equal(
    (await call("load")).partners.find((x: any) => x.id === business.id).fee,
    undefined,
  );
  await call("participate", { id: candidate.id }, 400);
  assert.ok(
    !(await call("load")).slots.some((s: any) => s.id === candidate.id),
  );
  await call("merchantDecision", { id: candidate.id, status: "approved" }, 400);
  await call("merchantDecision", {
    id: candidate.id,
    status: "approved",
    revision: candidate.revision,
    title: "Manhã ativa",
  });
  assert.equal((await call("merchant")).slots[0].title, "Manhã ativa");
  await call("merchantSlot", request, 400);
  const own = { id: candidate.id };
  await call("merchantRoster", { id }, 400);
  await call("merchantDraw", { id }, 400);
  await call("merchantDraw", own, 400);
  assert.deepEqual((await call("load")).slots.find((s:any)=>s.id===candidate.id).extras,{founder:"Brinde",ambassador:"Uma camiseta"});
  assert.equal((await call("ambDirectory")).mine.offers[0].extra,"Uma camiseta");
  assert.equal((await call("load")).profile.ambassadorBadge,"founder");
  const voucher = await call("participate", { id: candidate.id });
  assert.notEqual(voucher.code, code);
  assert.equal((await call("participate", own)).ticket, voucher.ticket);
  assert.deepEqual((await call("merchantRoster", own)).people, [
    { name: "Nadador", ticket: voucher.ticket, eligible: false },
  ]);
  await call("merchantDraw", own, 400);
  const liveEdit = {
    ...own, revision:(await call("merchant")).slots[0].revision,
    proposal:"Caminhe com a gente.", amount:"15",
  };
  await call("merchantEdit", liveEdit);
  const editedSlot = (await call("merchant")).slots[0];
  assert.equal(editedSlot.benefit,"Desconto de 15%");
  assert.equal(editedSlot.giveaway,null);
  assert.equal(editedSlot.status,"approved");
  assert.equal((await call("participate",own)).code,voucher.code);
  await call("merchantEdit",liveEdit,400);
  await call("merchantDecision", { id: candidate.id, status: "paused" });
  await call("merchantEdit",{...liveEdit,revision:(await call("merchant")).slots[0].revision},400);
  await call("participate", { id: candidate.id }, 400);
  await call("use", { id: candidate.id });
  const stats = (await call("merchant")).slots[0];

  assert.deepEqual([stats.issued, stats.redeemed], [1, 1]);
  assert.ok(!JSON.stringify(stats).includes(voucher.code));
  const { giveaway } = await import("../lib/draw");
  assert.throws(() =>
    giveaway({ ...request, prizeEnabled: true }, "2099-01-01"),
  );
  const config = giveaway(
    {
      ...request,
      prizeEnabled: true,
      winnerCount: "5",
      prizes: [request.prize,"Vale de 200","Vale de 150","Vale de 100","Vale de 50"],
      deadline: "2099-01-15T18:00",
    },
    "2099-01-01",
  );
  assert.equal(config?.winnerCount, 5);
  assert.throws(()=>giveaway({...config,prizeEnabled:true,prizes:["Faltam prêmios"]},"2099-01-01"))
  assert.equal("certificate" in config!,false)
  for (const winnerCount of [0, -1, 1.5, 100001])
    assert.throws(() =>
      giveaway({ ...config, prizeEnabled: true, winnerCount }, "2099-01-01"),
    );
  const fixture = {
    ...config,
    deadline: "2020-02-02T12:00",
  };
  const historical = await one(
    sql`insert into challenges(month,title) values('2020-02-01','Teste') returning id`,
  );
  const planned = { ...fixture, deadline: "2099-02-02T12:00" };
  const previous = await one(
    sql`insert into challenge_slots(coupon,challenge,title,proposal,benefit,status,giveaway) values(${candidate.coupon},${historical.id},'Anterior','Teste','Café','pending',${JSON.stringify(planned)}::jsonb) returning id,xmin::text as revision`,
  );
  const decision = { id: previous.id, revision:previous.revision, status: "approved", title: "Anterior" };
  await call("merchantDecision", decision, 400);
  await call("merchantDecision", {
    ...decision,
    verified: true,
    reviewed: planned,
  });
  await call("merchantDraw", previous, 400);
  // Advance the approved drawing to its historical dates for settlement.
  await q(sql`update challenge_slots set giveaway=${JSON.stringify(fixture)}::jsonb where id=${previous.id}`);
  await q(
    sql`insert into coupon_claims(athlete,challenge,coupon,code,issued,ticket,participant) select athlete,${historical.id},coupon,'anterior','2020-02-02T14:59:00Z',0,'Teste' from coupon_claims where code=${voucher.code}`,
  );
  await q(
    sql`with late as (insert into athletes(name) values('Atrasado') returning id) insert into coupon_claims(athlete,challenge,coupon,code,issued,ticket,participant) select id,${historical.id},${candidate.coupon},'fora','2020-02-02T15:00:00Z',99999,'Atrasado' from late`,
  );
  for (const ticket of [2, 5, 8, 16, 21])
    await q(
      sql`with p as(insert into athletes(name) values('Atleta') returning id) insert into coupon_claims(athlete,challenge,coupon,issued,ticket,participant) select id,${historical.id},${candidate.coupon},'2020-02-02T14:55:00Z',${ticket}::int,'Atleta' from p`,
    );
  const [final, retry] = await Promise.all([
    call("merchantDraw", previous),
    call("merchantDraw", { ...previous, winnerCount: 1 }),
  ]);
  assert.deepEqual(final, retry);
  assert.equal(final.tickets.length,5);
  assert.equal(new Set(final.tickets).size,5);
  for (const n of final.tickets) assert.ok([0,2,5,8,16,21].includes(n));
  const {placements}=await import("../lib/shared")
  assert.deepEqual(placements(final,config).map(x=>[x.rank,x.prize]),[
    [5,"Vale de 50"],[4,"Vale de 100"],[3,"Vale de 150"],[2,"Vale de 200"],[1,request.prize]
  ])
  assert.deepEqual(placements({...final,tickets:[2,4]},config).map(x=>x.rank),[2,1])
  assert.deepEqual(placements({...final,descending:undefined,tickets:[2,4]},{prize:"Kit"}).map(x=>x.rank),[1,2])
  assert.equal(
    Object.keys(
      (await call("merchant")).slots.find((s: any) => s.id === previous.id)
        .winners,
    ).length,
    5,
  );
  assert.equal(final.count, 6);
  assert.equal(final.ticket, final.tickets[0]);
  assert.deepEqual((await call("load")).pastDraws[0].outcome, final);
  const only = await one(
    sql`update challenge_slots set benefit='',giveaway='{"deadline":"2099-01-01T12:00","prize":"Café","winnerCount":10}'::jsonb where id=(select id from challenge_slots where id<>${candidate.id} and id<>${id} and challenge=${candidate.challenge} and not exists(select 1 from coupon_claims k where k.coupon=challenge_slots.coupon and k.challenge=challenge_slots.challenge) limit 1) returning id,coupon`,
  );
  const entry = await call("participate", { id: only.id });
  assert.equal(entry.code, null);
  assert.ok(Number.isInteger(entry.ticket));
  await call("use", { id: only.id }, 400);
  await q(
    sql`update coupon_claims set issued='2020-01-01' where coupon=${only.coupon}`,
  );
  await q(
    sql`update challenge_slots set giveaway=giveaway || '{"deadline":"2020-02-02T12:00"}'::jsonb where id=${only.id}`,
  );
  const { drawAction } = await import("../lib/draw");
  assert.equal(
    (await drawAction("merchantDraw", only.id, only.coupon)).ticket,
    entry.ticket,
  );
  await call("participate", { id: only.id }, 400);
  await call("merchantKey", { id: business.id });
  assert.equal((await call("merchant")).partner, null);
  await call("merchantLogin", { key }, 400);
  await call("signOut");
  const legacyToken = randomBytes(32).toString("hex");
  const { digest } = await import("../lib/auth");
  const legacy = await one(
    sql`insert into athletes(name,whatsapp,session_hash) values('Antigo','22900000001',${digest(legacyToken)}) returning id`,
  );
  map.set("athlete", legacyToken);
  assert.equal((await call("load")).name, "Antigo");
  await call("register", {
    ...user,
    email: "old@example.org",
    email_confirm: "old@example.org",
    name: "Antigo",
  });
  assert.equal(
    (await one(sql`select id from athletes where email='old@example.org'`)).id,
    legacy.id,
  );
  assert.equal((await call("load")).profile.whatsapp, "22900000001");
  assert.equal((await call("load")).profile.foundingMember, false);
  const friend = (await call("friendCode")).code;
  assert.equal((await call("friendCode")).code,friend);
  map.set("athlete", legacyToken);
  assert.equal((await call("load")).profile, undefined);
  await call("friendCode",{},400);
  const prior = process.env.FOUNDER_ENROLLMENT_OPEN;
  try {
    process.env.FOUNDER_ENROLLMENT_OPEN = "false";
    assert.equal((await call("load")).founderEnrollment, false);
    assert.equal((await call("load",{invite:"invalid"})).inviter,null);
    const invite = {invite:member.code};
    const inviter = (await call("load",invite)).inviter;
    assert.deepEqual(inviter,{code:member.code,name:listing.people[0].name});
    assert.deepEqual((await call("load",invite)).inviter,inviter);
    assert.deepEqual((await call("load")).inviter,inviter);
    await call("ambVisit",{code:member.code});
    const signup = {...user, email:"later@example.org", email_confirm:"later@example.org", foundingMember:true, friend};
    await call("register",{...signup,referral:legacy.id},400);
    await call("register",{...signup,referral:member.code});
    assert.equal((await call("load",invite)).inviter,undefined);
    assert.equal(map.has("movva_ref"),false);
    assert.equal((await one(sql`select invited_by from athletes where email='later@example.org'`)).invited_by,legacy.id);
    assert.equal((await call("load")).plan.friends,0);
    assert.equal((await call("load")).profile.foundingMember, false);
    const count=(await call("ambAdmin")).members[0];
    assert.equal(count.registrations,1);
    assert.equal(count.visits,1);
    assert.equal((await call("ambRecommendations",{event:upcoming.id})).people[0].mine,false);
    await call("ambRecommendations",{...pick,recommend:false},400);
    await call("ambActivate",{...amb,active:false});
    await call("signOut");
    assert.equal((await call("load",invite)).inviter,null);
    await call("signIn",{email:signup.email,password:signup.password});
    assert.equal((await call("ambRecommendations",{event:upcoming.id})).people.length,0);
    assert.equal((await call("ambDirectory")).people.length,0);
    await call("ambActivate",{email:"later@example.org",active:true});
    await call("ambSave",card,400);
    assert.ok((await one(sql`select founding_member_at from athletes where email='teste@example.org'`)).founding_member_at);
  } finally {
    if (prior === undefined) delete process.env.FOUNDER_ENROLLMENT_OPEN;
    else process.env.FOUNDER_ENROLLMENT_OPEN = prior;
  }
});
test("Saída do agente: links, títulos e lotes de opiniões", async () => {
  const { parseAgent, linkKey, titleKey, feedbackDraft } =
    await import("../lib/agent");
  const { eventInput, datesOk } = await import("../lib/reviews");
  assert.equal(
    linkKey("https://www.site.com/prova/?utm_source=ig&b=2#x"),
    linkKey("https://site.com/prova?b=2"),
  );
  assert.equal(linkKey("http://site.com/prova"), "");
  assert.equal(
    titleKey("Corrida São João!", "2027-06-24T07:00"),
    titleKey("corrida sao joao", "2027-06-24T08:00"),
  );
  const out = parseAgent(
    'Resultado:\n{"run_date":"2026-12-15","events":[{"title":"Corrida X","kind":"Prova","sport":"Corrida","city":"Saquarema","place":"Itaúna","starts":"2027-02-14T07:00","ends":"","organizer":"Org","price":"89,90","website":"https://x.com/p","registration":"Inscrições abertas","opens":"","closes":"2027-02-10T23:59","details":"5 km","sources":[],"confidence":"alta"}],"feedback":[{"event_title":"Corrida X","organizer":"Org","edition":"Corrida X 2026","day":"2026-02-15","url":"https://instagram.com/p/1","comments":[{"text":"Faltou água","topics":[-4,99,0]},{"text":"faltou  água!","topics":[]},{"text":"Ótima\\norganização","topics":[1,1]}],"flagged":[]}]}',
  );
  assert.equal(out.updates.length, 0);
  const e = eventInput.parse(out.events[0]);
  assert.equal(e.price, 8990);
  assert.ok(datesOk(e));
  assert.ok(!datesOk({ ...e, closes: "2027-03-01T00:00" }));
  const d = feedbackDraft(out.feedback[0]);
  assert.equal(d.raw, "Faltou água\nÓtima organização");
  assert.deepEqual(d.rows, [[-4], [1]]);
});
