import { observe } from "../lib/activity";
import { sql } from "drizzle-orm";
import { readFileSync } from "node:fs";
import { loadSync } from "opentype.js";
import sharp from "sharp";
import { dayOf, scriptFor, type Brief } from "../lib/creative";
import { editions } from "../lib/creative-store";
import { one } from "../lib/db";
import { today } from "../lib/shared";

export async function story(b: Brief) {
  const font = loadSync(
    "node_modules/@fontsource/anton/files/anton-latin-400-normal.woff",
  );
  const logo = readFileSync("public/movva.svg", "utf8")
    .split('aria-label="MOVVA">')[1]
    .split("</svg>")[0];
  const words = b.hook.toUpperCase().split(" ");
  let cut = 1,
    best = Infinity;
  for (let i = 1; i < words.length; i++) {
    const score = Math.abs(
      font.getAdvanceWidth(words.slice(0, i).join(" "), 100) -
        font.getAdvanceWidth(words.slice(i).join(" "), 100),
    );
    if (score < best) {
      cut = i;
      best = score;
    }
  }
  const lines = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
  const size = Math.min(
    120,
    ...lines.map((l) => 92000 / font.getAdvanceWidth(l, 100)),
  );
  const path = (s: string, x: number, y: number, h: number, color = "white") =>
    `<path fill="${color}" d="${font.getPath(s, x, y, h).toPathData(1)}"/>`;
  const y = b.photo === 0 ? 405 : 1260;
  const overlay =
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920">
 <defs><linearGradient id="fade" x2="0" y2="1">
 <stop stop-color="#060b10" stop-opacity=".8"/>
 <stop offset=".32" stop-color="#060b10" stop-opacity="${b.photo === 0 ? 0.39 : 0}"/>
 <stop offset="${b.photo === 0 ? 0.60 : 0.52}" stop-opacity="0"/>
 <stop offset="0.71" stop-color="#060b10" stop-opacity=".54"/>
 <stop offset="0.82" stop-color="#060b10" stop-opacity=".14"/>
 <stop offset="1" stop-color="#060b10" stop-opacity=".35"/></linearGradient></defs>
 <rect width="1080" height="1920" fill="url(#fade)"/>
 <g transform="translate(74 205) scale(.26)">${logo}</g>
 ${path("MARINA  /  PERSONAGEM VIRTUAL • IA", 596, 254, 28)}
 ${path(lines[0], 72, y, size)}${path(lines[1], 72, y + size * 1.1, size, "#e3ff00")}
 ${path(b.benefit.toUpperCase(), 75, b.photo === 0 ? 1410 : 1450, 40, "#e3ff00")}
 ${path("CRIE SUA CONTA GRÁTIS", 75, b.photo === 0 ? 1495 : 1530, 61)}
 </svg>`);
  return sharp("lib/marina/" + b.photo + ".webp")
    .resize(1080, 1920)
    .composite([{ input: overlay }])
    .jpeg({ quality: 92 })
    .toBuffer();
}
export async function produceDay(day = today()) {
  const n = Math.max(1, dayOf(day));
  if (dayOf(day) < 0 || n > 30) return;
  if (
    !(await one(
      sql`select 1 from office_policy where not paused and not exists(select 1 from creative_organic where n=${n})`,
    ))
  )
    return;
  return observe("studio", async () => {
    const brief = scriptFor(n, await editions());
    const jpg = await story(brief);
    const created =
      await one(sql`insert into creative_organic(n,campaign,brief,story)
   select ${n},${brief.key},${JSON.stringify(brief)}::jsonb,${jpg.toString("base64")} from office_policy where not paused
   on conflict do nothing returning n`);
    if (created) console.log("Creative Studio · rascunho pronto", n);
  });
}
