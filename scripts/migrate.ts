import postgres from "postgres";
import { importClubs } from "./clubs";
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
      const batch =
        await tx`insert into radar_imports(batch) values('lagos-20261215') on conflict do nothing returning batch`;
      const reportsPatch =
        await tx`insert into radar_imports(batch) values('lagos-whatsapp-v1') on conflict do nothing returning batch`;
      if (!batch.length && !reportsPatch.length) return;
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
    });
  } finally {
    await db.end();
  }
}
main();
