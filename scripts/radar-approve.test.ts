import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import type postgres from "postgres";
import { approve } from "./radar-approve";
import { report } from "./radar-report";
import { economy, schedule } from "./radar-plan";
import { dateAdd } from "../lib/shared";
import { meter } from "./radar-cost";

const day = "2026-12-20";
const event = {
  title: "Corrida Teste",
  city: "Saquarema",
  kind: "Prova",
  sport: "Corrida",
  starts: "2026-12-22T07:00",
  place: "Orla",
  website: "https://www.sympla.com.br/evento/teste/123",
  registration: "Inscrições abertas",
  organizer: "Equipe",
  price: 1000,
};
test("Plano econômico mantém descoberta, prioriza amanhã e roda todas as frentes", () => {
  const all = new Set<string>();
  for (let i = 0; i < 15; i++) {
    const d = dateAdd(day, i);
    const jobs = schedule(
      d,
      [1, 2, 3, 4].map((n) => ({
        ...event,
        id: String(n),
        starts: dateAdd(d, n),
      })),
    );
    const plan = economy(d, jobs);
    assert.equal(
      plan.jobs.reduce((s, j) => s + j.max, 0),
      5,
    );
    assert.ok(plan.jobs.some((j) => j.key === "alert:1"));
    assert.ok(plan.jobs.some((j) => j.key === "discover"));
    plan.jobs.forEach((j) => all.add(j.key));
    all.add(plan.zone >= 0 ? "zone" + plan.zone : "social" + plan.social);
  }
  assert.equal([...all].filter((k) => k.startsWith("platform:")).length, 9);
  for (const key of [
    "prices",
    "circuits",
    "local",
    "organizers",
    "social-events",
    "zone0",
    "zone1",
    "zone2",
    "social0",
    "social1",
  ])
    assert.ok(all.has(key), key);
});
test("Radar confirma a fonte, evita duplicação, explica pendências e envia só um relatório simulado", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec(readFileSync("schema.sql", "utf8"));
  function adapter(client: Pick<PGlite, "query">): postgres.Sql {
    return Object.assign(
      async (parts: TemplateStringsArray, ...values: unknown[]) => {
        const sql = parts.reduce((s, p, i) => s + (i ? "$" + i : "") + p, "");
        return (await client.query(sql, values)).rows;
      },
      {
        json: JSON.stringify,
        begin: async (fn: (sql: postgres.Sql) => Promise<void>) =>
          pg.transaction((tx) => fn(adapter(tx))),
      },
    ) as unknown as postgres.Sql;
  }
  const db = adapter(pg);
  const old = process.env;
  process.env = {
    ...old,
    RESEND_API_KEY: "test",
    RESEND_FROM_EMAIL: "test@example.org",
    RADAR_REPORT_TO: "test@example.org",
  };
  delete process.env.RADAR_DAILY_USD;
  t.after(() => {
    process.env = old;
  });
  await db`insert into radar_usage(response_id,day,task,input_tokens,output_tokens,searches,cache_write,cache_read,micro_usd) values('t',${day},'alert',1,1,1,0,0,180000)`;
  assert.throws((await meter(db, day)).check, /Limite diário/);
  for (const id of [
    "dup",
    "ok",
    "paulista",
    "old",
    "cancel",
    "bad",
    "wa",
    "empty",
    "failed",
    "manual",
  ]) {
    const website =
      id === "bad"
        ? "https://www.sympla.com.br.example.org/123"
        : event.website + id;
    const data = {
      event: {
        ...event,
        website,
        title:
          id === "dup"
            ? event.title
            : event.title + (id === "ok" ? "" : " " + id),
      },
      url: website,
      whatsapp: id === "wa" ? "https://wa.me/invalid" : undefined,
    };
    await db`insert into radar_drafts(fingerprint,category,payload) values(${id},${id === "manual" ? "Síntese" : "Novo evento"},${db.json(data)}::jsonb)`;
  }
  const read = async (url: string) => {
    const id = url.split("123")[1];
    assert.ok(!["wa", "manual", "bad"].includes(id));
    if (id === "failed") throw Error();
    if (id === "empty") return "";
    return (
      '<script type="application/ld+json">' +
      JSON.stringify({
        "@type": "SportsEvent",
        name: event.title + (["dup", "ok"].includes(id) ? "" : " " + id),
        startDate: id === "old" ? "2025-12-22T07:00" : "2026-12-22T10:00:00Z",
        eventStatus: id === "cancel" ? "EventCancelled" : "EventScheduled",
        location: {
          name: "Orla",
          address: {
            addressRegion: id === "paulista" ? "SP" : "RJ",
            addressLocality: event.city,
          },
        },
      }) +
      "</script>"
    );
  };
  assert.equal(await approve(db, day, read), 1);
  assert.equal(await approve(db, day, read), 0);
  const rows = await db`select * from radar_events`;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].price, null);
  assert.equal(rows[0].registration, "A confirmar");
  let sent = 0,
    text = "";
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "https://api.resend.com/emails");
    text = JSON.parse(String(init.body)).text;
    sent++;
    return Response.json({ id: "simulated" });
  });
  await report(db, day, 0, 0);
  await report(db, day, 0, 0);
  for (const phrase of [
    "PUBLICADOS AUTOMATICAMENTE · 1",
    rows[0].id,
    "PENDENTES · 9",
    "duplicidade",
    "Município",
    "ano da edição",
    "Situação",
    "lista validada",
    "WhatsApp",
    "dados estruturados",
    "indisponível",
    "Revisar opiniões",
  ])
    assert.ok(text.includes(phrase), phrase);
  assert.equal(sent, 1);
});
