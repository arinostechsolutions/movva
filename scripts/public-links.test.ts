import test from "node:test";
import assert from "node:assert/strict";
import { ambassadorUrl, challengeUrl, teamUrl } from "../lib/public-links";

test("links públicos usam o domínio oficial e preservam o identificador", () => {
  const origin = "https://movvaaplicativo.com.br";
  assert.equal(challengeUrl("passo"), origin + "/desafio/passo");
  assert.equal(challengeUrl("a/b"), origin + "/desafio/a%2Fb");
  assert.equal(teamUrl("abc"), origin + "/equipes?id=abc");
  assert.equal(ambassadorUrl("A+B&x"), origin + "/embaixadores?perfil=A%2BB%26x");
});
