import test from "node:test";
import assert from "node:assert/strict";
import { changes, deliver } from "./radar-report";
import postgres from "postgres";
import { withRadarOrm } from "./radar-db";

test("enriquecimento mantém o JSON de rascunhos e relatórios no cliente nativo", async () => {
  const url = "postgres://localhost/test";
  const db = postgres(url);
  try {
    await withRadarOrm(url, async () => {
      const encode = db.options.serializers[3802];
      for (const value of [{ title: "Prova" }, [{ id: 1 }]]) {
        assert.equal(encode(value), JSON.stringify(value));
      }
    });
  } finally {
    await db.end();
  }
});
const e = {
  id: "1",
  title: "Corrida",
  starts: "2026-12-20",
  price: 0,
  city: "Saquarema",
  kind: "Prova",
  registration: "Aberta",
  organizer: "",
  kits: "",
  pickup: "",
  summary: "",
  details: "",
  coverage: "",
  reports: 0,
};
test("primeiro relatório não anuncia a base inteira como novidade", () =>
  assert.match(changes(null, [e])[0], /Primeiro/));
test("varredura identifica inclusões, mudanças e saídas", () => {
  assert.deepEqual(changes([e], [e]), []);
  const d = changes(
    [e, { ...e, id: "2" }],
    [
      { ...e, price: 9500, summary: "nova" },
      { ...e, id: "3" },
    ],
  );
  assert.equal(d.length, 3);
  assert.match(d[0], /95,00.*síntese/);
  assert.match(d[1], /^\+/);
  assert.match(d[2], /Saiu/);
});
test("destino fixo e chave diária no Resend", async (t) => {
  const old = process.env;
  process.env = {
    ...old,
    RESEND_FROM_EMAIL: "local@example.org",
    RESEND_API_KEY: "test",
    RADAR_REPORT_TO: "local@example.org",
  };
  t.after(() => {
    process.env = old;
  });
  t.mock.method(globalThis, "fetch", async (_: unknown, o: RequestInit) => {
    assert.equal(
      new Headers(o.headers).get("Idempotency-Key"),
      "movva-radar-2026-12-16",
    );
    assert.deepEqual(JSON.parse(String(o.body)).to, ["local@example.org"]);
    return Response.json({ id: "accepted" });
  });
  assert.equal(await deliver("2026-12-16", "test", "test"), "accepted");
});
