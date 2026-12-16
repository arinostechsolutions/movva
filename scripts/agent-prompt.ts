// Prints prompts/agente-eventos.md with {{HOJE}} and {{EXISTENTES}} filled from the database.
// Usage: npm run agent:prompt > prompt-hoje.md
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { today } from "../lib/shared";

async function main() {
  const url = process.env.DATABASE_PUBLIC_URL || process.env.DATABASE_URL;
  if (!url) throw Error("Configure DATABASE_PUBLIC_URL ou DATABASE_URL.");
  const db = postgres(url, { max: 1 });
  const day = today();
  try {
    const rows = await db<{ website: string; title: string; starts: string }[]>`
      select website,title,to_char(starts,'YYYY-MM-DD"T"HH24:MI') starts from radar_events
      where not sample and starts>=${day}::date - 1 order by starts`;
    const existing = rows.length
      ? rows
          .map((r) => [r.website || "-", r.title, r.starts].join(" | "))
          .join("\n")
      : "(nenhum evento cadastrado)";
    process.stdout.write(
      readFileSync("prompts/agente-eventos.md", "utf8")
        .replaceAll("{{HOJE}}", day)
        .replace("{{EXISTENTES}}", "```\n" + existing + "\n```"),
    );
  } finally {
    await db.end();
  }
}
main();
