import { sql } from "drizzle-orm";
import { z } from "zod";
import cities from "../public/cidades.json";
import { one, q } from "./db";
import { check, today } from "./shared";

// Municípios do IBGE por estado. O mesmo arquivo atende o formulário e a validação.
const list = cities as Record<string, string[]>;
export const homePlace = z
  .object({ uf: z.string().max(2), homeCity: z.string().max(60) })
  .refine((v) => Object.hasOwn(list, v.uf) && list[v.uf].includes(v.homeCity), "Escolha o estado e a cidade.");
export type HomePlace = z.infer<typeof homePlace>;

// Apps antigos não enviam a cidade no cadastro. Se vier, precisa ser válida.
export const givenPlace = (b: Record<string, unknown>) => (b.uf || b.homeCity ? homePlace.parse({ uf: b.uf, homeCity: b.homeCity }) : null);
export async function saveHome(athlete: string, place: HomePlace) {
  check(
    await one(sql`update athletes set uf=${place.uf},home_city=${place.homeCity} where id=${athlete} and email is not null returning id`),
    "Entre na sua conta.",
  );
  return { ok: true, ...place };
}
// Painel: só totais por cidade, sem identificar ninguém.
export async function cityReport(day = today()) {
  const [total, rows] = await Promise.all([
    one(sql`select count(*)::int as accounts,count(home_city)::int as informed from athletes where email is not null`),
    q(sql`select uf,home_city as city,count(*)::int as athletes,
      count(*) filter (where created_at>=(${day}::date-30)::timestamp at time zone 'America/Sao_Paulo')::int as recent,
      (select count(*)::int from radar_events e where e.kind='Prova' and not coalesce(e.sample,false) and e.registration<>'Cancelado' and e.starts>=${day}::date
        and (lower(e.city)=lower(a.home_city||' ('||a.uf||')') or (a.uf='RJ' and lower(e.city)=lower(a.home_city)))) as races
      from athletes a where email is not null and home_city is not null group by uf,home_city order by athletes desc,uf,home_city`),
  ]);
  return { ...total, rows };
}
