import postgres from "postgres";
import { importClubs } from "./clubs";
import { importZip } from "./zip";
import { importBrasil } from "./brasil";
import { readFileSync } from "node:fs";
async function main() {
  if (!process.env.DATABASE_URL) throw Error("DATABASE_URL ausente");
  const db = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    await db.begin(async (tx) => {
      await tx.unsafe(readFileSync("schema.sql", "utf8")).simple();
      if (
        process.env.RAILWAY_PROJECT_ID !==
          "84d0c228-1c8d-4208-8bbc-0ee419ed68be" &&
        process.env.IMPORT_LAGOS !== "1"
      )
        return;
      await importClubs(tx);
      await importZip(tx);
      await importBrasil(tx);
      const batch =
        await tx`insert into radar_imports(batch) values('lagos-20261215') on conflict do nothing returning batch`;
      const reportsPatch =
        await tx`insert into radar_imports(batch) values('lagos-whatsapp-v1') on conflict do nothing returning batch`;
      const link = async () => {
        await tx.unsafe(readFileSync("scripts/pace-20261220.sql", "utf8")).simple();
        const applied =
          await tx`insert into radar_imports(batch) values('org-saquarema-2025-v1') on conflict do nothing returning batch`;
        if (applied.length)
          await tx`update radar_events set organizer='Prefeitura de Saquarema',
          info=coalesce(info,'{}'::jsonb) || '{"profile":{"name":"Prefeitura de Saquarema","about":"Realização da Servidores Run 2025 em parceria com o CREF.","url":"https://www.saquarema.rj.gov.br/saquarema-promove-corrida-voltada-a-servidores-municipais-em-outubro/"}}'::jsonb
          where title='Servidores Run' and city='Saquarema' and starts::date='2025-10-05' and organizer='' and coalesce(info->>'profile','')=''`;
      };
      if (!batch.length && !reportsPatch.length) return link();
      const records = JSON.parse(
        readFileSync("scripts/lagos-20261215.json", "utf8"),
      );
      for (const r of records) {
        if (!batch.length) {
          if (r.title === "Pace Run Experience")
            await tx`update radar_events set info=(info-'summary') || ${tx.json({ reports: r.info.reports, summary: r.info.summary })}::jsonb where title=${r.title} and starts=${r.starts}::timestamp and organizer=${r.organizer}`;
          continue;
        }
        const known =
          await tx`select id from radar_events where (lower(title)=lower(${r.title}) and starts::date=${r.starts}::timestamp::date) or (website<>'' and website=${r.website})`;
        if (known.length) continue;
        await tx`insert into radar_events(title,city,sport,kind,organizer,starts,place,details,registration,price,website,checked,info)
        values (${r.title},${r.city},${r.sport},'Prova',${r.organizer},${r.starts},${r.place},${r.details},${r.registration},${r.price},${r.website},'2026-12-15',${tx.json(r.info)})`;
      }
      await link();
    });
  } finally {
    await db.end();
  }
}
main();
