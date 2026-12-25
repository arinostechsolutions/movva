import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { goals } from "./goals";
import { check } from "./shared";

// Plano e treinos na conta. Só entra o que foi registrado na MOVVA: nada lido do Apple Saúde ou do Garmin.
export const consentFrom = "2026-12-25.2";
const LIMIT = 400;
const run = z.object({
  day: z.iso.date(),
  title: z.string().min(1).max(120),
  duration: z.number().min(0).max(1440),
  seconds: z.number().min(0).max(86400).optional(),
  end: z.number().min(0).optional(),
  km: z.number().min(0).max(300).optional(),
  walk: z.boolean().optional(),
  level: z.number().min(0).max(20).nullable().optional(),
  partial: z.boolean().optional(),
  plannedMinutes: z.number().min(0).max(1440).optional(),
  rating: z.enum(["easy", "ok", "hard"]).optional(),
  manual: z.boolean().optional(),
});
type Run = z.infer<typeof run>;
type Row = {
  off: boolean; agreed: boolean; rev: number; profile: Record<string, unknown> | null; profile_at: number;
  earned: Record<string, boolean>; runs: Run[]; gone: string[];
};
export const runKey = (r: Pick<Run, "day" | "end" | "duration" | "title">) => [r.day, r.end || 0, r.duration, r.title].join("|");
// Medidas do corpo e ajustes do aparelho não saem dele. Nascimento, gênero e cidade já ficam no cadastro.
const kept = ["height", "weight", "birthDate", "gender", "uf", "homeCity", "autoRuns", "sendWatch", "gps", "healthMask"];
function cleanProfile(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || (raw as { ready?: unknown }).ready !== true) return null;
  const clean = Object.fromEntries(Object.entries(raw).filter(([k]) => !kept.includes(k)));
  check(JSON.stringify(clean).length < 60000, "Plano grande demais para guardar.");
  return clean;
}
const read = (me: string) =>
  one(sql`select t.off,t.agreed is not null as agreed,t.rev,t.profile,t.profile_at::float8 as profile_at,t.earned,t.runs,t.gone from athlete_training t where t.athlete=${me}`) as Promise<Row | undefined>;

export async function training(action: string, b: Record<string, unknown>, me: string) {
  if (action === "trainingOff") {
    const off = z.boolean().parse(b.off);
    // Desligar apaga a cópia da conta. O aparelho continua com a dele.
    await one(sql`insert into athlete_training(athlete,off,agreed) values(${me},${off},${off ? null : sql`now()`})
      on conflict(athlete) do update set off=${off},agreed=${off ? null : sql`now()`},profile=null,profile_at=0,earned='{}',runs='[]',gone='{}',rev=athlete_training.rev+1,updated=now() returning rev`);
    return { off };
  }
  const input = z
    .object({
      agree: z.literal(true).optional(),
      wipe: z.literal(true).optional(),
      rev: z.number().int().optional(),
      last: z.iso.date().optional(),
      profileAt: z.number().min(0).default(0),
      earned: z.object({ first: z.boolean(), week: z.boolean(), month: z.boolean() }).partial().default({}),
      runs: z.array(z.unknown()).max(LIMIT + 50).default([]),
      erased: z.array(z.string().max(220)).max(LIMIT + 50).default([]),
    })
    .parse(b);
  const sent = input.runs.flatMap((r) => run.safeParse(r).data ?? []);
  const plan = cleanProfile(b.profile);
  for (let attempt = 0; attempt < 4; attempt++) {
    const old = await read(me);
    if (old?.off) return { off: true };
    if (!old?.agreed && !input.agree) {
      // Quem aceitou a política nova no cadastro não precisa responder de novo.
      const a = await one(sql`select coalesce(terms_version,'')>=${consentFrom} as ok from athletes where id=${me}`);
      if (!a?.ok) return { ask: true };
    }
    const row: Row = old ?? { off: false, agreed: false, rev: 0, profile: null, profile_at: 0, earned: {}, runs: [], gone: [] };
    const now = Date.now();
    let theirs = false;
    let next: Pick<Row, "profile" | "profile_at" | "earned" | "runs" | "gone">;
    if (input.wipe) {
      next = { profile: null, profile_at: now, earned: {}, runs: [], gone: [...new Set([...row.gone, ...row.runs.map(runKey), ...sent.map(runKey)])].slice(-1500) };
    } else {
      const gone = new Set([...row.gone, ...input.erased]);
      const runs = new Map(row.runs.map((r) => [runKey(r), r]));
      for (const r of sent) runs.set(runKey(r), { ...runs.get(runKey(r)), ...r });
      for (const k of gone) runs.delete(k);
      const list = [...runs.values()].sort((x, y) => y.day.localeCompare(x.day) || (y.end || 0) - (x.end || 0)).slice(0, LIMIT);
      // 1 = primeiro envio deste aparelho. Vence só se o treino mais recente estiver nele.
      const at = Math.min(now, input.profileAt === 1 && (!row.profile_at || (row.runs[0]?.day ?? "") < (input.last ?? "")) ? now : input.profileAt);
      const mine = !!plan && at > row.profile_at;
      theirs = !mine && input.profileAt < row.profile_at;
      const flags = Object.fromEntries(["first", "week", "month"].filter((k) => row.earned[k] || input.earned[k as "first"]).map((k) => [k, true]));
      next = { profile: mine ? plan : row.profile, profile_at: mine ? at : row.profile_at, earned: flags, runs: list, gone: [...gone].slice(-1500) };
    }
    const same = old && JSON.stringify([old.profile, old.profile_at, old.earned, old.runs, old.gone]) === JSON.stringify([next.profile, next.profile_at, next.earned, next.runs, next.gone]);
    const answer = (rev: number) => (input.rev === rev ? { rev } : { rev, theirs, profile: next.profile, profileAt: next.profile_at, earned: next.earned, runs: next.runs, gone: next.gone });
    if (same && old.agreed) return answer(old.rev);
    const values = [JSON.stringify(next.profile), JSON.stringify(next.earned), JSON.stringify(next.runs), JSON.stringify(next.gone)];
    // Dois aparelhos ao mesmo tempo: quem chegou depois relê e junta de novo.
    const saved = old
      ? await one(sql`update athlete_training set agreed=coalesce(agreed,now()),profile=${values[0]}::jsonb,profile_at=${next.profile_at}::float8::bigint,earned=${values[1]}::jsonb,runs=${values[2]}::jsonb,
          gone=array(select jsonb_array_elements_text(${values[3]}::jsonb)),rev=rev+1,updated=now() where athlete=${me} and rev=${old.rev} and not off returning rev`)
      : await one(sql`insert into athlete_training(athlete,agreed,profile,profile_at,earned,runs,gone,rev) values(${me},now(),${values[0]}::jsonb,${next.profile_at}::float8::bigint,${values[1]}::jsonb,${values[2]}::jsonb,
          array(select jsonb_array_elements_text(${values[3]}::jsonb)),1) on conflict(athlete) do nothing returning rev`);
    if (saved) return answer(saved.rev);
  }
  check(false, "Não foi possível guardar agora. Vamos tentar de novo.");
}

const outdoor = z.array(z.object({ day: z.iso.date(), walk: z.boolean(), minutes: z.number().min(0).max(1440) })).max(60);
// Treino feito marca o desafio pessoal. Vale da adesão até hoje e respeita quem desfez o dia.
export async function autoGoal(raw: unknown, me: string, today: string) {
  const done = outdoor.parse(raw).filter((x) => x.day <= today);
  const fits: Record<string, (x: (typeof done)[number]) => boolean> = {
    passo: (x) => x.walk && x.minutes >= 10,
    ritmo: (x) => !x.walk && x.minutes >= 5,
    lagos: (x) => x.minutes >= 5,
  };
  for (const g of goals) {
    const days = fits[g.id] ? [...new Set(done.filter(fits[g.id]).map((x) => x.day))].sort() : [];
    if (!days.length) continue;
    await one(sql`update personal_challenges p set days=(select array_agg(d order by d) from (
        select unnest(p.days) as d union all
        select d from (select d from jsonb_array_elements_text(${JSON.stringify(days)}::jsonb) x(v),lateral (select v::date as d) y
          where d>=p.joined and not d=any(p.days) and not d=any(p.undone) order by d limit greatest(0,${g.goal}-cardinality(p.days))) n) z)
      where athlete=${me} and slug=${g.id} and cardinality(p.days)<${g.goal}
        and exists(select from jsonb_array_elements_text(${JSON.stringify(days)}::jsonb) x(v) where v::date>=p.joined and not v::date=any(p.days) and not v::date=any(p.undone)) returning slug`);
  }
  return {
    personal: await q(sql`select slug,cardinality(days)::int as count,${today}::date=any(days) as marked from personal_challenges where athlete=${me}`),
  };
}
