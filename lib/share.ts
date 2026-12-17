// Public data for a shareable challenge link (/desafio/[id]): a personal goal (slug)
// or an approved sponsor campaign (uuid). Nothing private is exposed.
import { sql } from "drizzle-orm";
import { one } from "./db";
import { goals } from "./goals";
import { logoUrl } from "./media";
import { today } from "./shared";

export type SharedChallenge = {
  id: string;
  title: string;
  text: string;
  sport?: string;
  sponsor?: string;
  logo?: string;
  banner?: string;
  benefit?: string;
  open: boolean;
};

const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
// The database keeps the Cloudinary id, not the address.
const image = (id?: string | null, banner = false) =>
  id ? logoUrl(id, banner) : undefined;

// Links pasted in chats may gain punctuation or capitals: keep only the id.
export function challengeId(raw: string) {
  const found = raw.match(uuid)?.[0].toLowerCase();
  return found ?? raw.toLowerCase().match(/^[a-z]+/)?.[0] ?? "";
}

export async function sharedChallenge(
  raw: string,
): Promise<SharedChallenge | null> {
  const id = challengeId(raw);
  const goal = goals.find((g) => g.id === id);
  if (goal)
    return {
      id,
      title: goal.title,
      text: goal.proposal,
      sport: goal.sport,
      open: true,
    };
  if (!uuid.test(id)) return null;
  const s =
    await one(sql`select t.id,t.title,t.proposal,t.benefit,t.banner,p.name,p.logo,
 (t.status='approved' and c.active and m.month=${today().slice(0, 7) + "-01"}::date and (t.benefit<>'' or (t.outcome is null and (now() at time zone 'America/Sao_Paulo')<(t.giveaway->>'deadline')::timestamp))) as open
 from challenge_slots t join coupons c on c.id=t.coupon join sponsors p on p.id=c.sponsor join challenges m on m.id=t.challenge
 where t.id=${id} and t.status in ('approved','paused')`);
  if (!s) return null;
  return {
    id,
    title: s.title,
    text: s.proposal,
    sponsor: s.name,
    logo: image(s.logo),
    banner: image(s.banner, true),
    benefit: s.benefit || undefined,
    open: !!s.open,
  };
}

export const appUrl = () =>
  (process.env.NEXT_PUBLIC_APP_URL || "https://movva-production.up.railway.app")
    .trim()
    .replace(/\/$/, "");
