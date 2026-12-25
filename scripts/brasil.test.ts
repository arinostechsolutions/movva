import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { importBrasil } from "./brasil";
import { eventUf } from "../lib/event-place";

test("carga do Brasil roda uma vez, preserva as provas atuais e não repete", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec(readFileSync("schema.sql", "utf8"));
  const run = async (s: TemplateStringsArray, ...v: unknown[]) =>
    (await pg.query(s.reduce((a, x, i) => a + "$" + i + x), v)).rows;
  const tx: any = Object.assign(run, { json: (v: unknown) => JSON.stringify(v) });
  const list = JSON.parse(readFileSync("scripts/brasil-20261224.json", "utf8"));
  assert.equal(list.length, 317);
  const more = JSON.parse(readFileSync("scripts/brasil-20261225.json", "utf8"));
  const key = (e: any) => [e.title.toLowerCase(), e.city, e.starts.slice(0, 10)].join("|");
  assert.equal(new Set([...list, ...more].map(key)).size, list.length + more.length);
  assert.ok(more.every((e: any) => e.starts >= "2026-12-26" && e.starts < "2028" && e.title.length <= 100 && (/^https:/.test(e.website) || e.details.includes("Link de inscrição não confirmado"))));
  // Uma prova já cadastrada, revisada no painel, com o mesmo nome e data.
  const kept = { title: list[0].title.toUpperCase(), starts: list[0].starts.replace("T00:00", "T07:30") };
  await tx`insert into radar_events(title,city,sport,place,starts,kind,price) values(${kept.title},${list[0].city},'Corrida','Orla',${kept.starts},'Prova',5000)`;

  assert.equal(await importBrasil(tx), 316 + more.length);
  // Prova já publicada com link sem confirmação perde o link uma vez só.
  const loose = more.filter((e: any) => !e.website);
  assert.equal(loose.length, 11);
  await tx`update radar_events set website='https://exemplo.com.br/x',details='antigo' where title=${loose[0].title}`;
  await tx`insert into radar_events(title,city,sport,place,starts,kind,info) values('Antiga','Araruama','Corrida','Orla','2026-11-08','Prova','{"source":"CorridasBR, nov/2026","proof":"Pago"}')`;
  await tx`delete from radar_imports where batch='brasil-20261225-links'`;
  assert.equal(await importBrasil(tx), 0);
  const [fixed]: any[] = await tx`select website,details from radar_events where title=${loose[0].title}`;
  assert.deepEqual([fixed.website, fixed.details], ["", loose[0].details]);
  const [past]: any[] = await tx`delete from radar_events where title='Antiga' returning info`;
  assert.deepEqual(past.info, { proof: "Pago" });
  // Carregada duas vezes acima, entra uma vez só.
  const held: any[] = await tx`delete from radar_events where info->>'batch' like 'avaliar-%' returning title`;
  assert.equal(held.length, 1);
  const rows: any[] = await tx`select *,to_char(starts,'YYYY-MM-DD"T"HH24:MI') at from radar_events order by starts`;
  assert.equal(rows.length, 317 + more.length);
  const own = rows.find((r) => r.title === kept.title);
  assert.equal(own.price, 5000);
  assert.equal(own.at, kept.starts);
  const added = rows.filter((r) => r.info.batch === "brasil-20261224");
  assert.equal(added.length, 316);
  assert.ok(added.every((r) => r.info.unknown && r.registration === "A confirmar" && r.price === null && !r.sample && (/^https:/.test(r.website) || r.details.includes("Link de inscrição não confirmado"))));
  assert.ok(new Set(added.map((r) => eventUf(r.city))).size >= 23);
  const timed = rows.filter((r) => r.info.batch === "brasil-20261225" && !r.info.unknown);
  assert.ok(timed.length > 500 && timed.every((r) => !r.at.endsWith("T00:00")));
  assert.ok(list.every((e: any) => e.starts >= "2026-12-25" && e.title && e.city));
});
