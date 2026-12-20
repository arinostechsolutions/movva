import { towns, type Known } from "../lib/discovery";
import { dateAdd } from "../lib/shared";
import { whatsappHost } from "../lib/whatsapp";

export type Race = Known & {
  kind?: string;
  organizer: string;
  price: number | null;
  registration: string;
};
const sites = [
  "Ticket Sports",
  "Mobiliza Eventos",
  "Sympla",
  "Doity",
  "Minhas Inscrições",
  "Corre Brasil",
  "Brasil Que Corre",
  "Ativo.com",
  "Race Calendar",
];
export function rotate<T>(items: T[], offset: number, limit: number) {
  if (!items.length) return [];
  const start = offset % items.length;
  return [...items.slice(start), ...items.slice(0, start)].slice(0, limit);
}
export function schedule(day: string, races: Race[]) {
  const i = Date.parse(day) / 86400000;
  const cities = towns
    .filter((t) => t !== "Búzios")
    .filter((_, n) => n % 3 === i % 3);
  const live = races.filter((r) => r.registration !== "Cancelado");
  const organizers = rotate(
    [...new Set(races.map((r) => r.organizer).filter(Boolean))],
    i * 4,
    4,
  );
  const urgent = races.filter(
    (r) => r.kind !== "Treino" && r.starts.slice(0, 10) <= dateAdd(day, 6),
  );
  const tasks: {
    key: string;
    topic: string;
    max: number;
    known: Race[];
    watch?: Race;
  }[] = [];
  for (const r of urgent) {
    tasks.push({
      key: "alert:" + r.id,
      topic:
        "Confira exclusivamente esta prova próxima. Busque comunicados desta edição sobre cancelamento, adiamento, horário, largada, retirada do kit e virada de lote. Registre apenas mudanças comprovadas. Em qualquer alteração mantenha título, cidade e data originais para identificar a prova. Detalhe a nova data, preço ou outra alteração em change. Não confunda adiamento com cancelamento.",
      max: 1,
      known: [r],
      watch: r,
    });
  }
  const sample = rotate(live, i * 10, 10);
  tasks.push(
    {
      key: "discover",
      topic:
        "Novas provas, inscrições, calendário das prefeituras e secretarias, notícias da região. Priorize " +
        cities.join(", "),
      max: 3,
      known: live.slice(0, 18),
    },
    {
      key: "prices",
      topic:
        "Verifique abertura, encerramento, preço atual, taxas e virada de lote das provas anexas, incluindo esgotamento e alterações de calendário. Busque datas e valores anteriores e novos. Só mudanças documentadas.",
      max: 2,
      known: [
        ...live.slice(0, 5),
        ...sample.filter((e) => !live.slice(0, 5).includes(e)),
      ],
    },
    {
      key: "local",
      topic:
        "Inscrições por WhatsApp em corridas locais, treinões e provas solidárias. Procure anúncios públicos da organização em redes sociais, assessorias e imprensa local com canal explícito de inscrição. Priorize " +
        cities.join(", "),
      max: 2,
      known: sample,
    },
    {
      key: "social-events",
      topic:
        "Publicações públicas de organizadoras e assessorias no Instagram, Facebook, Strava, TikTok e YouTube. Novas datas, adiamentos e cancelamentos. Priorize " +
        cities.join(", "),
      max: 2,
      known: sample,
    },
    {
      key: "circuits",
      topic:
        "Circuitos regionais e etapas, incluindo Zip Sports. Pesquise regulamentos, calendários oficiais e kits.",
      max: 2,
      known: sample,
    },
    {
      key: "organizers",
      topic:
        "Calendários oficiais das organizadoras e assessorias locais. Pesquise também " +
        [...organizers, "organizadoras novas em " + cities.join(", ")].join(
          "; ",
        ),
      max: 2,
      known: sample,
    },
  );
  for (const site of rotate(sites, i * 3, 3))
    tasks.push({
      key: "platform:" + site,
      topic:
        "Pesquise especificamente na plataforma " +
        site +
        " páginas individuais de provas e inscrições nesta região.",
      max: 1,
      known: sample,
    });
  return tasks;
}

export const whatsappRule =
  "Se o anúncio público da organização indicar expressamente inscrições por WhatsApp, copie somente em whatsapp o link oficial exato HTTPS wa.me, api.whatsapp.com/send ou chat.whatsapp.com publicado para essa finalidade. Mantenha como fonte a página do anúncio. Se o anúncio de inscrição fornecer apenas o número comercial oficial com DDD para essa finalidade, copie-o em whatsapp sem inferir dígitos. Não inclua números pessoais ou de suporte. Não acesse grupos, não envie mensagens.";
export function queryFor(
  day: string,
  job: ReturnType<typeof schedule>[number],
) {
  const known = job.known
    .slice(0, 8)
    .map((r) => [
      r.title,
      r.city,
      r.starts,
      whatsappHost(r.website) ? "" : r.website,
      r.price == null ? null : r.price / 100,
      r.registration,
      r.organizer,
    ]);
  return `Hoje ${day}. ${job.topic} Busque na web eventos esportivos presenciais nos próximos 12 meses na Região dos Lagos RJ. Cidades ${towns.join(", ")}. Corrida, trilha, pedal, natação, surf, triatlo, caminhada, canoagem e treinos abertos. Até ${job.watch ? 1 : 4} achados. Priorize páginas individuais de inscrição com título oficial exato, local e horário. Não confunda São Pedro (SP) com São Pedro da Aldeia (RJ). Amostra já cadastrada (nome,cidade,largada,URL,preço em reais,situação,organizador): ${JSON.stringify(known)}. Omita repetições. Só preencha change se a fonte indicar mudança concreta. Responda só array JSON válido, sem markdown, sem numeração ou citações no texto, [] se nada. Cada objeto {title,city,starts,kind,sport,place,organizer,price,registration,website,whatsapp,details,change}. website deve ser URL HTTPS exata de resultado da ferramenta. ${whatsappRule} starts YYYY-MM-DDTHH:mm local RJ ou YYYY-MM-DD se hora desconhecida. Sem data use "". kind Prova ou Treino. sport Corrida, Trilha, Ciclismo, Caminhada, Natação, Triatlo, Surf, Canoagem ou Outro. price string decimal em reais ou "" se desconhecido. registration "Inscrições abertas", "Inscrições encerradas", "Em breve", "Esgotado", "Cancelado" ou "A confirmar". Uma etapa por evento, sem extrapolar datas. Em details até 450 caracteres em frases de até 150 cada. Nome exato do circuito, etapa atual e em frase separada total de etapas, sedes ou regras confirmadas. Não confunda edição com etapa. Procure diferenciais explícitos como terreno, paisagem, corrida kids, acessibilidade, causa social, provas noturnas, experiências e prêmios especiais. Mantenha restrições na mesma frase. Em change novo detalhe ou mudança comprovada até 220 caracteres. Inclua distâncias, kits, taxas, lotes, prazo e retirada quando conhecidos. Para organizer procure no regulamento o nome oficial da realizadora ou assessoria. Não atribua a patrocinadores, plataformas de venda ou apoiadores. Campos não encontrados "".`;
}

// Keep the complete plan for targeted retries. Rotate non-urgent sources independently.
export function economy(day: string, jobs: ReturnType<typeof schedule>) {
  const n = Date.parse(day) / 86400000;
  const urgent = jobs.filter(
    (j) => j.watch && j.watch.registration !== "Cancelado",
  );
  const near = urgent.filter(
    (j) => j.watch!.starts.slice(0, 10) <= dateAdd(day, 1),
  );
  const alerts =
    near.length >= 2
      ? rotate(near, n, 2)
      : [
          ...near,
          ...rotate(
            urgent.filter((j) => !near.includes(j)),
            n,
            2 - near.length,
          ),
        ];
  const platforms = jobs.filter((j) => j.key.startsWith("platform:"));
  const secondary = jobs.filter(
    (j) => !j.watch && !platforms.includes(j) && j.key !== "discover",
  );
  const extra = n % 5;
  return {
    jobs: [
      ...alerts,
      ...jobs.filter((j) => j.key === "discover"),
      ...rotate(platforms, Math.floor(n / 3), 1),
      ...rotate(secondary, n, 1),
    ].map((j) => ({ ...j, max: 1 })),
    zone: extra < 3 ? extra : -1,
    social: extra >= 3 ? extra - 3 : -1,
  };
}
