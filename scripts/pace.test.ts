import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Feedback, { type Evidence } from "../app/Feedback";
import type { EventItem } from "../lib/shared";

test("Pace • atualização única por edição, fontes preservadas e assuntos agrupados", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec(readFileSync("schema.sql", "utf8"));
  const sql = readFileSync("scripts/pace-20261220.sql", "utf8");
  const original = {
    distance: "10 km",
    reports: [
      {
        type: "Negativo",
        topic: "Hidratação",
        origin: "Grupo de WhatsApp",
        text: "Relato anterior",
      },
      {
        type: "Atenção",
        topic: "Resposta da organização",
        origin: "Instagram",
        text: "Resposta anterior",
      },
    ],
  };
  for (const day of ["2026-12-13", "2025-12-13"]) {
    await pg.query(
      "insert into radar_events(title,city,sport,place,starts,kind,organizer,info) values ('Pace Run Experience','Saquarema','Corrida','Centro',$1,'Prova','Solix Eventos',$2)",
      [day, JSON.stringify(original)],
    );
  }
  await pg.exec(sql);
  await pg.exec(sql);
  const { rows } = await pg.query<{ info: Evidence & { distance: string } }>(
    "select info from radar_events order by starts desc",
  );
  assert.deepEqual(rows[1].info, original);
  const info = rows[0].info;
  assert.equal(info.distance, original.distance);
  assert.equal(info.reports.length, 12);
  assert.deepEqual(info.reports.slice(-2), original.reports);
  const event: EventItem = {
    id: "test",
    city: "Saquarema",
    place: "",
    sport: "Corrida",
    details: "",
    organizer: "Solix Eventos",
    sample: false,
    price: null,
    website: "",
    registration: "A confirmar",
    opens: null,
    closes: null,
    ends: null,
    checked: "2026-12-20",
    kind: "Prova",
    title: "Pace Run Experience",
    starts: "2026-12-13T00:00",
    feedback: [],
  };
  const render = (scope: Evidence["scope"]) =>
    renderToStaticMarkup(
      createElement(Feedback, {
        event,
        evidence: { ...info, scope, title: event.title, day: "2026-12-13" },
      }),
    );
  const page = render("current");
  assert.equal(page.split("<summary>Hidratação</summary>").length, 2);
  assert.match(page, /Ver análise detalhada.*Dg5M-YhRxE2.*Resposta anterior/s);
  assert.ok(page.indexOf(info.summary!) < page.indexOf("<details"));
  const other = render("organizer");
  assert.match(other, /Outra prova da organizadora/);
  assert.ok(other.indexOf(info.summary!) > other.indexOf("<details"));
});
