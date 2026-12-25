import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

function worker(fetch: () => Promise<Response>, stored: Record<string, string> = {}) {
  const on: Record<string, (e: unknown) => void> = {};
  const cache = { put: async () => { throw Error("sem espaço"); } };
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self: { addEventListener: (k: string, f: (e: unknown) => void) => (on[k] = f) },
    location: { origin: "https://site.test" },
    caches: { open: async () => cache, match: async (k: string) => stored[k] },
    setTimeout: (f: () => void) => setTimeout(f, 0),
    fetch, URL, Request, Error, Promise,
  });
  return async (path: string) => {
    let reply: unknown;
    on.fetch({
      request: { method: "GET", mode: "navigate", url: "https://site.test" + path },
      respondWith: (r: unknown) => (reply = r),
      waitUntil: () => {},
    });
    return reply;
  };
}
const flaky = (fails: number) => {
  let n = 0;
  return async () => {
    if (n++ < fails) throw Error("conexão caiu");
    return new Response("app");
  };
};

test("uma queda passageira não vira aviso de falta de conexão", async () => {
  for (const path of ["/m?comunidade=1", "/equipes?id=1"]) {
    const r = (await worker(flaky(2), { "/offline.html": "offline" })(path)) as Response;
    assert.equal(await r.text(), "app");
  }
});
test("sem internet, o app abre pela cópia guardada", async () => {
  const open = worker(flaky(9), { "/m": "guardado", "/offline.html": "offline" });
  assert.equal(await open("/m?comunidade=1"), "guardado");
  assert.equal(await open("/equipes?id=1"), "offline");
});
