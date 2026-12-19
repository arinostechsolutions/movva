import { test } from "node:test";
import assert from "node:assert/strict";
import { originGroup } from "../lib/metrics";
import { batch } from "../lib/metric-store";
test("origem usa só grupos conhecidos", () => {
  assert.equal(originGroup("instagram", "", "localhost"), "instagram");
  assert.equal(
    originGroup(null, "https://l.instagram.com/?private=1", "localhost"),
    "instagram",
  );
  assert.equal(
    originGroup(null, "https://notinstagram.com", "localhost"),
    "external",
  );
  assert.equal(originGroup("texto livre", "", "localhost"), "direct");
});
test("métricas só aceitam ações previstas em lotes limitados", () => {
  assert.deepEqual(batch.parse(["race", "race", "city"]), [
    "race",
    "race",
    "city",
  ]);
  for (const invalid of [
    [],
    ["email"],
    ["__proto__"],
    [{ search: "texto" }],
    Array(31).fill("events"),
  ])
    assert.equal(batch.safeParse(invalid).success, false);
});

test("Funil aceita apenas etapas fixas, sem valores dos campos", () => {
  assert.ok(
    batch.safeParse([
      "funnelVisit",
      "funnelOpen",
      "funnelStart",
      "funnelSend",
      "funnelDone",
      "funnelConfirm",
    ]).success,
  );
  assert.equal(batch.safeParse(["funnelEmail:conteudo"]).success, false);
});
