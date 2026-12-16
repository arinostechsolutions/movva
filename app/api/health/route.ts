import { sql } from "drizzle-orm";
import { one } from "../../../lib/db";
export async function GET() {
  try {
    await one(sql`select outcome from challenge_slots limit 1`);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
