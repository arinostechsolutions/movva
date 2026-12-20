import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { validPost, dayOf, type Edition } from "./creative";
import { check, today } from "./shared";

export async function editions(): Promise<Edition[]> {
  return q(
    sql`select n,brief,(brief->>'idea')::int idea,published,reach,visits,signups,returns from creative_organic order by n desc`,
  );
}
export async function recordOrganic(raw: unknown) {
  const { campaign, event } = z
    .object({
      campaign: z.string().refine(validPost),
      event: z.enum(["visit", "return7"]),
    })
    .parse(raw);
  const field = event === "visit" ? sql`visits` : sql`returns`;
  await q(
    sql`update creative_organic set ${field}=${field}+1 where campaign=${campaign}`,
  );
  return {};
}
export async function updateEdition(raw: unknown) {
  const { n, published, reach } = z
    .object({
      n: z.number().int().min(1).max(30),
      published: z.boolean(),
      reach: z.number().int().min(0).max(100000000).nullable(),
    })
    .parse(raw);
  check(
    await one(
      sql`update creative_organic set published=${published},reach=${published ? reach : null} where n=${n} returning n`,
    ),
    "Peça ainda indisponível.",
  );
  return {};
}
export async function creativeSummary(day = today()) {
  const n = dayOf(day);
  if (n < 1 || n > 37) return "";
  const rows = await editions(),
    current = rows.find((r) => r.n === n);
  const live = rows.filter((r) => r.published);
  const sum = (field: "visits" | "signups" | "returns") =>
    live.reduce((a, r) => a + r[field], 0);
  return [
    "Creative Studio · MOVVA 1000",
    live.length +
      " publicações confirmadas · " +
      sum("visits") +
      " visitas · " +
      sum("signups") +
      " cadastros · " +
      sum("returns") +
      " retornos D7",
    current
      ? "D" +
        n +
        " · " +
        current.brief.theme +
        " · " +
        current.brief.hook +
        " " +
        current.brief.body +
        " " +
        current.brief.cta +
        " " +
        current.brief.url
      : n > 30
        ? "Acompanhamento de retornos."
        : "Aguardando produção.",
  ].join("\n");
}
