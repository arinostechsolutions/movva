import type { TransactionSql } from "postgres";

const buzios = "https://correbz.com/?ano=2026&mes=12";
const araruama =
  "https://zipsports.com.br/correararuama/eventos/corre-araruama-natalino-eec2df78";
const pero =
  "https://www.sympla.com.br/evento/corre-01-corrida-funcional/3340522";

export const clubs = [
  [
    "Corre Araruama",
    "Araruama",
    "Encontro municipal de corrida e caminhada. Consulte a próxima edição na página de inscrições.",
    "https://zipsports.com.br/correararuama",
  ],
  [
    "VO2 Runners",
    "Araruama",
    "Equipe local que promove a corrida de aniversário da VO2. Consulte os treinos com a equipe.",
    "https://www.instagram.com/vo2runners/",
  ],
  [
    "Ribeiro Assessoria Esportiva",
    "Saquarema",
    "Assessoria de corrida e organização da SaquaRun. Consulte horários e valores.",
    "https://ribeiroesportes.com.br/",
  ],
  [
    "Correbz Crew",
    "Búzios",
    "5 km gratuitos às terças, às 20h. Confirme o ponto de encontro com o grupo.",
    "https://correbz.com/",
  ],
  [
    "Setor 01 Run Club",
    "Cabo Frio",
    "Corrida e caminhada no Peró. O grupo divulga encontros gratuitos.",
    "https://agendadocorredor.com.br/grupo-de-corrida/setor-01-run-club-cabo-frio/",
  ],
  [
    "Aldeia Run",
    "São Pedro da Aldeia",
    "Treinos às terças, quintas e sábados, às 6h. Confirme a saída antes de ir.",
    "https://corrida.wtennis.com.br/grupo-de-corrida/aldeia-run-sao-pedro-da-aldeia/",
  ],
  [
    "022 Runners",
    "São Pedro da Aldeia",
    "Grupo com treinos na orla e agenda de provas da região.",
    "https://www.022runners.com.br/",
  ],
  [
    "Associação de Corredores de Rio das Ostras",
    "Rio das Ostras",
    "ACRO · Associação local de corrida. Sem horário de treino confirmado.",
    "https://agendadocorredor.com.br/clubes-de-corrida-e-atletismo/rj/rio-das-ostras/associacao-de-corredores-de-rio-das-ostras-acro/",
  ],
];

export async function importClubs(tx: TransactionSql) {
  const applied =
    await tx`insert into radar_imports(batch) values('clubes-20261215') on conflict do nothing returning batch`;
  if (!applied.length) return;
  for (const [name, city, note, url] of clubs)
    await tx`insert into run_clubs(name,city,note,url) values(${name},${city},${note},${url}) on conflict do nothing`;
  const entries = [
    {
      title: "Corre Araruama Natalino",
      city: "Araruama",
      organizer: "Corre Araruama",
      place: "Praça Antônio Raposo",
      starts: "2026-12-29T19:00",
      price: 0,
      website: araruama,
      registration: "Inscrições abertas",
      details:
        "Concentração às 19h. Inscrição gratuita pela ZIPSPORTS. Percurso, kit e retirada ainda serão divulgados.",
      kind: "Prova",
    },
    ...[15, 22, 29].map((d) => ({
      title: "Correbz Crew · 5 km",
      city: "Búzios",
      organizer: "Correbz Crew",
      place: "Ponto de encontro a confirmar",
      starts: "2026-12-" + d + "T20:00",
      price: 0,
      website: buzios,
      registration: "A confirmar",
      details:
        "Treino gratuito de 5 km para iniciantes e corredores experientes. Confirme a saída com o grupo.",
      kind: "Treino",
    })),
    {
      title: "Corre 01 · Corrida e funcional",
      city: "Cabo Frio",
      organizer: "Setor 01 Run Club",
      place: "Praia do Peró",
      starts: "2026-05-02T07:00",
      price: null,
      website: pero,
      registration: "Inscrições encerradas",
      details:
        "Encontro de corrida na orla, funcional na areia e café da manhã.",
      kind: "Treino",
    },
  ];
  for (const e of entries)
    await tx`insert into radar_events(title,city,organizer,place,starts,price,website,registration,details,kind,sport,checked)
 select ${e.title},${e.city},${e.organizer},${e.place},${e.starts}::timestamp,${e.price}::integer,${e.website},${e.registration},${e.details},${e.kind},'Corrida','2026-12-15'::date
 where not exists(select from radar_events where starts::date=${e.starts}::timestamp::date and (lower(title)=lower(${e.title}) or website=${e.website}))`;
  await tx`update radar_drafts set dismissed=true where category in ('Grupo de corrida','Corre') and created::date='2026-12-15' and payload->>'city' is null`;
}
