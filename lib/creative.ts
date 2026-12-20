import { dateAdd } from "./shared";

export const start = "2026-12-20";
export const dayOf = (day: string) =>
  1 + (Date.parse(day) - Date.parse(start)) / 86400000;
export const keyOf = (n: number) => "marina" + String(n).padStart(2, "0");
export function validPost(value: unknown) {
  return typeof value === "string" && /^marina(0[1-9]|[12]\d|30)$/.test(value)
    ? value
    : null;
}
export function campaignFrom(query: string) {
  const p = new URLSearchParams(query);
  return p.get("utm_campaign") === "movva1000" &&
    p.get("utm_source") === "instagram" &&
    p.get("utm_medium") === "organic"
    ? validPost(p.get("utm_content"))
    : null;
}
export type Results = {
  n: number;
  idea: number;
  published: boolean;
  visits: number;
  signups: number;
  returns: number;
};
const ideas = [
  [
    "Calendário",
    "Só viu a corrida quando postaram a medalha?",
    "Já sabe qual é a próxima prova aqui na região?",
    "Bora deixar a próxima corrida salva?",
    "Na MOVVA, dá pra ver as corridas da Região dos Lagos por cidade e salvar a próxima.",
    "Eventos → cidade → salvar prova",
  ],
  [
    "Preço",
    "Quanto cabe no bolso pra correr esse mês?",
    "Sabia que dá pra filtrar as provas pelo preço?",
    "Bora procurar uma corrida gratuita?",
    "No filtro de preço da MOVVA, dá pra procurar as gratuitas e comparar as pagas.",
    "Eventos → preço → gratuitas",
  ],
  [
    "Confiança",
    "Pagaria sem saber como foi a última edição?",
    "O que a galera achou da organização?",
    "Já conferiu quem organiza a próxima prova?",
    "Na MOVVA, confira quem organiza e veja o resumo dos relatos quando disponível.",
    "Eventos → prova com relatos → organizador",
  ],
  [
    "Companhia",
    "Tá a fim de correr, mas falta companhia?",
    "Tem alguma turma treinando perto de você?",
    "Bora conhecer uma turma da região?",
    "Em Comunidade, dá pra conhecer as equipes da região e pedir pra entrar.",
    "Comunidade → equipe → pedir para entrar",
  ],
  [
    "Desafios",
    "E se o treino rendesse um desconto aqui perto?",
    "Já viu quais desafios têm cupom?",
    "Bora conferir as regras antes de participar?",
    "Na MOVVA, procure o selo de cupom e confira as condições de cada desafio.",
    "Desafios → benefícios e regras, sem prometer prêmio",
  ],
  [
    "Kits",
    "O que vem no kit da corrida?",
    "Onde é que pega o kit da prova?",
    "Já conferiu a retirada do seu kit?",
    "Confira os dados de retirada disponíveis na MOVVA e confirme no canal oficial da prova.",
    "Eventos → prova com kit → página oficial",
  ],
  [
    "Começo",
    "Dá pra começar sem correr cinco quilômetros?",
    "Já pensou em começar pela caminhada?",
    "Bora procurar uma caminhada perto de casa?",
    "Na agenda da MOVVA, filtre a modalidade e veja o que combina com o seu ritmo.",
    "Eventos → modalidade → caminhada",
  ],
  [
    "Região",
    "Vai passar o fim de semana em Saquarema?",
    "Araruama ou Saquarema pra próxima largada?",
    "Qual cidade vai entrar na sua agenda?",
    "Dá pra mudar a cidade na agenda e descobrir provas pela Região dos Lagos.",
    "Eventos → alternar entre duas cidades",
  ],
];
export function rankIdeas(rows: Results[]) {
  const totals = ideas.map((_, idea) => ({ idea, visits: 0, signups: 0 }));
  for (const r of rows)
    if (r.published && totals[r.idea]) {
      totals[r.idea].visits += r.visits;
      totals[r.idea].signups += r.signups;
    }
  return totals
    .filter((t) => t.visits >= 20 && t.signups >= 2 && t.signups <= t.visits)
    .sort(
      (a, b) =>
        b.signups / b.visits - a.signups / a.visits || b.signups - a.signups,
    );
}
export function scriptFor(n: number, rows: (Results & {brief?:{hook:string}})[]) {
  if (!Number.isInteger(n) || n < 1 || n > 30) throw Error("Dia fora do ciclo");
  const phase = n <= 7 ? 0 : n <= 14 ? 1 : n <= 21 ? 2 : 3;
  const winners = rankIdeas(rows.filter((r) => r.n < n - 1));
  const tested = n > 7 && winners.length >= 2;
  const idea = tested ? winners[(n - 8) % 2].idea : (n - 1) % 8;
  const level =
    n <= 5
      ? 0
      : n <= 7
        ? 1
        : n <= 14
          ? 1 + (Math.floor((n - 8) / 2) % 2)
          : n <= 21
            ? Math.floor((n - 15) / 2) % 3
            : Math.floor((n - 22) / 3);
  const lines = ideas[idea],
    key = keyOf(n);
  const angles = [
    [
      "Perdeu o prazo daquela prova?",
      "Onde ver as próximas largadas?",
      "Já salvou a corrida do mês?",
    ],
    [
      "Inscrição cara demais?",
      "Tem prova de graça por aqui?",
      "Bora comparar os preços?",
    ],
    [
      "Já teve surpresa ruim numa prova?",
      "E a última edição, como foi?",
      "Viu os relatos antes de pagar?",
    ],
    [
      "Treinar sozinho desanima?",
      "Quem corre por aqui com você?",
      "Qual turma tem o seu ritmo?",
    ],
    [
      "Treino e desconto no mesmo lugar?",
      "Onde achar um desafio com cupom?",
      "Já viu as condições do cupom?",
    ],
    [
      "Vai ter camisa no kit?",
      "Que dia é a entrega do kit?",
      "Conferiu o local de retirada?",
    ],
    [
      "Tá começando do zero?",
      "E se você começar caminhando?",
      "Qual caminhada combina com você?",
    ],
    [
      "Bora correr em outra cidade?",
      "Tem prova perto da lagoa?",
      "Qual é a próxima parada?",
    ],
  ];
  const repeated = rows.some(
    (r) =>
      r.idea === idea &&
      r.brief?.hook === lines[level + 1],
  );
  const hook = repeated ? angles[idea][level] : lines[level + 1],
    cta = "Crie sua conta grátis na MOVVA.";
  const benefit = [
    "Agenda de corridas da Região dos Lagos",
    "Compare os preços das provas",
    "Veja os relatos disponíveis",
    "Conheça as equipes da região",
    "Confira os desafios com cupom",
    "Consulte os detalhes da prova",
    "Filtre a agenda por caminhada",
    "Encontre provas por cidade",
  ][idea];
  const direction = [
    "Olhe pra câmera depois do treino. Faça a pergunta e mostre a tela.",
    "Comece com a tela do app e corte para a Marina comentando a descoberta.",
    "Marina faz a pergunta. Convide um embaixador a responder com uma experiência real, só com autorização. Sem resposta, use a demonstração.",
    "Retome a pergunta na orla e demonstre uma ação do começo ao fim.",
  ][phase];
  return {
    n,
    key,
    day: dateAdd(start, n - 1),
    idea,
    theme: lines[0],
    hook,
    cta,
    benefit,
    phase: ["Descoberta", "Variações", "Comunidade", "Validação"][phase],
    level: ["Descoberta", "Solução", "Cadastro"][level],
    reason: tested
      ? "Alternância entre duas ideias com maior taxa observada de cadastro."
      : "Exploração sem declarar vencedores.",
    photo: n <= 5 ? 0 : (n - 1) % 3,
    direction,
    motion: [
      "Teste os primeiros 3 s em 9:16. Preserve rosto, horizonte e sentido da passada. Não simule passos deformando fotos.",
      "Use a Motion Library com cortes na batida. Posicione a marca e a identificação de IA fora do rosto. Mantenha um único convite ao final.",
      "Veja o corte completo com som. Confira legibilidade, continuidade, sincronismo e autorização dos materiais antes de publicar.",
    ],
    demo: lines[5],
    body: lines[4],
    caption: [
      hook,
      lines[4],
      cta,
      "Marina é uma personagem virtual da MOVVA criada com IA.",
    ].join("\n\n"),
    url:
      "https://movvaaplicativo.com.br/?utm_source=instagram&utm_medium=organic&utm_campaign=movva1000&utm_content=" +
      key,
  };
}
export type Brief = ReturnType<typeof scriptFor>;
export type Edition = Results & { brief: Brief; reach: number | null };
