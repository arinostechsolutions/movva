import type { TransactionSql } from "postgres";
import { readFileSync } from "node:fs";

const batch = "zip-20261216";
const checked = "2026-12-16";
// Sem data confirmada: vai para as fontes a revisar no painel.
const leads = [
  [
    "https://zipsports.com.br/corridasaosebastiao",
    "Corrida São Sebastião, Araruama · gratuita, data a confirmar",
  ],
];

export async function importZip(tx: TransactionSql) {
  const applied =
    await tx`insert into radar_imports(batch) values(${batch}) on conflict do nothing returning batch`;
  if (!applied.length) return;
  const records = JSON.parse(readFileSync(`scripts/${batch}.json`, "utf8"));
  for (const r of records) {
    const [known] =
      await tx`select id from radar_events where starts::date=${r.starts}::timestamp::date and (lower(title)=lower(${r.title}) or (website<>'' and website=${r.website})) limit 1`;
    if (known) {
      // Completa só o que falta. O que já foi revisado no painel prevalece.
      await tx`update radar_events set organizer=case when organizer='' then ${r.organizer} else organizer end,
        price=coalesce(price,${r.price}::integer),
        info=${tx.json(r.info)}::jsonb || coalesce(info,'{}'::jsonb) where id=${known.id}`;
      continue;
    }
    await tx`insert into radar_events(title,city,sport,kind,organizer,starts,place,details,registration,price,website,checked,info)
      values (${r.title},${r.city},${r.sport},'Prova',${r.organizer},${r.starts},${r.place},${r.details},${r.registration},${r.price},${r.website},${checked},${tx.json(r.info)})`;
  }
  for (const [url, title] of leads)
    await tx`insert into radar_sources(url,title,found) values(${url},${title},${checked}) on conflict do nothing`;
}
