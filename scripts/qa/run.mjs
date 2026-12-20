import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { verdict } from "./verdict.mjs";

const suites = new Map([
  ["ui", ["qa/ui.tsx"]],
  ["ux", ["first-step.test.ts", "agenda.test.ts"]],
  ["carga", ["qa/carga.ts"]],
  [
    "backend",
    ["qa/backend.ts", "qa/os.ts", "agents.test.ts", "office.test.ts"],
  ],
  ["banco", ["qa/banco.ts", "teams.test.ts"]],
]);
const notRun = {
  ui: "Navegador, responsividade e comparação visual",
  ux: "Interação E2E e pesquisa com usuários",
  carga: "Rede, servidor HTTP, capacidade e SLA",
  backend: "Integrações externas e demais rotas",
  banco: "PostgreSQL remoto e migração com dados reais",
};
const args = process.argv.slice(2);
const pr = args.find((a) => /^--pr=[1-9]\d*$/.test(a));
const layers = args.filter((a) => a !== pr);
if (
  layers.length + Number(!!pr) !== args.length ||
  layers.some((a) => !suites.has(a))
) {
  throw Error("Uso: npm run qa -- [ui ux carga backend banco] [--pr=123]");
}
const root = fileURLToPath(new URL("../../", import.meta.url));
process.chdir(root);
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const ref = {
  pr: pr ? Number(pr.slice(5)) : null,
  commit: git("rev-parse", "HEAD"),
  dirty: !!git("status", "--porcelain"),
};
const base = resolve(".movva/qa");
mkdirSync(base, { recursive: true });
const dir = mkdtempSync(resolve(base, Date.now() + "-"));
const env = {
  NODE_ENV: "test",
  TSX_DISABLE_CACHE: "1",
  TZ: "America/Sao_Paulo",
};
for (const key of [
  "SystemRoot",
  "PATH",
  "TEMP",
  "TMP",
  "TMPDIR",
  "SystemDrive",
])
  if (process.env[key]) env[key] = process.env[key];

const results = [];
for (const layer of new Set(layers.length ? layers : suites.keys())) {
  const evidence = [];
  for (const suite of suites.get(layer)) {
    const cwd = mkdtempSync(resolve(dir, "work-"));
    const log = layer + "-" + evidence.length + ".tap";
    try {
      copyFileSync("schema.sql", resolve(cwd, "schema.sql"));
      const run = spawnSync(
        process.execPath,
        [
          "--require",
          resolve("scripts/qa/guard.cjs"),
          "--import",
          "tsx",
          "--test",
          "--experimental-test-isolation=none",
          "--test-reporter=tap",
          resolve("scripts", suite),
        ],
        { cwd, env, encoding: "utf8", timeout: 90000, windowsHide: true },
      );
      const output = [run.stdout, run.stderr, run.error?.code]
        .filter(Boolean)
        .join("\n");
      writeFileSync(resolve(dir, log), output);
      evidence.push({
        suite,
        log,
        ...verdict(run),
        exit: run.status,
        signal: run.signal,
      });
    } catch (err) {
      evidence.push({ suite, status: "blocked", reason: err.code || err.name });
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  }
  const status =
    ["failed", "blocked", "incomplete"].find((s) =>
      evidence.some((e) => e.status === s),
    ) ?? "passed";
  if (status !== "passed") process.exitCode = 1;
  const result = { ...ref, layer, status, evidence, notRun: notRun[layer] };
  results.push(result);
  writeFileSync(
    resolve(dir, "results.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
  console.log(JSON.stringify(result));
}
console.log(relative(root, dir));
