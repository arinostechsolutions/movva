import type { TransactionSql } from "postgres";
import { readFileSync } from "node:fs";
import { linkKey, titleKey } from "../lib/agent";
import { importInfo } from "../lib/event-place";

// Cada carga roda uma vez e nunca altera prova já cadastrada.
// A de 25/12 já veio cruzada com a agenda e com a página oficial, quando ela abriu.
export async function importBrasil(tx: TransactionSql) {
  const added = (await load(tx, "2026-12-24")) + (await load(tx, "2026-12-25"));
  await clearLinks(tx);
  await addPast(tx);
  return added;
}
// Provas já realizadas que os atletas procuraram para avaliar.
const held = [
  {
    title: "Fire Run, Correndo com Heróis", city: "Araruama", starts: "2026-07-05T06:45",
    place: "Praça de Eventos da Pontinha", organizer: "CriaE Marketing e Produção e Zip Sports",
    details: "Distâncias: 5 km e caminhada da família de 3 km. Dados da página oficial da prova.", website: "https://criae.pace6.com.br/e/fire_run_2026",
  },
];
async function addPast(tx: TransactionSql) {
  for (const e of held)
    await tx`insert into radar_events(title,city,sport,kind,organizer,starts,place,details,registration,price,website,checked,info)
      select ${e.title},${e.city},'Corrida','Prova',${e.organizer},${e.starts}::timestamp,${e.place},${e.details},'A confirmar',null,${e.website},'2026-12-25'::date,${tx.json({ ...importInfo(e), noHighlight: true, batch: "avaliar-" + e.starts.slice(0, 10) })}::jsonb
      where not exists(select 1 from radar_events where city=${e.city} and starts::date=${e.starts}::timestamp::date and lower(title) like ${e.title.split(",")[0].toLowerCase() + "%"})`;
}
// Sem página oficial conhecida, a prova fica sem link e diz isso no texto.
async function clearLinks(tx: TransactionSql) {
  const patch = "brasil-20261225-links";
  const applied =
    await tx`insert into radar_imports(batch) values(${patch}) on conflict do nothing returning batch`;
  if (!applied.length) return;
  // A fonte de consulta é interna. Na tela fica só o que a organização informa.
  await tx`update radar_events set info=info-'source' where info->>'source' ilike '%corridasbr%'`;
  await tx`update radar_events set details=replace(details,'CorridasBR e Esporte Corrida listam Cabo Frio, mas a organização informa Saquarema.','A organização informa Saquarema.') where details ilike '%corridasbr%'`;
  for (const e of JSON.parse(readFileSync("scripts/brasil-20261225.json", "utf8")))
    if (!e.website)
      await tx`update radar_events set website='',details=${e.details}
        where info->>'batch'='brasil-20261225' and title=${e.title} and city=${e.city} and starts=${e.starts}::timestamp`;
}
async function load(tx: TransactionSql, checked: string) {
  const batch = "brasil-" + checked.replaceAll("-", "");
  const applied =
    await tx`insert into radar_imports(batch) values(${batch}) on conflict do nothing returning batch`;
  if (!applied.length) return 0;
  const known =
    await tx`select title,city,website,to_char(starts,'YYYY-MM-DD"T"HH24:MI') as starts from radar_events`;
  // Circuitos usam a mesma página para várias etapas, então o link só vale junto com o dia.
  // Nomes comuns, como "Corrida da Virada", se repetem no mesmo dia em cidades diferentes.
  type Race = { title: string; city: string; website: string; starts: string };
  const link = (e: Race) => linkKey(e.website) + new URL(e.website).hash + e.starts.slice(0, 10);
  const title = (e: Race) => titleKey(e.title, e.starts) + "|" + e.city.toLowerCase();
  const list = known as unknown as Race[];
  const links = new Set(list.filter((e) => e.website).map(link));
  const titles = new Set(list.map(title));
  let added = 0;
  for (const e of JSON.parse(readFileSync(`scripts/${batch}.json`, "utf8"))) {
    if ((e.website && links.has(link(e))) || titles.has(title(e)))
      continue;
    await tx`insert into radar_events(title,city,sport,kind,organizer,starts,place,details,registration,price,website,checked,info)
      values (${e.title},${e.city},${e.sport},${e.kind},'',${e.starts},${e.place},${e.details},'A confirmar',null,${e.website},${checked},${tx.json({ ...importInfo(e), batch })})`;
    added++;
  }
  console.log(`${batch}: ${added} novas`);
  return added;
}
