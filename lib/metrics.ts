export const screens = ["radar", "challenges", "club", "events", "community"] as const;
export const stages = {
  funnelVisit:"Visita sem login",
  funnelOpen:"Abriu o cadastro",
  funnelStart:"Iniciou o preenchimento",
  funnelSend:"Enviou o formulário",
  funnelDone:"Criou a conta",
};
export const blockers = {
  funnelName:"Nome inválido",
  funnelEmail:"E-mail inválido",
  funnelConfirm:"Confirmação do e-mail",
  funnelPassword:"Senha inválida",
  funnelTerms:"Aceite dos termos",
  funnelError:"Erro após envio",
  funnelLogin:"Optou por entrar",
};
export const runBands = {
  runPace1:"Ritmo abaixo de 5 min/km",
  runPace2:"Ritmo de 5 a menos de 7 min/km",
  runPace3:"Ritmo de 7 min/km ou mais",
  runHill1:"Subida abaixo de 10 m/km",
  runHill2:"Subida de 10 a menos de 25 m/km",
  runHill3:"Subida de 25 m/km ou mais",
};
export const labels = {
  ...runBands,
  ...stages,...blockers,
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  google: "Google",
  facebook: "Facebook",
  external: "Outros sites",
  direct: "Direto ou sem origem",
  mobile: "Celular ou tablet",
  desktop: "Computador",
  standalone: "PWA em modo aplicativo",
  radar: "Radar",
  challenges: "Desafios",
  club: "Perfil e benefícios",
  community: "Comunidade",
  favorite:"Evento salvo",
  exportCalendar:"Adicionar ao calendário",
  inviteFriend:"Compartilhar convite",
  alerts:"Abrir avisos",
  distance:"Filtrar distância",
  weekend:"Filtro fim de semana",
  firstDevice:"Primeira visita neste dispositivo",
  return7:"Retorno no 7º dia",
  return30:"Retorno no 30º dia",
  discovery: "Abrir personalização",
  preferences: "Personalização aplicada",
  quickEvents: "Radar · Eventos",
  quickChallenges: "Radar · Desafios",
  quickClub: "Radar · Benefícios",
  startChallenge: "Primeira ação · Desafios",
  startEvents: "Primeira ação · Eventos",
  startCommunity: "Primeira ação · Comunidade",
  registerSubmit: "Cadastro enviado",
  registeredOk: "Cadastro concluído",
  joinedOk: "Participação confirmada",
  redeemedOk: "Resgate confirmado",
  events: "Eventos",
  organizer: "Perfil da organizadora",
  partner: "Área do parceiro",
  contact: "Contato",
  shared: "Desafio compartilhado",
  race: "Abrir evento",
  official: "Site oficial da prova",
  kits: "Kits e preços",
  details: "Detalhes da prova",
  feedback: "Resumo e fontes",
  org: "Ver organizadora",
  orgs: "Organizadoras",
  teams: "Equipes",
  past: "Histórico",
  open: "Inscrições abertas",
  city: "Filtrar por cidade",
  price: "Filtrar por preço",
  search: "Buscar evento",
  special: "Com diferencial",
  join: "Participar de desafio",
  mark: "Registrar treino",
  campaign: "Participar de campanha",
  redeem: "Usar benefício",
  share: "Compartilhar desafio",
  story: "Gerar story",
  sponsorRadar: "Patrocínio pelo Radar",
  proposal: "Formulário de patrocínio",
  sponsor: "Quero patrocinar",
  install: "Instruções de instalação",
  account: "Abrir conta ou perfil",
  radarRegister: "Criar conta pelo Radar",
  welcomeRegister: "Boas-vindas · Criar conta",
  welcomeLogin: "Boas-vindas · Entrar",
  welcomeSkip: "Boas-vindas · Continuar sem conta",
  skipDiscovery: "Pular personalização",
  rate: "Avaliar prova",
};
export type Metric = keyof typeof labels;
export const pages: Metric[] = [
  ...screens,
  "organizer",
  "partner",
  "proposal",
  "contact",
  "shared",
];
export const firstPaths = {
  race: "Salvar minha primeira corrida",
  challenge: "Participar de um desafio",
  community: "Encontrar uma comunidade",
};
export type FirstChoice = keyof typeof firstPaths | "skip";
export type Metrics = {
  activation?: {
    shown:number; skipped:number; undecided:number;
    paths:{choice:keyof typeof firstPaths;chosen:number;completed:number;requested:number;expired:number}[];
  };
  activity: { day: string; metric: Metric; hits: number }[];
  top: { title: string; city: string; date: string; views: number }[];
  stats: {
    proposals: number;
    accounts: number;
    newAccounts: number;
    joined: number;
    issued: number;
    used: number;
  };
};

export const sources: Metric[] = [
  "instagram",
  "whatsapp",
  "facebook",
  "google",
  "external",
  "direct",
];
export const devices: Metric[] = ["mobile", "desktop", "standalone"];
export function originGroup(
  tag: string | null,
  referrer: string,
  host: string,
): Metric {
  const key = tag?.trim().toLowerCase() || "";
  if (["instagram", "ig"].includes(key)) return "instagram";
  if (["whatsapp", "wa"].includes(key)) return "whatsapp";
  if (["facebook", "fb"].includes(key)) return "facebook";
  if (key === "google") return "google";
  if (!referrer) return "direct";
  try {
    const site = new URL(referrer).hostname;
    if (site === host) return "direct";
    for (const [domain, source] of [
      ["instagram.com", "instagram"],
      ["facebook.com", "facebook"],
      ["google.com", "google"],
      ["google.com.br", "google"],
      ["whatsapp.com", "whatsapp"],
      ["wa.me", "whatsapp"],
    ] as const) {
      if (site === domain || site.endsWith("." + domain)) return source;
    }
    return "external";
  } catch {
    return "direct";
  }
}
