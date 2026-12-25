import { decent } from "./safety";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { athletePhotoUrl, dropAthletePhoto, saveAthletePhoto } from "./media";
import { check, dateAdd, today } from "./shared";

export const networks = {
  instagram: {
    label: "Instagram",
    url: "https://www.instagram.com/",
    handle: /^[a-z0-9._]{1,30}$/i,
  },
  strava: {
    label: "Strava",
    url: "https://www.strava.com/athletes/",
    handle: /^[a-z0-9_-]{1,40}$/i,
  },
  tiktok: {
    label: "TikTok",
    url: "https://www.tiktok.com/@",
    handle: /^[a-z0-9._]{2,24}$/i,
  },
  youtube: {
    label: "YouTube",
    url: "https://www.youtube.com/@",
    handle: /^[a-z0-9._-]{3,30}$/i,
  },
};
export type Network = keyof typeof networks;

// Só o nome de usuário é guardado. O endereço é sempre montado aqui.
export function handleOf(network: Network, raw: string) {
  const value = raw
    .trim()
    .replace(/^(https?:\/\/)?(www\.|m\.)?[a-z]+\.com\//i, "")
    .replace(/^athletes\//i, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "")
    .replace(/^@/, "");
  if (!value) return "";
  check(
    networks[network].handle.test(value),
    "Confira o usuário do " + networks[network].label + ".",
  );
  return value;
}
const form = z.object({
  name: z.string().trim().min(2).max(60),
  bio: z.string().trim().max(160),
  city: z.string().trim().max(60),
  links: z.partialRecord(
    z.enum(["instagram", "strava", "tiktok", "youtube"]),
    z.string().max(200),
  ),
  public: z.boolean(),
  showDays: z.boolean(),
});

async function mine(me: string) {
  const r = await one(sql`select a.name,a.username,p.code,coalesce(p.public,false) as public,
    coalesce(p.show_days,false) as "showDays",coalesce(p.blocked,false) as blocked,
    coalesce(p.bio,'') as bio,coalesce(p.city,'') as city,coalesce(p.links,'{}') as links,
    p.photo,coalesce(p.days,'{}')::text[] as days
    from athletes a left join athlete_profiles p on p.athlete=a.id where a.id=${me}`);
  return { ...r, photo: r.photo ? athletePhotoUrl(r.photo) : null };
}

export async function athlete(action: string, b: any, me: string) {
  if (action === "athleteMine") return mine(me);
  if (action === "athleteSave") {
    const p = form.parse(b);
    decent(p.name, p.bio);
    const links = Object.fromEntries(
      Object.entries(p.links)
        .map(([k, v]) => [k, handleOf(k as Network, v ?? "")])
        .filter(([, v]) => v),
    );
    if (p.public)
      check(
        await one(
          sql`select from athletes where id=${me} and (birth_date is null or birth_date<=${today()}::date-interval '18 years')`,
        ),
        "O perfil público é só para maiores de 18 anos.",
      );
    const show = p.public && p.showDays;
    await q(sql`with named as (update athletes set name=${p.name} where id=${me})
      insert into athlete_profiles(athlete,public,show_days,bio,city,links)
      values(${me},${p.public},${show},${p.bio},${p.city},${JSON.stringify(links)}::jsonb)
      on conflict(athlete) do update set public=excluded.public,show_days=excluded.show_days,
      bio=excluded.bio,city=excluded.city,links=excluded.links,updated_at=now(),
      days=case when excluded.show_days then athlete_profiles.days else '{}' end`);
    return mine(me);
  }
  if (action === "athletePhoto") {
    const old = await one(
      sql`select photo from athlete_profiles where athlete=${me}`,
    );
    let photo: string | null = null;
    if (b.photo !== null) {
      const data = z
        .string()
        .max(23000)
        .regex(/^\/9j\/[A-Za-z0-9+/]+={0,2}$/)
        .parse(b.photo);
      photo = await saveAthletePhoto(data, randomUUID());
    }
    await q(sql`insert into athlete_profiles(athlete,photo) values(${me},${photo})
      on conflict(athlete) do update set photo=excluded.photo,updated_at=now()`);
    if (old?.photo) await dropAthletePhoto(old.photo);
    return mine(me);
  }
  check(action === "athleteDays", "Operação inválida.");
  const day = today();
  const days = [...new Set(z.array(z.iso.date()).max(400).parse(b.days))].filter(
    (d) => d <= day && d > dateAdd(day, -371),
  );
  const saved = await one(sql`update athlete_profiles set updated_at=now(),
    days=array(select jsonb_array_elements_text(${JSON.stringify(days)}::jsonb)::date order by 1)
    where athlete=${me} and public and show_days returning athlete`);
  return { ok: !!saved };
}

// Única leitura pública. Privado, bloqueado e inexistente respondem igual.
export async function publicAthlete(code: string) {
  if (!z.uuid().safeParse(code).success) return null;
  const r = await one(sql`select a.name,p.bio,p.city,p.links,p.photo,p.show_days as "showDays",
    case when p.show_days then p.days::text[] else '{}' end as days
    from athlete_profiles p join athletes a on a.id=p.athlete
    where p.code=${code} and p.public and not p.blocked`);
  if (!r) return null;
  return {
    name: r.name as string,
    bio: r.bio as string,
    city: r.city as string,
    photo: r.photo ? athletePhotoUrl(r.photo) : null,
    days: r.showDays ? (r.days as string[]) : null,
    links: (Object.keys(networks) as Network[])
      .filter((k) => r.links[k])
      .map((k) => ({
        label: networks[k].label,
        url: networks[k].url + encodeURIComponent(r.links[k]),
      })),
  };
}

// 26 semanas, de segunda a domingo, terminando na semana atual.
export function activityWeeks(days: string[], day = today()) {
  const active = new Set(days);
  const monday = dateAdd(day, -((new Date(day).getUTCDay() + 6) % 7));
  return Array.from({ length: 26 }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => {
      const d = dateAdd(monday, (w - 25) * 7 + i);
      return { day: d, future: d > day, done: d <= day && active.has(d) };
    }),
  );
}
