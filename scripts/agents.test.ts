import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { q } from "../lib/db";
import { due, duplicate, qualify } from "./agent-plan";
import { tick, brief } from "./agent-runner";
import { notion } from "./agent-notion";
import { clockRJ } from "../lib/races";

test("Agentes usam a data do Rio e recuperam rotinas do dia", () => {
  assert.deepEqual(due(clockRJ(new Date("2026-12-21T10:44Z"))), []);
  assert.deepEqual(due("2026-12-21T07:45"), ["Pesquisa"]);
  assert.deepEqual(due("2026-12-20T10:30"), ["Pesquisa", "Resultados"]);
  assert.equal(due("2026-12-21T09:30").length, 3);
});
const url = "https://example.org/team";
const lead = {
  title: "Equipe Ágil · Araruama",
  area: "Comunidade",
  url,
  evidence: "Local",
  gap: "Confirmar",
  next: "Avaliar",
  draft: "Olá equipe",
  points: [1, 0, 0, 1],
};
test("Fontes não encontradas, contatos e duplicatas são descartados", () => {
  const list = qualify(
    [
      lead,
      lead,
      { ...lead, title: "Outro", url: "https://example.org/fake" },
      { ...lead, draft: "(22) 99999-9999" },
    ],
    new Map([[url, url]]),
    [],
  );
  assert.equal(list.length, 1);
  assert.ok(duplicate(lead, { title: "Equipe Agil", url: "" }));
  assert.equal(
    qualify([{ ...lead, draft: "(22) 99999-9999" }], new Map([[url, url]]), [])
      .length,
    0,
  );
});
test("Falha no Notion não repete email ou geração. Entregas sobrevivem à reinicialização", async () => {
  delete process.env.DATABASE_URL;
  let builds = 0,
    emails = 0,
    syncs = 0;
  const io = {
    async build() {
      builds++;
      return { body: "Texto", priority: "Ação", partial: false };
    },
    async email() {
      emails++;
      return "ok";
    },
  };
  const time = "2026-12-21T09:30";
  await tick(time, io);
  await tick(time, io);
  assert.deepEqual([builds, emails], [3, 2]);
  await tick(time, {
    ...io,
    async sync() {
      throw Error("offline");
    },
  });
  await q(sql`update growth_jobs set retry_at=now()`);
  const online = {
    ...io,
    async sync() {
      syncs++;
    },
  };
  await tick(time, online);
  await tick(time, online);
  assert.deepEqual([builds, emails, syncs], [3, 2, 3]);
  const bodies: string[] = [];
  await tick("2026-12-22T08:30", {
    ...io,
    async email(key, _, body) {
      bodies.push(key + body);
      throw Error("offline");
    },
  });
  await q(sql`update growth_jobs set retry_at=now()`);
  await tick("2026-12-22T08:30", {
    ...io,
    async email(key, _, body) {
      bodies.push(key + body);
      return "ok";
    },
  });
  assert.equal(bodies.length, 2);
  assert.equal(bodies[0], bodies[1]);
  assert.equal(builds, 5);
});
test("Notion preserva edição e oportunidade existentes", async () => {
  const calls: string[] = [];
  const client = notion(
    {
      ...process.env,
      NOTION_TOKEN: "teste",
      NOTION_ACTIONS_ID: "fila",
      NOTION_DIARY_ID: "diario",
    },
    async (u) => {
      calls.push(String(u));
      return Response.json({
        results: [
          {
            properties: {
              Oportunidade: { title: [{ plain_text: lead.title }] },
              Etapa: { select: { name: "Encerrado" } },
              Fonte: { url },
              Revisão: {},
            },
          },
        ],
      });
    },
  );
  await client!.sync("2026-12-17", "Pesquisa", {
    leads: qualify([lead], new Map([[url, url]]), []),
    priority: "Ver",
    body: "Pesquisa",
    partial: false,
  });
  assert.equal(calls.length, 2);
  assert.ok(calls.every((u) => u.endsWith("/query")));
});
test("Campanha diária, indicadores e revisão semanal sem chamadas externas", async () => {
  delete process.env.DATABASE_URL;
  const day = "2026-12-28";
  const item = await brief(day, "Pesquisa", 1, async () => ({
    count: 2,
    leads: [],
    partial: false,
  }));
  assert.match(item.body, /Story/);
  const report = await brief(day, "Resultados", 1);
  assert.equal(report.numbers?.Cadastros, 0);
  assert.match(report.body,/MOVVA 1000/);
  assert.equal(report.numbers?.Movvers,0);
  const weekly = await brief(day, "Revisão semanal", 1);
  assert.match(weekly.body, /Experimento/);
});
test("Notion grava as duas bases e envia somente o texto dos rascunhos", async () => {
  const writes: any[] = [];
  const store = notion(
    {
      ...process.env,
      NOTION_TOKEN: "test",
      NOTION_ACTIONS_ID: "fila",
      NOTION_DIARY_ID: "diario",
    },
    async (url, init) => {
      if (String(url).endsWith("/pages"))
        writes.push(JSON.parse(String(init?.body)));
      return Response.json({ results: [] });
    },
  );
  await store!.sync("2026-12-18", "Pesquisa", {
    body: "Resumo",
    priority: "Ler",
    partial: false,
    leads: qualify([lead], new Map([[url, url]]), []),
  });
  assert.deepEqual(
    writes.map((w) => w.parent.data_source_id),
    ["fila", "diario"],
  );
  assert.equal(writes[0].properties.Etapa.select.name, "Avaliar");
  assert.equal(writes[1].properties.Dia.date.start, "2026-12-18");
});
