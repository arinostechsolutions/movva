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
