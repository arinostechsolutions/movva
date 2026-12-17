import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Challenges from "../app/Challenges";
import { goals } from "../lib/goals";
import type { Data } from "../lib/shared";

test("Desafios e Clube exibem os patrocinados antes das metas pessoais", () => {
  const slots = ["a", "b"].map((id, ticket) => ({
    id,
    ticket,
    sponsor: id,
    title: id,
    benefit: "15% de desconto",
  }));
  function cards(club: boolean, campaigns = slots) {
    const data = {
      day: "2026-12-16",
      name: "Atleta",
      slots: campaigns,
      partners: [{ id: "a", name: "Loja", founder: true }, { id: "b", name: "Outra" }],
      personal: [{ slug: goals[0].id, count: 0 }],
    } as unknown as Data;
    const page = renderToStaticMarkup(
      createElement(Challenges, {
        club,
        data,
        refresh: async () => {},
        login: () => {},
        go: () => {},
      }),
    );
    assert.equal(page.match(/alt="Parceiro Fundador"/g)?.length ?? 0, campaigns.length ? 1 : 0);
    assert.equal(page.match(/aria-expanded="true"/g)?.length ?? 0, campaigns.length);
    assert.ok(!page.includes('class="brandLine"><span>'));
    return Array.from(page.matchAll(/id="desafio-([^"]+)"/g), (m) => m[1]);
  }
  const ids = goals.map((g) => g.id);
  assert.deepEqual(cards(false), ["a", "b", ...ids]);
  assert.deepEqual(cards(true), ["a", "b", ids[0]]);
  assert.deepEqual(cards(false, []), ids);
});
