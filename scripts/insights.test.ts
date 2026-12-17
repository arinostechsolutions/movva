import test from "node:test";
import assert from "node:assert/strict";
import { verifyInsight, enrichRaces } from "../lib/insights";
import { drizzle } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
const base = {
  tipo: "Inclusão",
  frase: "Desconto de 20% para pessoas com deficiência",
  circuito: null,
  etapa: null,
  contexto: null,
} as const;
test("preserva condições e rejeita informações não documentadas", () => {
  const full = base.frase + ", sem acumular descontos.";
  assert.equal(verifyInsight(base, full).highlight, full);
  assert.equal(
    verifyInsight(base, "Kit com camisa e medalha.").highlight,
    undefined,
  );
  assert.equal(
    verifyInsight(
      { ...base, frase: "Inscrições imperdíveis!" },
      "Inscrições imperdíveis!",
    ).highlight,
    undefined,
  );
});
test("etapa e contexto exigem evidência da própria prova", () => {
  const r = verifyInsight(
    {
      ...base,
      circuito: "Circuito Popular",
      etapa: "Centro",
      contexto: "Cinco etapas.",
    },
    "Circuito Popular, etapa Morro Grande. Cinco etapas.",
  );
  assert.deepEqual(r.circuit, {
    name: "Circuito Popular",
    stage: undefined,
    context: "Cinco etapas.",
  });
  assert.equal(r.highlight, undefined);
});
test("a leitura diária respeita edição manual e exclusão pelo painel", async () => {
  const pg = new PGlite();
  try {
    await pg.exec(`create table radar_events(id text, title text, website text, details text, starts timestamp, kind text default 'Prova', registration text default '',sample boolean default false,info jsonb);
 insert into radar_events(id,starts,info) values ('1','2027-01-01','{"highlight":"Manual"}'),('2','2027-01-02','{"noHighlight":true}')`);
    const orm = drizzle(pg);
    assert.deepEqual(
      await enrichRaces(async (s) => (await orm.execute(s)).rows, "2026-12-16"),
      { checked: 0, found: 0, failed: 0 },
    );
  } finally {
    await pg.close();
  }
});
test("série com nome próprio sem a palavra circuito e etapa explícita", () => {
  const r = verifyInsight(
    { ...base, frase: null },
    "Night Run Music, etapa Pagode",
  );
  assert.equal(r.circuit?.name, "Night Run Music");
  assert.equal(r.circuit?.stage, "Pagode");
});
test("inclusão não aparece como percurso ou causa social", () => {
  const frase = "Arena às 6h e largada PCD às 7h10.";
  assert.equal(
    verifyInsight({ ...base, tipo: "Causa social", frase }, frase)
      .highlightType,
    "Inclusão",
  );
});
