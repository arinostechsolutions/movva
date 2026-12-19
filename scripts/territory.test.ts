import test from "node:test";
import assert from "node:assert/strict";
import { inside, territory, targets, joinResearch } from "../lib/territory";
import { cells } from "./atlas";
test("Araruama: sede virtual, mapa, etapas e pausa", async () => {
  delete process.env.DATABASE_URL;
  assert.equal(cells[0], "6265/9261");
  const pin = { lat: -22.87, lng: -42.34 };
  assert.ok(inside(pin.lat, pin.lng));
  await assert.rejects(territory({ mode: "office", pin: { lat: 0, lng: 0 } }));
  const place = { mode: "place", pin, name: "Café fictício", category: "Café" };
  const data = await territory(place);
  await assert.rejects(territory(place));
  assert.equal(data.places.length, 1);
  assert.ok(await targets("2026-12-19"));
  const lead = {
    area: "Parceria" as const,
    title: "Cafe ficticio · Araruama",
    url: "https://example.org",
    evidence: "atividade local",
    draft: "teste",
    points: [1, 1, 1, 1],
    next: "Checar",
    gap: "Horário",
  };
  assert.equal(joinResearch(data.places, [lead], [], {}).unmapped.length, 0);
  assert.equal(
    joinResearch(data.places.concat(data.places), [lead], [], {}).unmapped
      .length,
    1,
  );
  await territory({ mode: "stage", id: data.places[0].id, stage: "Arquivado" });
  assert.equal(await targets("2026-12-19"), "");
  assert.deepEqual(
    (await territory({ mode: "office", pin })).headquarters,
    pin,
  );
});
