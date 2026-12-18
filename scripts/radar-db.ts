import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

// Drizzle replaces postgres.js JSON serializers on the client it receives.
export async function withRadarOrm<T>(
  url: string,
  work: (orm: ReturnType<typeof drizzle>) => Promise<T>,
) {
  const client = postgres(url, { max: 1 });
  try {
    return await work(drizzle(client));
  } finally {
    await client.end();
  }
}

export async function saveFinding(
  db: postgres.Sql,
  fingerprint: string,
  category: string,
  payload: object,
) {
  const added =
    await db`insert into radar_drafts(fingerprint,category,payload) values(${fingerprint},${category},${db.json(payload as postgres.JSONValue)}) on conflict(fingerprint) do update set payload=radar_drafts.payload ||
 jsonb_build_object('whatsapp',excluded.payload->'whatsapp','whatsappSource',excluded.payload->'url'), created=now()
 where not radar_drafts.dismissed and excluded.payload->>'whatsapp' is not null
 and radar_drafts.payload->>'whatsapp' is null and radar_drafts.payload->'event' is not null returning id`;
  return added.length;
}
