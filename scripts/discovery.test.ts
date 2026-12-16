import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { candidate } from "../lib/discovery";
import { linkKey } from "../lib/agent";
import { stage } from "../lib/races";

test("O agente precisa de fonte encontrada e data válida, e não recadastra a prova", () => {
  const e = {
    title: "Corrida da Enseada",
    city: "Araruama",
    website: "https://example.org/race",
    starts: "2027-02-07T06:00",
    price: "70,90",
    sport: "Corrida",
    kind: "Prova",
    place: "Orla",
    organizer: "Grupo",
    details: "5 km",
    registration: "Inscrições abertas",
  };
  const day = "2026-12-15",
    links = new Map([[linkKey(e.website), e.website]]);
  const found = candidate(e, day, links, []);
  assert.ok(found && "price" in found.event);
  assert.equal(found.event.price, 7090);
  assert.equal(candidate(e, day, new Map(), []), undefined);
  assert.equal(
    candidate({ ...e, starts: "2027-02-30" }, day, links, []),
    undefined,
  );
  const known = { ...e, id: "1", website: e.website + "/?utm_source=social" };
  assert.equal(candidate(e, day, links, [known]), undefined);
  assert.equal(
    candidate({ ...e, change: "Novo preço" }, day, links, [known])?.target,
    "1",
  );
  assert.equal(
    candidate(e, day, links, [
      { ...known, website: "", title: "CORRIDA DA ENSEADA!" },
    ]),
    undefined,
  );
});
test("Conciliação dos registros da Região dos Lagos", () => {
  const rows: any[] = JSON.parse(
    readFileSync("scripts/lagos-20261215.json", "utf8"),
  );
  assert.equal(new Set(rows.map((r) => r.title + r.starts)).size, 116);
  assert.equal(rows.filter((r) => r.info.proof).length, 96);
  assert.equal(rows.flatMap((r) => r.info.kits ?? []).length, 61);
  assert.equal(
    new Set(rows.map((r) => r.info.profile?.name).filter(Boolean)).size,
    27,
  );
  const notes = rows.flatMap((r) => r.info.reports ?? []);
  assert.equal(
    notes.filter((n) => !n.url && n.origin.includes("WhatsApp")).length,
    7,
  );
  assert.equal(notes.filter((n) => n.url?.startsWith("https://")).length, 47);
  for (const row of rows.filter(
    (r) => r.info.deadline && r.registration === "Inscrições abertas",
  ))
    assert.equal(
      stage(row, "2027-03-20T00:00") === "Inscrições abertas",
      false,
    );
});
