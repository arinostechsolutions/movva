import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import type { SQL } from "drizzle-orm";
import { readFileSync } from "node:fs";
import type { TestContext } from "node:test";
import assert from "node:assert/strict";

export async function database(t: TestContext) {
  assert.ok(
    "movvaOffline" in globalThis &&
      process.env.NODE_ENV === "test" &&
      !process.env.DATABASE_URL,
    "Use npm run qa",
  );
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec(readFileSync("schema.sql", "utf8"));
  const db = drizzle(pg);
  // Same adapter slot used by lib/db.ts. Never resolve a connection string.
  Object.defineProperty(globalThis, "movvaDb", {
    value: Promise.resolve(async (s: SQL) => (await db.execute(s)).rows),
  });
  return pg;
}

export async function catalog(t: TestContext) {
  const pg = await database(t);
  await pg.exec(`insert into radar_events(title,city,sport,place,starts,kind,info)
    select 'QA '||i, 'Araruama','Corrida','Orla QA',current_date+i,'Prova',
    '{"reports":[],"summary":"QA_PRIVATE","editorial":"QA_PRIVATE"}'
    from generate_series(1,24) i`);
  const { GET } = await import("../../app/api/events/route");
  return (query = "scope=upcoming", etag?: string) =>
    GET(
      new Request("https://qa.invalid/api/events?" + query, {
        headers: etag ? { "if-none-match": etag } : {},
      }),
    );
}
