import test from "node:test";
import assert from "node:assert/strict";
import { official, instagram, proposal, fromTags } from "./visits";
import { territory } from "../lib/territory";
import { qualify } from "./agent-plan";
import { linkKey } from "../lib/agent";
test("Visita: canais só da fonte, unidade e proposta por segmento", async () => {
  delete process.env.DATABASE_URL;
  assert.equal(instagram("https://instagram.com/p/"), undefined);
  assert.equal(instagram("https://example.org/instagram.com/fake"), undefined);
  assert.equal(official("Outra loja").phone, undefined);
  const page = official(
    'Shopping Jaci Marchon Araruama <a href="tel:+552200000000"> <a href="https://instagram.com/teste">',
  );
  assert.equal(page.phone, undefined);
  assert.equal(page.profile, "https://www.instagram.com/teste/");
  const p = (
    await territory({
      mode: "place",
      pin: { lat: -22.87, lng: -42.34 },
      name: "Loja teste",
      category: "Ciclismo",
    })
  ).places[0];
  assert.deepEqual(fromTags(p, { name: "Outro" }), {});
  assert.match(proposal(p), /revisão da bicicleta/);
  const lead = {
    area: "Parceria",
    title: "Loja teste · Araruama",
    url: "https://example.org",
    instagram: "https://instagram.com/naoverificado",
    points: [1, 1, 1, 1],
    draft: "Teste",
    evidence: "Teste",
    gap: "Teste",
    next: "Teste",
  };
  assert.equal(
    qualify([lead], new Map([[linkKey(lead.url), lead.url]]), [])[0].instagram,
    undefined,
  );
});
