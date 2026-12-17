import { deliver } from "./radar-report";

const origin = "https://movvaaplicativo.com.br";

async function fetchGrowth() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw Error("ADMIN_PASSWORD ausente");
  async function request(action: string, cookie = "") {
    const response = await fetch(origin + "/api/movva", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: JSON.stringify(
        action === "login" ? { action, password } : { action },
      ),
    });
    if (!response.ok) throw Error(action + " HTTP " + response.status);
    return response;
  }
  const login = await request("login");
  const cookie = login.headers
    .getSetCookie()
    .find((s) => s.startsWith("admin="))
    ?.split(";")[0];
  if (!cookie) throw Error("Sessão administrativa indisponível");
  return (await request("growth", cookie)).json() as Promise<
    Awaited<ReturnType<typeof import("../lib/growth").growth>>
  >;
}

async function main() {
  const report = await fetchGrowth();
  console.log(JSON.stringify(report));
  if (!process.argv.includes("--email")) return;
  const { day, current, windows, retention, campaigns } = report;
  const text = [
    "MOVVA | Crescimento na Região dos Lagos",
    "",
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
    origin + "/admin",
  ].join("\n");
  await deliver("growth-" + day, "MOVVA | Crescimento diário | " + day, text);
  console.error("Relatório de crescimento aceito pelo Resend.");
}
main().catch((e) => {
  console.error(
    e instanceof Error ? e.message : "Falha no relatório de crescimento.",
  );
  process.exitCode = 1;
});
