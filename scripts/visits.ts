import { observe } from "../lib/activity";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import { territory, key, type Territory } from "../lib/territory";
type Place = Territory["places"][number];
export const offers: Record<string, string> = {
  Café: "um encontro após a corrida, com um combo de café da manhã",
  Padaria: "uma caminhada matinal com um cupom para o café da manhã",
  Ciclismo: "um desafio de pedal com desconto na revisão da bicicleta",
  Esportes: "um desafio de treinos em equipe com uma experiência na unidade",
  Moda: "um desafio de caminhada com desconto em peças selecionadas",
  Calçados:
    "um desafio de quilômetros com um cupom para o próximo par de tênis",
  Restaurante:
    "um almoço pós-prova com benefício para quem participar do desafio",
  Sorveteria: "uma caminhada na orla com um cupom para um sorvete",
  Hospedagem:
    "um fim de semana de prova com saída tardia para os participantes",
  Academia: "um desafio de frequência com aula experimental",
  Supermercado: "um desafio de caminhada com um cupom para uma cesta de frutas",
  Farmácia: "uma campanha de proteção solar para quem treina ao ar livre",
  Drogaria: "uma campanha de cuidados com a pele para os treinos ao ar livre",
};
export const unit =
  "https://lojas.reidomate.com.br/rei-do-mate-centro-araruama-rj";
export function instagram(value: string) {
  const m =
    /^https:\/\/(?:www\.)?instagram\.com\/([a-z0-9._]{1,30})\/?(?:\?.*)?$/i.exec(
      value,
    );
  if (
    m &&
    !/^(p|stories|reels?|explore|accounts|direct|tv|share|about)$/i.test(m[1])
  )
    return "https://www.instagram.com/" + m[1] + "/";
}
function businessPhone(v: string) {
  const n = v.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  return /^22(?:9\d{8}|[2-5]\d{7})$/.test(n) ? n : undefined;
}
export function official(html: string): Channels {
  if (!/araruama/i.test(html) || !/jaci marchon/i.test(html)) return {};
  return {
    phone: businessPhone(html.match(/href=["']tel:([+\d() -]+)/i)?.[1] || ""),
    profile: instagram(
      html.match(/https:\/\/(?:www\.)?instagram\.com\/[\w.]+/i)?.[0] || "",
    ),
    network: true,
    source: unit,
    detail:
      "Unidade do Shopping Jaci Marchon, no Centro. A marca oferece mate e lanches.",
  };
}
type Channels = {
  phone?: string;
  profile?: string;
  network?: boolean;
  source?: string;
  detail?: string;
};
export function proposal(
  p: Pick<Place, "name" | "category">,
  unitVerified = false,
) {
  const idea = unitVerified
    ? "um desafio de caminhada na orla com um combo de mate e lanche no Shopping Jaci Marchon"
    : offers[p.category] ||
      "um desafio patrocinado com um benefício exclusivo para a comunidade";
  return (
    "Oi, equipe " +
    p.name +
    "! Somos da MOVVA, plataforma que reúne corridas e desafios na Região dos Lagos. Pensamos em " +
    idea +
    ". A marca aparece como patrocinadora no app e vocês acompanham participações e resgates pelo painel. Podemos conversar sobre um piloto em Araruama? https://movvaaplicativo.com.br/patrocinar"
  );
}
export function fromTags(p: Place, t: Record<string, string>): Channels {
  if (
    !t.name ||
    key(t.name) !== key(p.name) ||
    (t["addr:city"] && !/araruama/i.test(t["addr:city"]))
  )
    return {};
  const ig = t["contact:instagram"] || t.instagram || "";
  return {
    phone: businessPhone(t["contact:phone"] || t.phone || ""),
    profile: instagram(
      /^@?[a-z0-9._]+$/i.test(ig)
        ? "https://instagram.com/" + ig.replace(/^@/, "")
        : ig,
    ),
    source: "https://www.openstreetmap.org/node/" + p.id.slice(4, -1),
  };
}
async function get(url: string) {
  const res = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    headers: { "User-Agent": "MOVVA/1.0 (https://movvaaplicativo.com.br)" },
  });
  if (!res.ok) throw Error("Fonte");
  return res;
}
export async function visits() {
  const slot = await one(
    sql`update office_policy set visit_check=now() where not paused and (visit_check is null or visit_check<now()-interval '1 hour') returning id`,
  );
  if (!slot) return;
  const { places } = await territory();
  const batch = places
    .filter(
      (p) =>
        !p.brand &&
        ["Validar", "Identificado"].includes(p.stage) &&
        (!p.visit || Date.parse(p.visit.attempted) < Date.now() - 7 * 86400000),
    )
    .sort(
      (a, b) =>
        Number(b.stage === "Validar") - Number(a.stage === "Validar") ||
        Number(b.id === "osm-99462831971") -
          Number(a.id === "osm-99462831971") ||
        Number(!!b.study) - Number(!!a.study) ||
        Number(!!offers[b.category]) - Number(!!offers[a.category]),
    )
    .slice(0, 3);
  if (!batch.length) return;
  return observe("sales", async () => {
    const ids = batch
      .filter((p) => /^osm-\d+1$/.test(p.id))
      .map((p) => p.id.slice(4, -1));
    const nodes = new Map<string, Record<string, string>>();
    if (ids.length) {
      try {
        const query =
          "[out:json][timeout:6];node(id:" + ids.join(",") + ");out body;";
        const body = await (
          await get(
            "https://overpass-api.de/api/interpreter?data=" +
              encodeURIComponent(query),
          )
        ).json();
        for (const node of body.elements)
          nodes.set(String(node.id), node.tags || {});
      } catch {
        console.warn("Visitas · consulta cartográfica indisponível");
      }
    }
    for (const p of batch) {
      let channels: Channels = {};
      if (nodes.has(p.id.slice(4, -1)))
        channels = fromTags(p, nodes.get(p.id.slice(4, -1))!);
      if (p.id === "osm-99462831971" && key(p.name) === "reidomate") {
        try {
          const verified = official(await (await get(unit)).text());
          if (verified.source) channels = verified;
        } catch {
          console.warn("Visitas · unidade indisponível");
        }
      }
      const report = {
        ...channels,
        name: p.name,
        category: p.category,
        proposal: proposal(p, channels.source === unit),
      };
      await q(
        sql`insert into territory_visits(id,report) select ${p.id},${JSON.stringify(report)}::jsonb from office_policy where not paused on conflict(id) do update set attempted=now(),report=case when excluded.report ? 'source' then excluded.report else territory_visits.report end, visited=case when excluded.report ? 'source' then now() else territory_visits.visited end`,
      );
    }
    console.log("Visitas virtuais · negócios analisados", batch.length);
  });
}
