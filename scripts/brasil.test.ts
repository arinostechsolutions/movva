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
  // Uma prova já cadastrada, revisada no painel, com o mesmo nome e data.
  const kept = { title: list[0].title.toUpperCase(), starts: list[0].starts.replace("T00:00", "T07:30") };
  await tx`insert into radar_events(title,city,sport,place,starts,kind,price) values(${kept.title},'Araruama','Corrida','Orla',${kept.starts},'Prova',5000)`;

  assert.equal(await importBrasil(tx), 316);
  assert.equal(await importBrasil(tx), 0);
  const rows: any[] = await tx`select *,to_char(starts,'YYYY-MM-DD"T"HH24:MI') at from radar_events order by starts`;
  assert.equal(rows.length, 317);
  const own = rows.find((r) => r.title === kept.title);
  assert.equal(own.price, 5000);
  assert.equal(own.at, kept.starts);
  const added = rows.filter((r) => r.info.batch === "brasil-20261224");
  assert.equal(added.length, 316);
  assert.ok(added.every((r) => r.info.unknown && r.registration === "A confirmar" && r.price === null && !r.sample && /^https:/.test(r.website)));
  assert.ok(new Set(added.map((r) => eventUf(r.city))).size >= 23);
  assert.ok(list.every((e: any) => e.starts >= "2026-12-25" && e.title && e.city));
});
