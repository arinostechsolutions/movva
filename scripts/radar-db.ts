import { linkKey, titleKey } from "../lib/agent";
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

type Draft = {
  url: string;
  title?: string;
  note?: string;
  whatsapp?: string;
  whatsappSource?: string;
  event: {
    title: string;
    city: string;
    starts?: string;
    website: string;
    place?: string;
    organizer?: string;
    price?: number | null;
  };
};
export function sameDraft(a: Draft, b: Draft) {
  const x = a.event,
    y = b.event;
  if (!x?.title || !y?.title || !x.city || !y.city) return false;
  const normalize = (v: string) => titleKey(v, "").replace(/ /g, "");
  const url = linkKey(x.website || a.url);
  return (
    !!url &&
    url === linkKey(y.website || b.url) &&
    normalize(x.title) === normalize(y.title) &&
    normalize(x.city) === normalize(y.city) &&
    (!x.starts || !y.starts || x.starts.slice(0, 10) === y.starts.slice(0, 10))
  );
}
export function combine(a: Draft, b: Draft) {
  const [base, other] = !a.event.starts && b.event.starts ? [b, a] : [a, b];
  const event = { ...base.event };
  if (!event.place && other.event.place) event.place = other.event.place;
  if (!event.organizer && other.event.organizer)
    event.organizer = other.event.organizer;
  if (event.price == null && other.event.price != null)
    event.price = other.event.price;
  const merged = { ...base, event };
  if (!base.whatsapp && other.whatsapp) {
    merged.whatsapp = other.whatsapp;
    merged.whatsappSource = other.whatsappSource || other.url;
  }
  if (other.note && !base.note?.includes(other.note))
    merged.note = (
      (base.note || "") +
      " · Conferir outra fonte (" +
      (other.event.organizer || "organização a confirmar") +
      ") · " +
      other.note
    ).slice(0, 2000);
  return merged;
}
export async function saveFinding(
  db: postgres.Sql,
  fingerprint: string,
  category: string,
  payload: object,
) {
  if (category !== "Novo evento")
    return insert(db, fingerprint, category, payload);
  return db.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(71234589)`;
    const rows = await tx<
      { id: string; payload: Draft }[]
    >`select id,payload from radar_drafts where not dismissed and category='Novo evento' for update`;
    const incoming = payload as Draft;
    const matches = rows.filter((row) => sameDraft(row.payload, incoming));
    if (matches.length === 1) {
      const old = matches[0];
      const merged = combine(old.payload, incoming);
      await tx`update radar_drafts set payload=${tx.json(merged as postgres.JSONValue)} where id=${old.id}`;
      return 0;
    }
    return insert(tx, fingerprint, category, payload);
  });
}
async function insert(
  db: postgres.Sql | postgres.TransactionSql,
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
