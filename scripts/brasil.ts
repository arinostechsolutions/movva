import type { TransactionSql } from "postgres";
import { readFileSync } from "node:fs";
import { linkKey, titleKey } from "../lib/agent";
import { importInfo } from "../lib/event-place";

const batch = "brasil-20261224";
const checked = "2026-12-24";
// Provas de outros estados, com nome e data conferidos na página oficial.
// Roda uma vez e nunca altera prova já cadastrada.
export async function importBrasil(tx: TransactionSql) {
  const applied =
    await tx`insert into radar_imports(batch) values(${batch}) on conflict do nothing returning batch`;
  if (!applied.length) return 0;
  const known =
    await tx`select title,website,to_char(starts,'YYYY-MM-DD"T"HH24:MI') as starts from radar_events`;
  const links = new Set(known.filter((e) => e.website).map((e) => linkKey(e.website)));
  const titles = new Set(known.map((e) => titleKey(e.title, e.starts)));
  let added = 0;
  for (const e of JSON.parse(readFileSync(`scripts/${batch}.json`, "utf8"))) {
    if (links.has(linkKey(e.website)) || titles.has(titleKey(e.title, e.starts)))
      continue;
    await tx`insert into radar_events(title,city,sport,kind,organizer,starts,place,details,registration,price,website,checked,info)
      values (${e.title},${e.city},${e.sport},${e.kind},'',${e.starts},${e.place},${e.details},'A confirmar',null,${e.website},${checked},${tx.json({ ...importInfo(e), batch })})`;
    added++;
  }
  console.log(`Provas do Brasil: ${added} novas`);
  return added;
}
