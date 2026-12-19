import { sql } from "drizzle-orm";
import { z } from "zod";
import city from "./araruama.json";

import { one, q } from "./db";
import { check } from "./shared";
import type { Lead } from "../scripts/agent-plan";

export const stages = [
  "Identificado",
  "Validar",
  "Proposta",
  "Em conversa",
  "Arquivado",
] as const;
export function inside(lat: number, lng: number) {
  let ok = false;
  const ring = city[0];
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = ring[i - 1],
      [c, d] = ring[i];
    if (b > lat !== d > lat && lng < ((c - a) * (lat - b)) / (d - b) + a)
      ok = !ok;
  }
  return ok;
}
const pin = z
  .object({ lat: z.number(), lng: z.number() })
  .refine((p) => inside(p.lat, p.lng));
const edit = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("office"), pin }),
  z.object({
    mode: z.literal("place"),
    pin,
    name: z.string().trim().min(2).max(95),
    category: z.string().trim().min(2).max(45),
  }),
  z.object({
    mode: z.literal("stage"),
    id: z.string().max(80),
    stage: z.enum(stages),
  }),
]);
export const key = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\bararuama\b|\brj\b/g, "")
    .replace(/[^a-z0-9]/g, "");
type Point = {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
};
export function joinResearch(
  points: Point[],
  leads: Lead[],
  brands: string[],
  states: Record<string, string>,
) {
  const local = leads.filter(
    (l) =>
      /\bararuama\b/i.test(l.title) &&
      !/saquarema/i.test(l.title) &&
      /^https:\/\//i.test(l.url),
  );
  const used = new Set<Lead>();
  const places = points.map((p) => {
    const k = key(p.name);
    const brand = brands.some((b) => key(b) === k);
    const study =
      k.length >= 4 && points.filter((t) => key(t.name) === k).length === 1
        ? local.find((l) => key(l.title) === k)
        : undefined;
    if (study) used.add(study);
    return { ...p, brand, study, stage: states[p.id] || stages[0] };
  });
  return { places, unmapped: local.filter((l) => !used.has(l)) };
}
export type Visit = {
  at: string;
  attempted: string;
  phone?: string;
  profile?: string;
  network?: boolean;
  source?: string;
  detail?: string;
  proposal: string;
};
export async function territory(input?: unknown) {
  const tiles = await q(
    sql`select points,checked::date::text as day from territory_tiles order by checked desc`,
  );
  const unique = new Map<string, Point>();
  for (const tile of tiles)
    for (const p of tile.points as Point[]) {
      if (
        !unique.has(p.id) &&
        ![...unique.values()].some(
          (t) =>
            key(t.name) === key(p.name) &&
            Math.hypot(t.lat - p.lat, t.lng - p.lng) < 0.001,
        )
      )
        unique.set(p.id, p);
    }
  const dataset = {
    date: tiles[0]?.day || "aguardando coleta",
    places: [...unique.values()],
  };
  const b = input ? edit.parse(input) : null;
  if (b?.mode === "office")
    await q(
      sql`update office_policy set headquarters=${JSON.stringify(b.pin)}::jsonb where id=1`,
    );
  if (b?.mode === "place") {
    const point = { ...b.pin, name: b.name, category: b.category };
    const k = key(b.name);
    check(
      k.length >= 2 &&
        !dataset.places.some(
          (p) =>
            key(p.name) === k &&
            Math.hypot(p.lat - b.pin.lat, p.lng - b.pin.lng) < 0.001,
        ),
      "Confira o nome ou o ponto já existente.",
    );
    const created = await one(
      sql`insert into territory_points(id,point) values(gen_random_uuid()::text,${JSON.stringify(point)}::jsonb) on conflict do nothing returning id`,
    );
    check(created, "Ponto já cadastrado.");
  }
  if (b?.mode === "stage") {
    check(
      dataset.places.some((p) => p.id === b.id) ||
        (await one(
          sql`select id from territory_points where id=${b.id} and point is not null`,
        )),
      "Ponto inválido.",
    );
    await q(
      sql`insert into territory_points(id,stage) values(${b.id},${b.stage}) on conflict(id) do update set stage=excluded.stage`,
    );
  }
  const [points, brands, history, policy] = await Promise.all([
    q(sql`select id,point,stage from territory_points`),
    q(sql`select name from sponsors`),
    q(
      sql`select payload->'leads' leads from growth_jobs where kind='Pesquisa' and payload is not null order by day desc limit 90`,
    ),
    one(sql`select headquarters,paused from office_policy where id=1`),
  ]);
  const visits = new Map<string, Visit>(
    (
      await q(sql`select id,report,visited,attempted from territory_visits`)
    ).map((v) => [
      v.id,
      { ...v.report, at: v.visited, attempted: v.attempted },
    ]),
  );
  const results = joinResearch(
    [
      ...dataset.places,
      ...points.filter((p) => p.point).map((p) => ({ ...p.point, id: p.id })),
    ],
    history.flatMap((r) => r.leads || []),
    brands.map((b) => b.name),
    Object.fromEntries(points.map((p) => [p.id, p.stage])),
  );
  return {
    headquarters: policy.headquarters as { lat: number; lng: number },
    paused: Boolean(policy.paused),
    coverage: tiles.length,
    date: dataset.date,
    unmapped: results.unmapped,
    places: results.places.map((p) => ({ ...p, visit: visits.get(p.id) })),
  };
}
export type Territory = Awaited<ReturnType<typeof territory>>;
export async function targets(day: string) {
  const data = await territory();
  if (data.paused) return "";
  const list = data.places.filter(
    (p) =>
      !p.brand && !p.study && ["Validar", "Identificado"].includes(p.stage),
  );
  const start =
    (Math.floor(Date.parse(day) / 86400000) * 3) % Math.max(list.length, 1);
  const batch = [...list.slice(start), ...list.slice(0, start)]
    .sort(
      (a, b) => Number(b.stage === "Validar") - Number(a.stage === "Validar"),
    )
    .slice(0, 3);
  return batch
    .map((p) => p.name.replace(/[^a-zA-ZÀ-ÿ0-9 ]/g, " ").slice(0, 45))
    .join(", ");
}
