import Anthropic from "@anthropic-ai/sdk";
import { today } from "../lib/shared";
import { deliver } from "./radar-report";
import { run } from "./radar-run";

run().catch(async (e) => {
  console.error(
    "Radar interrompido",
    e instanceof Anthropic.APIError ? e.status : e.code || e.name,
  );
  process.exitCode = 1;
  if (process.env.RADAR_REPORT_TO) {
    try {
      await deliver(
        today() + "-alert",
        "MOVVA | Falha no radar · " + today(),
        "A execução ou o relatório diário não foi concluído. Confira o serviço radar no Railway.",
      );
    } catch {
      console.error("Alerta indisponível");
    }
  }
});
