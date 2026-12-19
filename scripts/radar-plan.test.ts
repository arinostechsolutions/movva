import { dailyHealth, healthText } from "./radar-report";
import { drizzle } from "drizzle-orm/pglite";
import { radarHealth, mergeDrafts } from "../lib/radar-health";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import type postgres from "postgres";
import { linkKey } from "../lib/agent";
import { candidate, matchRace } from "../lib/discovery";
import { registrationLink } from "../lib/whatsapp";
import { queryFor, schedule } from "./radar-plan";
import { charge, meter, type Usage } from "./radar-cost";
import { saveFinding } from "./radar-db";
const day = "2026-12-18";
const race = {
  title: "Corrida do Centro",
  id: "a",
  city: "Saquarema",
  website: "https://example.org/corrida",
  price: 1000,
  starts: "2026-12-24T07:00",
  registration: "Inscrições abertas",
  organizer: "Equipe",
  kind: "Prova",
};
test("Rodízio cobre nove plataformas em três dias e verifica cada prova dos próximos sete dias", () => {
  const platforms = new Set<string>();
  for (const d of [day, "2026-12-19", "2026-12-20"]) {
    const list = schedule(d, [race]);
    for (const job of list)
      if (job.key.startsWith("platform:")) platforms.add(job.key);
    assert.equal(
      list.reduce((sum, t) => sum + t.max, 0),
      17,
    );
    assert.equal(list.filter((t) => t.watch).length, 1);
    assert.match(queryFor(d, list[0]), /cancelamento/);
  }
  assert.equal(platforms.size, 9);
  assert.ok(
    !schedule(day, [
      { ...race, starts: "2026-12-25" },
      { ...race, kind: "Treino" },
    ]).some((t) => t.watch),
  );
});
const link = "https://wa.me/5522999990000";
test("WhatsApp preserva fonte, valida destino e não confunde provas que usam o mesmo número", () => {
  assert.equal(
    registrationLink(
      "https://api.whatsapp.com/send?phone=5522999990000&text=oi",
    ),
    link,
  );
  assert.equal(registrationLink(link + "?text=oi"), link);
  assert.equal(registrationLink("(22) 99999-0000"), link);
  assert.equal(registrationLink("99999-0000"), "");
  for (const bad of [
    "https://wa.me.evil.example/5522999990000",
    "http://wa.me/5522999990000",
    "https://evil@wa.me/5522999990000",
    "https://wa.me/123",
  ])
    assert.equal(registrationLink(bad), "");
  const e = {
    ...race,
    price: "10",
    place: "Orla",
    details: "5 km",
    sport: "Corrida",
    whatsapp: link,
  };
  const urls = new Map([[linkKey(e.website), e.website]]);
  assert.equal(candidate(e, day, urls, [])?.whatsapp, link);
  assert.equal(candidate(e, day, urls, [race])?.target, race.id);
  assert.equal(
    candidate(e, day, urls, [{ ...race, whatsapp: link }]),
    undefined,
  );
  assert.equal(
    candidate(
      { ...e, website: link },
      day,
      new Map([[linkKey(link), link]]),
      [],
    ),
    undefined,
  );
  assert.equal(
    matchRace([{ ...race, website: link }], {
      ...race,
      website: link,
      starts: "2026-12-26",
    }),
    undefined,
  );
});
test("Banco · complemento sem duplicar rascunho, custo por resposta, reinício e pausa", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec(readFileSync("schema.sql", "utf8"));
  const db = Object.assign(
    async (parts: TemplateStringsArray, ...args: unknown[]) => {
      const query = parts.reduce((s, p, i) => s + (i ? "$" + i : "") + p, "");
      return (await pg.query(query, args)).rows;
    },
    { json: JSON.stringify, begin: async (work: Function) => work(db) },
  ) as unknown as postgres.Sql;
  const item = { event: race, url: race.website };
  assert.equal(await saveFinding(db, "one", "Novo evento", item), 1);
  assert.equal(
    await saveFinding(db, "one", "Corre", {
      ...item,
      whatsapp: link,
      url: "https://example.org/club",
    }),
    1,
  );
  assert.equal(
    await saveFinding(db, "one", "Corre", { ...item, whatsapp: link }),
    0,
  );
  const rows = await db`select payload from radar_drafts`;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].payload.whatsappSource, "https://example.org/club");
  assert.equal(rows[0].payload.url, race.website);
  const alt = {
    ...item,
    event: {
      ...race,
      title: race.title.toUpperCase(),
      starts: undefined,
      website: race.website + "#top",
    },
    note: "outra origem",
  };
  assert.equal(await saveFinding(db, "second", "Novo evento", alt), 0);
  const [kept] = await db`select payload from radar_drafts`;
  assert.equal(kept.payload.event.starts, race.starts);
  assert.equal(kept.payload.whatsapp, link);
  assert.match(kept.payload.note, /outra origem/);
  assert.equal(
    await saveFinding(db, "third", "Novo evento", {
      ...item,
      event: { ...race, starts: "2028-01-01T07:00" },
    }),
    1,
  );
  const local = drizzle(pg);
  const state = globalThis as any;
  state.movvaDb = Promise.resolve(
    async (query: any) => (await local.execute(query)).rows,
  );
  t.after(() => {
    delete state.movvaDb;
  });
  const [duplicate] =
    await db`insert into radar_drafts(fingerprint,category,payload) values('fourth','Novo evento',${JSON.stringify(alt)}::jsonb) returning id`;
  const [original] =
    await db`select id from radar_drafts where fingerprint='one'`;
  await mergeDrafts(original.id, duplicate.id);
  await assert.rejects(mergeDrafts(original.id, duplicate.id));
  await db`insert into radar_events(title,city,sport,place,starts,kind) values('Teste','Saquarema','Corrida','Orla','2026-12-19','Prova')`;
  await db`insert into radar_daily_mail(day,snapshot,subject,body) values(${day},'{}','Teste','Teste')`;
  const partial = await radarHealth(day);
  assert.equal(partial.state, "Cobertura parcial");
  const issue = partial.issues[0];
  assert.ok(issue.retry && issue.label === "Teste");
  await db`insert into radar_log(day,task,status,reason) values(${day},${issue.task},'retry','timeout')`;
  await db`insert into radar_tasks(task,done,started) values(${issue.task},true,${day}::date+interval '12 hours')`;
  await db`insert into radar_log(day,task,status) values(${day},${issue.task},'ok')`;
  await db`insert into radar_log(day,task,status,reason) values(${day},'prices','failed','JSON incompleto')`;
  const mail = await dailyHealth(db, day, 1);
  assert.equal(mail.state, "Cobertura parcial");
  assert.match(
    mail.lines.join(" "),
    /Preços · JSON incompleto.*Recuperadas · 1.*Alerta · Teste · timeout/,
  );
  assert.equal(
    healthText(
      [{ task: "cron", title: null, status: "critical", reason: "HTTP 401" }],
      1,
    ).state,
    "Falha crítica",
  );
  await db`delete from radar_log where task='prices'`;
  const done = await radarHealth(day);
  assert.equal(done.state, "Concluído");
  assert.equal(done.issues[0].reason, "timeout");
  assert.ok(!done.issues[0].retry);
  const u = {
    id: "m",
    usage: {
      input_tokens: 1000,
      output_tokens: 200,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
      server_tool_use: { web_search_requests: 2 },
    },
  } as Usage;
  assert.equal(charge(u.usage).micro, 22000);
  process.env.RADAR_DAILY_USD = "0.02";
  const b = await meter(db, day);
  b.check();
  await b.record("test", u);
  await b.record("test", u);
  assert.match(
    (await dailyHealth(db, "2026-12-19", 0)).lines.join(" "),
    /Total estimado de ontem .*0,0220/,
  );
  const resume = await meter(db, day);
  assert.throws(resume.check);
  assert.match(await resume.summary(), /0,0220 hoje · 1 respostas · 2 buscas/);
  assert.doesNotThrow((await meter(db, "2026-12-19")).check);
});

import { retrySearch, SearchError, diagnose } from "./radar-run";
test("Radar · uma nova tentativa, sem repetir erros fatais e sem expor a resposta", async () => {
  let n = 0;
  const reasons: string[] = [];
  const log = async (s: string) => {
    reasons.push(s);
  };
  assert.equal(
    await retrySearch(
      async () => {
        if (!n++) throw new SyntaxError("privado");
        return 42;
      },
      log,
      0,
    ),
    42,
  );
  assert.deepEqual(reasons, ["JSON incompleto"]);
  n = 0;
  await assert.rejects(
    retrySearch(
      async () => {
        n++;
        throw new SearchError("sem fonte");
      },
      log,
      0,
    ),
  );
  assert.equal(n, 2);
  await assert.rejects(
    retrySearch(
      async () => {
        n++;
        throw Error("privado");
      },
      log,
      0,
    ),
  );
  assert.equal(n, 3);
  assert.equal(diagnose(Error("privado")), "Error");
});
