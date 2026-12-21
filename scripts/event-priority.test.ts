import test from "node:test";
import assert from "node:assert/strict";
import { priority } from "../lib/event-priority";
import { labels, screens } from "../lib/metrics";

const events = [
  { city: "Araruama", sport: "Corrida" },
  { city: "Saquarema", sport: "Surf" },
  { city: "Saquarema", sport: "Corrida" },
  { city: "Cabo Frio", sport: "Trilha" },
];
test("Radar prioriza cidade e múltiplos interesses sem excluir eventos", () => {
  const score = (e: (typeof events)[number]) =>
    priority(e, "Saquarema", ["Corrida", "Trilha"]);
  assert.deepEqual(
    [...events].sort((a, b) => score(b) - score(a)),
    [events[2], events[1], events[0], events[3]],
  );
  assert.ok(events.every((e) => priority(e, undefined, []) === 0));
});
test("Navegação mantém os índices históricos das métricas", () => {
  assert.deepEqual(
    screens.map((k) => labels[k]),
    ["Radar", "Desafios", "Perfil e benefícios", "Eventos", "Comunidade"],
  );
});
test("Radar e Eventos reconhecem os dois nomes de Búzios", () => {
  const race = { city: "Búzios", sport: "Corrida" };
  assert.equal(priority(race, "Armação dos Búzios", []), 2);
  assert.equal(priority(race, "Cabo Frio", []), 0);
});
