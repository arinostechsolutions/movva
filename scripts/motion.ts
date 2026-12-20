import sharp from "sharp";
import { loadSync } from "opentype.js";
import { readFileSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run, audit, fps, rate } from "./motion-qa";
import { soundtrack } from "./motion-score";

export type Scene = {
  lines: [string, string];
  label: string;
  photo?: string;
  light?: boolean;
};
const lime = "#e3ff00",
  dark = "#101519";
const svg = (body: string) =>
  Buffer.from(
    `<svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">${body}</svg>`,
  );
function art(scene: Scene, i: number, count: number, virtual: boolean) {
  const font = loadSync(
    "node_modules/@fontsource/anton/files/anton-latin-400-normal.woff",
  );
  const logo = readFileSync("public/movva.svg", "utf8")
    .split('aria-label="MOVVA">')[1]
    .split("</svg>")[0];
  const { photo, light, label, lines } = scene;
  const ink = light ? dark : "white",
    accent = light ? dark : lime;
  function text(
    line: string,
    x: number,
    y: number,
    size: number,
    fill = ink,
    max = 905,
  ) {
    const h = Math.min(size, (max * 100) / font.getAdvanceWidth(line, 100));
    return `<path fill="${fill}" d="${font.getPath(line, x, y, h).toPathData(2)}"/>`;
  }
  const bg = photo
    ? `<defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#040916" stop-opacity=".68"/><stop offset=".26" stop-opacity="0"/><stop offset=".46" stop-opacity="0"/><stop offset=".75" stop-color="#060c13" stop-opacity=".82"/><stop offset="1" stop-opacity=".38"/></linearGradient></defs><rect width="1080" height="1920" fill="url(#shade)"/>`
    : `<rect width="1080" height="1920" fill="${light ? lime : dark}"/><g transform="rotate(-28 540 960)" fill="none" stroke="${accent}">${Array.from({ length: 12 }, (_, j) => `<rect x="${216 - j * 49}" y="${265 - j * 49}" width="${648 + j * 98}" height="${1390 + j * 98}" rx="${324 + j * 49}" stroke-width="${j === 4 ? 9 : 2}" opacity=".33"/>`).join("")}</g><rect y="570" width="1080" height="735" fill="${light ? lime : dark}"/>`;
  const y = photo ? 1220 : 900;
  const base = svg(
    (photo ? bg : "") +
      `<g transform="translate(80 212) scale(.29)">${light ? logo.replaceAll("#fff", dark).replaceAll(lime, dark) : logo}</g>` +
      text(
        virtual ? "MARINA   /   PERSONAGEM VIRTUAL • IA" : "REGIÃO DOS LAGOS",
        568,
        1568,
        34,
        ink,
        435,
      ) +
      text(
        "0" + (i + 1) + "   /   0" + count + "      " + label,
        82,
        y - 188,
        38,
        ink,
      ) +
      text("movvaaplicativo.com.br", 80, 1570, 43, ink, 450),
  );
  return {
    base,
    background: svg(bg),
    titles: lines.map((line, k) =>
      svg(text(line, 76, y + 168 * k, 156, k ? accent : ink)),
    ),
  };
}
export async function render(scenes: Scene[], width: 720 | 1080 = 720) {
  if (!scenes.length || scenes.length > 6) throw Error("Use entre 1 e 6 cenas");
  const dir = await mkdtemp(join(tmpdir(), "movva-motion-"));
  const span = 3 * fps,
    height = (width * 16) / 9;
  const spec = {
    width,
    frames: span * scenes.length,
    cuts: scenes.slice(1).map((_, i) => (i + 1) * span),
  };
  const input: string[] = [],
    graph: string[] = [];
  const virtual = scenes.some((s) => s.photo);
  try {
    await writeFile(join(dir, "score.raw"), soundtrack(spec));
    for (const [i, s] of scenes.entries()) {
      const { base, titles, background } = art(s, i, scenes.length, virtual);
      const layer = await sharp(s.photo || background)
        .rotate()
        .resize(1080, 1920, { fit: "cover" })
        .png()
        .toBuffer();
      if (!i)
        await sharp(layer)
          .composite([base, ...titles].map((input) => ({ input })))
          .png()
          .toFile(join(dir, "poster.png"));
      for (const [k, b] of [layer, base, ...titles].entries()) {
        const id = i * 4 + k;
        await sharp(b)
          .resize(k ? width : width + 90, height)
          .png()
          .toFile(join(dir, id + ".png"));
        input.push("-framerate", String(fps), "-i", id + ".png");
        graph.push(
          `[${id}:v]format=${k ? "yuva420p" : "yuv420p"},loop=loop=${span - 1}:size=1:start=0,setpts=N/(${fps}*TB)[l${id}]`,
        );
      }
      const j = 4 * i;
      // Cubic reveal, staggered second line, beat-synced track and lateral cut.
      const slide = (delay: number) => `-W*pow(1-clip((n-${delay})/14,0,1),3)`;
      graph.push(
        `[l${j}]crop=${width}:${height}:${i % 2 ? "n" : "90-n"}:0:exact=1[pan${i}]`,
        `[pan${i}][l${j + 1}]overlay[still${i}]`,
        `[still${i}][l${j + 2}]overlay=x='${slide(0)}'[a${i}]`,
        `[a${i}][l${j + 3}]overlay=x='${slide(4)}'[b${i}]`,
        `color=c=${s.light ? "0x101519" : "0xe3ff00"}:s=${Math.floor((width * 0.83) / 2) * 2}x6:r=30:d=3[bar${i}]`,
        `[b${i}][bar${i}]overlay=x='-w+W*0.91*n/90':y=H*0.835:shortest=1[c${i}]`,
      );
      if (i < scenes.length - 1) {
        graph.push(
          `color=c=${s.light ? "0x101519" : "0xe3ff00"}:s=${width}x${height}:r=30:d=3[w${i}]`,
          `[c${i}][w${i}]overlay=x='W*(1-clip((n-84)/7,0,1))':shortest=1[v${i}]`,
        );
      } else graph.push(`[c${i}]null[v${i}]`);
    }
    graph.push(
      scenes.map((_, i) => "[v" + i + "]").join("") +
        "concat=n=" +
        scenes.length +
        ":v=1:a=0[out]",
    );
    await run(
      [
        "-v",
        "error",
        ...input,
        "-f",
        "s16le",
        "-ar",
        String(rate),
        "-ac",
        "1",
        "-i",
        "score.raw",
        "-filter_complex_threads",
        "2",
        "-filter_complex",
        graph.join(";"),
        "-map",
        "[out]",
        "-map",
        scenes.length * 4 + ":a",
        "-threads",
        "2",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "18",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "160k",
        "-movflags",
        "+faststart",
        "story.mp4",
      ],
      dir,
    );
    const file = join(dir, "story.mp4"),
      qa = await audit(file, spec);
    return {
      qa,
      image: await readFile(join(dir, "poster.png")),
      video: await readFile(file),
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
