import test from "node:test";
import assert from "node:assert/strict";
import { verdict } from "./verdict.mjs";

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
test("Aprovação exige execução completa e saída normal", () => {
  const stdout =
    "# tests 1\n# pass 1\n# fail 0\n# skipped 0\n# todo 0\n# cancelled 0\n";
  const result = (out, status = 0) => verdict({ stdout: out, status }).status;
  assert.equal(result(stdout), "passed");
  for (const invalid of [
    "",
    stdout + stdout,
    stdout.replaceAll("1", "0"),
    stdout.replace("skipped 0", "skipped 1"),
    stdout.replace("todo 0", "todo 1"),
    stdout.replace("cancelled 0", "cancelled 1"),
    stdout.slice(0, -5),
  ])
    assert.equal(result(invalid), "incomplete");
  assert.equal(result(stdout, 1), "failed");
  assert.equal(result(stdout, null), "failed");
});
test("Proteções de rede e recusa de alvo configurável", () => {
  const guard = fileURLToPath(new URL("guard.cjs", import.meta.url));
  const env = {
    NODE_ENV: "test",
    ...(process.platform === "win32"
      ? { SystemRoot: process.env.SystemRoot }
      : {}),
  };
  const run = (script, extra = {}) =>
    spawnSync(process.execPath, ["--require", guard, "-e", script], {
      env: { ...env, ...extra },
      encoding: "utf8",
    });
  // No endpoint even if the guard regresses.
  const check = run(`const assert=require("node:assert/strict");
 assert.throws(()=>new (require("node:net").Socket)().connect(),/Rede desativada/);
 assert.throws(()=>fetch(),/Rede desativada/);`);
  assert.equal(check.status, 0, check.stderr);
  assert.match(
    run("", { DATABASE_URL: "synthetic" }).stderr,
    /Ambiente de teste inválido/,
  );
  const invalid = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL("run.mjs", import.meta.url)),
      "carga",
      "--url=https://qa.invalid",
    ],
    { env, encoding: "utf8" },
  );
  assert.match(invalid.stderr, /Uso: npm run qa/);
});
