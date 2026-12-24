import test from "node:test";
import assert from "node:assert/strict";
import {
  BRASIL,
  eventUf,
  importInfo,
  isRegional,
  stateName,
  stateOptions,
} from "../lib/event-place";

test("estado vem da sigla e cidade sem sigla é do Rio de Janeiro", () => {
  assert.equal(eventUf("Recife (PE)"), "PE");
  assert.equal(eventUf("Rio de Janeiro (RJ)"), "RJ");
  assert.equal(eventUf("Arraial do Cabo e Cabo Frio"), "RJ");
  assert.equal(eventUf("Lugar (XX)"), "RJ");
  assert.equal(isRegional("Araruama"), true);
  assert.equal(isRegional("Rio de Janeiro (RJ)"), false);
  assert.equal(stateName(BRASIL), "Brasil todo");
});
test("lista de estados conta provas e mantém o escolhido", () => {
  const events = ["Araruama", "Niterói (RJ)", "Recife (PE)"].map((city) => ({ city }));
  assert.deepEqual(stateOptions(events, "AC"), [
    [BRASIL, 3], ["AC", 0], ["PE", 1], ["RJ", 2],
  ]);
  assert.deepEqual(stateOptions([], BRASIL), [[BRASIL, 0]]);
});
test("importação marca hora desconhecida e poupa a IA fora da região", () => {
  assert.deepEqual(importInfo({ city: "Recife (PE)", starts: "2027-01-10T00:00" }), { unknown: true, noHighlight: true });
  assert.deepEqual(importInfo({ city: "Araruama", starts: "2027-01-10T07:00" }, "Percurso na orla"), { highlight: "Percurso na orla", highlightAi: true });
});
