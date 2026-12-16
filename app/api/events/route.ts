// Public, cacheable event catalog. Same data for every visitor, so one DB query
// per key per minute serves all users; browsers revalidate with ETag (304).
import { createHash } from "node:crypto";
import { z } from "zod";
import { catalogPage, catalogItem, organizers } from "../../../lib/reviews";

const TTL = 60_000;
const memo = new Map<string, { at: number; body: string; etag: string }>();
const query = z.union([
  z.object({ scope: z.literal("upcoming") }),
  z.object({
    scope: z.literal("past"),
    cursor: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}\|[0-9a-f-]{36}$/i)
      .optional(),
  }),
  z.object({ scope: z.literal("organizers") }),
  z.object({ scope: z.literal("item"), id: z.uuid() }),
]);

async function read(q: z.infer<typeof query>) {
  if (q.scope === "organizers") return { items: await organizers() };
  if (q.scope === "item") return { item: await catalogItem(q.id) };
  if (q.scope === "past" && q.cursor) {
    const [starts, id] = q.cursor.split("|");
    return catalogPage("past", { starts, id });
  }
  return catalogPage(q.scope);
}

export async function GET(req: Request) {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const parsed = query.safeParse({ scope: "upcoming", ...params });
  if (!parsed.success)
    return Response.json({ error: "Consulta inválida." }, { status: 400 });
  const key = JSON.stringify(parsed.data);
  let hit = memo.get(key);
  if (!hit || Date.now() - hit.at > TTL) {
    const body = JSON.stringify(await read(parsed.data));
    hit = {
      at: Date.now(),
      body,
      etag: '"' + createHash("sha1").update(body).digest("base64url") + '"',
    };
    if (memo.size > 500) memo.clear();
    memo.set(key, hit);
  }
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "public, max-age=60, stale-while-revalidate=600",
    ETag: hit.etag,
  };
  if (req.headers.get("if-none-match") === hit.etag)
    return new Response(null, { status: 304, headers });
  return new Response(hit.body, { headers });
}
