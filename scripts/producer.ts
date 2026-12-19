import { loadSync } from "opentype.js";
import sharp from "sharp";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Topic } from "./market";

const hooks = {
  comunidade: ["CORRER", "COM QUEM?", "ENCONTRE", "SUA TURMA"],
  tecnologia: ["PROVAS", "ESPALHADAS?", "SUA AGENDA", "EM UM LUGAR"],
  desafio: ["QUAL É SUA", "PRÓXIMA META?", "ENTRE EM UM", "DESAFIO"],
  provas: ["QUAL É SUA", "PRÓXIMA PROVA?", "COMPARE", "E ESCOLHA"],
};
export async function produce(topic: Topic, partner: boolean) {
  const font = loadSync(
    "node_modules/@fontsource/anton/files/anton-latin-400-normal.woff",
  );
  function type(line: string, y: number, max: number) {
    const size = Math.min(max, (920 / font.getAdvanceWidth(line, 100)) * 100);
    return font.getPath(line, 74, y, size).toPathData(1);
  }
  const lines = partner
    ? ["SUA MARCA", "EM MOVIMENTO", "PATROCINE", "UM DESAFIO"]
    : hooks[topic];
  function card(i: number) {
    const light = i === 1,
      ink = light ? "#111619" : "#e0ff16",
      text = light ? "#111619" : "white";
    const a = i === 2 ? (partner ? "SEJA" : "CRIE SUA") : lines[i * 2],
      b = i === 2 ? (partner ? "PARCEIRO" : "CONTA GRÁTIS") : lines[i * 2 + 1];
    return sharp(
      Buffer.from(`<svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg"><rect width="1080" height="1920" fill="${light ? "#e0ff16" : "#101519"}"/>
 <g fill="none" stroke="${ink}" transform="rotate(${-27 + i * 24} 540 920)">${Array.from({ length: 14 }, (_, j) => `<rect x="${310 - j * 36}" y="${310 - j * 36}" rx="${230 + j * 36}" width="${460 + j * 72}" height="${1190 + j * 72}" stroke-width="${j === 4 ? 10 : 2}" opacity="${0.65 - j * 0.04}"/>`).join("")}</g>
 <rect y="620" width="1080" height="675" fill="${light ? "#e0ff16" : "#101519"}"/>
 <path fill="${text}" d="${type("MOVVA    /    REGIÃO DOS LAGOS", 746, 47)}${type(a, 958, 182)}${type("movvaaplicativo.com.br", 1240, 47)}"/>
 <path fill="${ink}" d="${type(b, 1140, 174)}"/></svg>`),
    )
      .png()
      .toBuffer();
  }
  const dir = await mkdtemp(join(tmpdir(), "movva-"));
  try {
    const image = await card(0);
    for (let i = 0; i < 3; i++)
      await writeFile(join(dir, i + ".png"), i ? await card(i) : image);
    await promisify(execFile)(
      ffmpeg.path,
      [
        "-v",
        "error",
        "-framerate",
        "1",
        "-i",
        "%d.png",
        "-vf",
        "zoompan=z='1+0.00075*mod(on,72)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=72:s=720x1280:fps=24,fade=in:0:6,fade=out:209:7,format=yuv420p",
        "-threads",
        "2",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "22",
        "-movflags",
        "+faststart",
        "story.mp4",
      ],
      { cwd: dir, timeout: 60000 },
    );
    return {
      image: image.toString("base64"),
      video: (await readFile(join(dir, "story.mp4"))).toString("base64"),
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
