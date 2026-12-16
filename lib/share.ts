// Public data for a shareable challenge link (/desafio/[id]): a personal goal (slug)
// or an approved sponsor campaign (uuid). Nothing private is exposed.
import { sql } from "drizzle-orm";
import { one } from "./db";
import { goals } from "./goals";

export type SharedChallenge = {
  id: string;
  title: string;
  text: string;
  sport?: string;
  sponsor?: string;
  logo?: string;
  banner?: string;
  benefit?: string;
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const https = (u?: string | null) =>
  u?.startsWith("https://") ? u : undefined;

export async function sharedChallenge(
  id: string,
): Promise<SharedChallenge | null> {
  const goal = goals.find((g) => g.id === id);
  if (goal)
    return {
      id,
      title: goal.title,
      text: goal.proposal,
      sport: goal.sport,
    };
  if (!uuid.test(id)) return null;
  const s =
    await one(sql`select t.id,t.title,t.proposal,t.benefit,t.banner,p.name,p.logo
 from challenge_slots t join coupons c on c.id=t.coupon join sponsors p on p.id=c.sponsor
 where t.id=${id} and t.status in ('approved','paused')`);
  if (!s) return null;
  return {
    id,
    title: s.title,
    text: s.proposal,
    sponsor: s.name,
    logo: https(s.logo),
    banner: https(s.banner),
    benefit: s.benefit || undefined,
  };
}

export const appUrl = () =>
  (process.env.NEXT_PUBLIC_APP_URL || "https://movva-production.up.railway.app")
    .trim()
    .replace(/\/$/, "");
