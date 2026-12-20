import { observe } from "../lib/activity";
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { sql } from "drizzle-orm";
import { q, one } from "../lib/db";
import { inside } from "../lib/territory";
import border from "../lib/araruama.json";
const kinds: Record<string, string> = {
  cafe: "Café",
  bakery: "Padaria",
  restaurant: "Restaurante",
  pharmacy: "Farmácia",
  chemist: "Drogaria",
  ice_cream: "Sorveteria",
  sports: "Esportes",
  bicycle: "Ciclismo",
  nutrition_supplements: "Suplementos",
  outdoor: "Esportes",
  shoes: "Calçados",
  clothes: "Moda",
  fitness_centre: "Academia",
  sports_centre: "Esportes",
  hotel: "Hospedagem",
  guest_house: "Hospedagem",
  physiotherapist: "Fisioterapia",
  supermarket: "Supermercado",
};
export function extractPlaces(buf: Uint8Array, x: number, y: number) {
  const layer = new VectorTile(new PbfReader(buf)).layers.poi;
  const points = [];
  for (let i = 0; i < (layer?.length || 0); i++) {
    const f = layer.feature(i),
      name = f.properties.name,
      kind = String(f.properties.subclass);
    if (
      !Object.hasOwn(kinds, kind) ||
      !f.id ||
      typeof name !== "string" ||
      name.length > 100 ||
      name.length < 2
    )
      continue;
    const geom = f.toGeoJSON(x, y, 14).geometry;
    if (geom.type !== "Point") continue;
    const [lng, lat] = geom.coordinates;
    if (inside(lat, lng))
      points.push({ id: "osm-" + f.id, name, category: kinds[kind], lat, lng });
  }
  return points;
}
const px = (v: number) => Math.floor((16384 * (v + 180)) / 360);
const py = (v: number) =>
  Math.floor(8192 * (1 - Math.asinh(Math.tan((v * Math.PI) / 180)) / Math.PI));
const vertices = border[0].map(([lng, lat]) => px(lng) + "/" + py(lat));
export const cells: string[] = [];
for (let x = px(-42.45); x <= px(-42.13); x++)
  for (let y = py(-22.55); y <= py(-22.94); y++) {
    const lng = ((x + 0.5) * 360) / 16384 - 180,
      lat =
        (Math.atan(Math.sinh(Math.PI * (1 - (y + 0.5) / 8192))) * 180) /
        Math.PI;
    if (inside(lat, lng) || vertices.includes(x + "/" + y))
      cells.push(x + "/" + y);
  }
cells.sort((a, b) => {
  const dist = (s: string) => {
    const [x, y] = s.split("/").map(Number);
    return Math.hypot(x - 6265, y - 9261);
  };
  return dist(a) - dist(b);
});
async function get(url: string) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(9500),
    redirect: "error",
  });
  if (!res.ok) throw Error("Atlas");
  return res;
}
export async function atlas() {
  const slot = await one(
    sql`update office_policy set atlas_check=now() where not paused and (atlas_check is null or atlas_check<now()-interval '6 hours') returning id`,
  );
  if (!slot) return;
  const history = await q(
    sql`select cell from territory_tiles where checked>now()-interval '14 days'`,
  );
  const pending = cells
    .filter((k) => !history.some((p) => p.cell === k))
    .slice(0, 5);
  if (!pending.length) return;
  return observe("geo", async () => {
    const base = (
      await (await get("https://tiles.openfreemap.org/planet")).json()
    ).tiles[0];
    if (
      !/^https:\/\/tiles\.openfreemap\.org\/planet\/[a-zA-Z0-9_-]+\/\{z\}\/\{x\}\/\{y\}\.pbf$/.test(
        base,
      )
    )
      throw Error("URL");
    let n = 0;
    for (const cell of pending) {
      try {
        const [x, y] = cell.split("/").map(Number);
        const res = await get(base.replace("{z}", "14").replace("{x}/{y}", cell));
        const points = extractPlaces(
          new Uint8Array(await res.arrayBuffer()),
          x,
          y,
        );
        await q(
          sql`insert into territory_tiles(cell,points) select ${cell},${JSON.stringify(points)}::jsonb from office_policy where not paused on conflict(cell) do update set points=excluded.points,checked=now()`,
        );
        n += points.length;
      } catch {
        console.warn("Mapa indisponível", cell);
      }
    }
    console.log("Araruama · registros cartográficos", n);
  });
}
