import {visits} from "./visits";
import { processOS } from "./os-worker";
import {produceDay} from "./creative";
import {atlas} from "./atlas";
import { runOffice } from "../lib/office";
import { discovery } from "./market";
import postgres from "postgres";
import { setTimeout as wait } from "node:timers/promises";
import { clockRJ } from "../lib/races";
import { growth } from "../lib/growth";
import { notion } from "./agent-notion";
import { tick } from "./agent-runner";
import { z } from "zod";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw Error("Banco indisponível");
  const start = z.iso.date().parse(process.env.AGENTS_START_DAY);
  for (const key of [
    "ANTHROPIC_API_KEY",
    "RESEND_API_KEY",
    "RESEND_FROM_EMAIL",
    "RADAR_REPORT_TO",
  ]) {
    if (!process.env[key]) throw Error("Falta " + key);
  }
  const db = postgres(url, { max: 1, connect_timeout: 10, idle_timeout: 15 });
  const notes = notion();
  await growth();
  await db`select day from growth_jobs limit 0`;
  console.log(
    "Agentes prontos. Banco e indicadores OK. Brasília",
    clockRJ(),
    "Início",
    start,
  );
  if (!notes) console.log("Notion sem credencial. Sincronização em fila.");
  else
    await notes
      .verify()
      .then(() => console.log("Notion OK"))
      .catch(() =>
        console.error("Verifique a conexão do Notion e acesso às duas bases."),
      );
  let errors = 0;
  for (;;) {
    try {
      const local = clockRJ();
      if (local.slice(0, 10) >= start) {
        await db.begin(async (tx) => {
          const [lock] =
            await tx`select pg_try_advisory_xact_lock(467763185) acquired`;
          if (lock.acquired) {
            if(process.env.MOVVA_OS==="1") await processOS().catch(()=>console.error("MOVVA OS indisponível. Verifique migração e configuração."));
            await runOffice().catch(() => console.error("Escritório indisponível. Nova tentativa em um minuto."));
            // Keep the advisory lock until every lane settles, even on failure.
            const results = await Promise.allSettled([
              produceDay(local.slice(0,10)).catch(()=>console.error("Creative Studio indisponível.")),
              (async () => {
                await tick(local);
                await discovery().catch(()=>console.error("Discovery indisponível."));
              })(),
              (async () => {
                await atlas().catch(()=>console.error("Mapa indisponível."));
                await visits().catch(()=>console.error("Visitas indisponíveis."));
              })(),
            ]);
            for (const result of results) if (result.status === "rejected") throw result.reason;
          }
        });
      }
      errors = 0;
    } catch {
      console.error("Ciclo indisponível. Nova tentativa em um minuto.");
      if (++errors >= 5) throw Error("Falha persistente");
    }
    await wait(60000);
  }
}
main().catch(() => {
  console.error(
    "Agentes interrompidos. Conferir banco, variáveis e migrações.",
  );
  process.exit(1);
});
