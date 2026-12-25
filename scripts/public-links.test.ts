import test from "node:test";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { ambassadorUrl, challengeUrl, teamUrl } from "../lib/public-links";

test("links públicos usam o domínio oficial e preservam o identificador", () => {
  const origin = "https://movvaaplicativo.com.br";
  assert.equal(challengeUrl("passo"), origin + "/desafio/passo");
  assert.equal(challengeUrl("a/b"), origin + "/desafio/a%2Fb");
  assert.equal(teamUrl("abc"), origin + "/equipes?id=abc");
  assert.equal(ambassadorUrl("A+B&x"), origin + "/?convite=A%2BB%26x");
});

test("a página /app não volta para uma pasta app/app, que na Railway tomou o lugar da home", async () => {
  assert.equal(existsSync("app/app"), false);
  const { default: config } = await import("../next.config");
  assert.deepEqual(await config.rewrites(), [{ source: "/app", destination: "/aplicativo" }, { source: "/m", destination: "/m/index.html" }]);
});
