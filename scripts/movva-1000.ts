import { phase, milestone } from "../lib/movvers";
import type { Snapshot } from "./growth-report";

export function score(s: Snapshot): Record<string, number> {
  const p = phase(s.day);
  if (!p) return {};
  const a = s.current,
    c = s.cohort;
  return {
    Movvers: a.accounts,
    "Meta da fase": p.target,
    Embaixadores: a.ambassadors,
    Equipes: a.teams,
    Parceiros: a.partners,
    Connect: a.connectors,
    "Resgates no ciclo": a.cycle,
    "Resgates 30d": a.last30,
    "Base D22–28": c.eligible,
    ...(c.eligible
      ? { "Retorno D22–28 (%)": Math.round((1000 * c.back) / c.eligible) / 10 }
      : {}),
    Cupons: s.windows[0].coupons,
    "Pilotos a rever": a.pilots,
    "Comissões pendentes (R$)": a.pending_cents / 100,
    "Indicações Connect": a.referrals,
    "Parceiros pagantes": a.paying_connect,
  };
}
export function campaignReport(s: Snapshot) {
  const p = phase(s.day);
  if (!p) return [];
  const a = s.current,
    c = s.cohort;
  const next = milestone(a.accounts);
  const gap = Math.max(0, p.target - a.accounts);
  const left = Math.max(1, (p.stage + 1) * 30 - p.n + 1);
  const points = [
    ["Ativos em 7 dias", s.retention.recent, p.active],
    ["Embaixadores", a.ambassadors, p.ambassadors],
    ["Equipes", a.teams, 4],
    ["Parceiros com campanha ou oferta ativa", a.partners, p.partners],
    ["Connect", a.connectors, 2],
    ["Resgates no ciclo", a.cycle, p.redemptions],
  ];
  return [
    "MOVVA 1000 · " +
      (p.n === 91 ? "Fechamento" : p.title + " · Dia " + p.n + "/90"),
    a.accounts +
      " contas de 1.000 · meta da fase " +
      p.target +
      (gap && p.n <= 90
        ? " · faltam " +
          gap +
          " (ritmo necessário de " +
          Math.ceil(gap / left) +
          "/dia)"
        : ""),
    ...points.map(([label, value, goal]) => label + " · " + value + "/" + goal),
    "Retorno na quarta semana · " +
      (c.eligible
        ? c.back +
          " de " +
          c.eligible +
          " (" +
          score(s)["Retorno D22–28 (%)"] +
          "%)"
        : "sem turma com 28 dias completos") +
      " · meta 25%. Turma de sete dias com 28 a 34 dias completos.",
    "Resgates em 30 dias · " +
      a.last30 +
      "/50. Pilotos perto do fim ou recém-encerrados · " +
      a.pilots +
      ". Campanhas sem uso há 14 dias · " +
      a.cold +
      ".",
    "Connect · " +
      a.referrals +
      " indicações não recusadas, " +
      a.paying_connect +
      " parceiros com mensalidade registrada neste mês via Connect. A repassar " +
      (a.pending_cents / 100).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      }) +
      ".",
    a.pilots
      ? "Conferir pilotos em Parceiros. Revisar uso no balcão antes de propor extensão ou plano."
      : "",
    a.cold
      ? "Revisar validade e divulgação dos benefícios sem uso com o comércio."
      : "",
    a.accounts >= 1000
      ? "Meta alcançada. Conferir a base e preparar agradecimento."
      : "Próximo marco · " +
        next +
        " membros. Preparar agradecimento com a comunidade local.",
    [
      "Conferir links de convite, equipes e QR nos balcões de Araruama.",
      "Convidar para o segundo treino e comparar check-ins. Validar demanda em Saquarema.",
      "Preparar resultados individuais. Confirmar vendas e combinar a continuidade sem cobrança automática.",
    ][p.stage],
    ...(new Date(s.day).getUTCDay()===1?["Revisar custos de infraestrutura e IA e comparar com os resgates. Sem mídia paga."]:[]),
    "https://movvaaplicativo.com.br/admin#parceiros",
    "",
  ];
}
export function editorial(day: string) {
  const p = phase(day);
  if (!p || p.n > 90) return "";
  const topic = [
    "Domingo · pedir avaliação da última prova, com um acerto e uma sugestão.",
    "Segunda · mostrar agenda de treinos confirmados e salvar um encontro.",
    "Terça · mostrar um benefício vigente e como confirmar o uso no balcão.",
    "Quarta · demonstrar participação em um desafio ativo.",
    "Quinta · apresentar uma equipe com autorização e indicar o próximo treino.",
    "Sexta · conferir provas e horários do fim de semana nas fontes oficiais.",
    "Sábado · demonstrar o check-in no treino com a equipe.",
  ][new Date(day).getUTCDay()];
  return (
    "MOVVA 1000 · " +
    p.title +
    " · pauta para aprovação. " +
    topic +
    " Usar o convite do perfil, sem expor dados pessoais."
  );
}
