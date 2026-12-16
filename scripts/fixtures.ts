import { sql, SQL } from "drizzle-orm";
import { dateAdd, today } from "../lib/shared";
type Query = (s: SQL) => Promise<any[]>;
export async function fixtures(query: Query) {
  for (const [i, [title, city, sport, place, time]] of [
    [
      "Corrida ao nascer do sol",
      "Araruama",
      "Corrida",
      "Orla do Centro",
      "06:00",
    ],
    ["Pedal da Lagoa", "Saquarema", "Ciclismo", "Praça do Canhão", "07:30"],
    ["Caminhada na orla", "Araruama", "Caminhada", "Praia do Barbudo", "08:00"],
    ["Circuito dos Lagos 5 km", "Saquarema", "Corrida", "Itaúna", "07:00"],
    [
      "Treino de águas abertas",
      "Araruama",
      "Natação",
      "Praia do Centro",
      "07:00",
    ],
  ].entries()) {
    await query(
      sql`insert into radar_events(title,city,sport,place,starts,kind,details) values(${title},${city},${sport},${place},${dateAdd(today(), i + 1) + "T" + time},${i === 3 ? "Prova" : "Treino"},'Exemplo fictício para demonstração.')`,
    );
  }
  for (const [name, category, benefit] of [
    ["Grão da Orla", "Cafeteria", "20% no café da manhã"],
    ["Forma", "Academia", "Uma diária gratuita"],
    ["Raiz", "Suplementos", "15% na primeira compra"],
    ["Equilíbrio", "Fisioterapia", "10% na avaliação"],
  ]) {
    await query(
      sql`with p as (insert into sponsors(name,category,logo,master) values(${name},${category},'',${category === "Cafeteria"}) returning id) insert into coupons(sponsor,benefit) select id,${benefit} from p`,
    );
  }
  await query(
    sql`update radar_events set organizer='Organizadora de exemplo' where kind='Prova'`,
  );
  for (const [n, counts] of [
    [60, { "2": 4, "5": 3, "-4": 3, "-7": 1, "-8": 1 }],
    [180, { "2": 3, "-4": 2, "-3": 1 }],
  ] as const) {
    await query(
      sql`insert into event_feedback(organizer,edition,day,url,sample,counts) values('Organizadora de exemplo','Circuito dos Lagos 5 km',${dateAdd(today(), -n)},${"https://example.invalid/" + n},8,${JSON.stringify(counts)}::jsonb)`,
    );
  }
  await query(
    sql`update radar_events set sample=true,price=case when kind='Prova' then 6500 else 0 end, registration=case when kind='Prova' then 'Inscrições abertas' else 'A confirmar' end`,
  );
  await query(sql`insert into radar_events(title,city,sport,place,starts,kind,organizer,price,registration,sample,details) values
  ('Circuito dos Lagos 5 km','Saquarema','Corrida','Itaúna',${dateAdd(today(), -60) + "T07:00"},'Prova','Organizadora de exemplo',5500,'Inscrições encerradas',true,'Edição fictícia para testar sua avaliação.'),
  ('Corrida da Orla 3 km','Araruama','Corrida','Orla do Centro',${dateAdd(today(), 21) + "T06:30"},'Prova','Organizadora de exemplo',0,'Inscrições abertas',true,'Exemplo fictício.'),
  ('Desafio da Lagoa 10 km','Araruama','Corrida','Pontinha',${dateAdd(today(), 45) + "T06:00"},'Prova','Organizadora de exemplo',8500,'Em breve',true,'Exemplo fictício.')`);
  await query(sql`insert into radar_events(title,city,sport,place,starts,kind,organizer,price,website,details) values
  ('Corrida e Samba • Araruama','Araruama','Corrida','Pontinha do Outeiro','2026-09-20 08:00','Prova','RGV Eventos Ltda',4990,'https://www.mobilizaeventos.com.br/e/6a8d96138abc8adce4e62a60','5 km e caminhada de 3 km. Valor histórico do primeiro lote geral sem camisa.'),
  ('Aloha Spirit Run • Saquarema','Saquarema','Corrida','Praia de Itaúna, Rua dos Saveiros, 4','2027-03-07 07:00','Prova','Ecooutdoor Sports Business',null,'https://www.ticketsports.com.br/e/aloha-spirit-run-saquarema-2027-89125','Largadas previstas para 15 km às 7h, 5 km às 7h15 e infantil às 9h30. Consulte a organização sobre lotes e vagas.')`);
  await seedSlots(query);
}
async function seedSlots(query: Query) {
  const month = today().slice(0, 7) + "-01";
  await query(
    sql`insert into challenges(month,title) values(${month},'Desafios do mês') on conflict do nothing`,
  );
  for (const [category, title, proposal] of [
    [
      "Cafeteria",
      "Corre na Orla",
      "Convide alguém para uma caminhada pela orla ao amanhecer.",
    ],
    [
      "Academia",
      "Semana em movimento",
      "Escolha três dias para praticar seu esporte favorito.",
    ],
    [
      "Suplementos",
      "Pedal da Lagoa",
      "Explore um caminho diferente de bicicleta neste mês.",
    ],
    [
      "Fisioterapia",
      "Pausa ativa",
      "Reserve alguns minutos do dia para se alongar ao ar livre.",
    ],
  ]) {
    await query(
      sql`insert into challenge_slots(coupon,challenge,title,proposal,benefit,status) select p.id,c.id,${title},${proposal},p.benefit,'approved' from coupons p join sponsors s on s.id=p.sponsor cross join challenges c where c.month=${month} and s.category=${category} on conflict do nothing`,
    );
  }
}
