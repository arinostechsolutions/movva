import type { TransactionSql } from "postgres";
import { readFileSync } from "node:fs";
import { linkKey, titleKey } from "../lib/agent";
import { importInfo } from "../lib/event-place";

// Cada carga roda uma vez e nunca altera prova já cadastrada.
// A de 25/12 já veio cruzada com a agenda e com a página oficial, quando ela abriu.
export async function importBrasil(tx: TransactionSql) {
  return (await load(tx, "2026-12-24")) + (await load(tx, "2026-12-25"));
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
    if (links.has(link(e)) || titles.has(title(e)))
      continue;
    await tx`insert into radar_events(title,city,sport,kind,organizer,starts,place,details,registration,price,website,checked,info)
      values (${e.title},${e.city},${e.sport},${e.kind},'',${e.starts},${e.place},${e.details},'A confirmar',null,${e.website},${checked},${tx.json({ ...importInfo(e), batch })})`;
    added++;
  }
  console.log(`${batch}: ${added} novas`);
  return added;
}
