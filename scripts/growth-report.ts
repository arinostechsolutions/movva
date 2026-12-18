import {campaignReport} from "./movva-1000";
import type { growth } from "../lib/growth";
export type Snapshot = Awaited<ReturnType<typeof growth>>;
export function formatReport(report: Snapshot) {
  const { current, windows, retention, campaigns } = report;
  return [
    "MOVVA | Crescimento na Região dos Lagos",
    "",
    ...campaignReport(report),
    ...windows.map((w) =>
      [
        w.start + " a " + w.finish,
        w.accounts +
          " cadastros, dos quais " +
          w.referred +
          " por embaixadores",
        w.personal + " adesões pessoais e " + w.checkins + " check-ins",
        w.participations +
          " adesões a campanhas, " +
          w.coupons +
          " cupons emitidos e " +
          w.redemptions +
          " resgates",
        w.proposals + " pedidos de patrocínio",
        "",
      ].join("\n"),
    ),
    "Atletas com atividade nas duas semanas completas mais recentes",
    retention.returning_accounts +
      " de " +
      retention.previous +
      " voltaram. Na última semana houve " +
      retention.recent +
      " contas ativas.",
    "A conta entra uma vez por semana com desafio, treino registrado, check-in, favorito datado ainda salvo ou resgate.",
    "Favoritos anteriores sem data ficam fora do cálculo. Um resgate não comprova venda.",
    "",
    "Acompanhar hoje",
    current.leads +
      " solicitações comerciais em aberto e " +
      current.applications +
      " candidaturas para revisar",
    current.published +
      " perfis de embaixador publicados e " +
      campaigns.length +
      " campanhas ativas",
    current.pending_campaigns + " campanhas aguardando revisão",
    "Último relatório do Radar aceito para envio em " +
      (current.radar_sent || "data indisponível"),
    "https://movvaaplicativo.com.br/admin",
  ].join("\n");
}
