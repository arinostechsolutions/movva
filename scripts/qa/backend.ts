import test from "node:test";
import assert from "node:assert/strict";
import { catalog } from "./fixture";

test("Eventos: rejeita parâmetros inválidos, filtra conteúdo interno e revalida o catálogo", async (t) => {
  const get = await catalog(t);
  for (const query of [
    "scope=item&id=x",
    "scope=past&cursor=x",
    "scope=unknown",
  ])
    assert.equal((await get(query)).status, 400);
  const response = await get();
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.items.length, 24);
  assert.ok(!JSON.stringify(body).includes("QA_PRIVATE"));
  assert.ok(
    body.items.every((event: { info: object }) => !("reports" in event.info)),
  );
  const tag = response.headers.get("etag");
  assert.ok(tag);
  const cached = await get(undefined, tag);
  assert.equal(cached.status, 304);
  assert.equal(await cached.text(), "");
  assert.equal((await get("scope=past", tag)).status, 200);
});
