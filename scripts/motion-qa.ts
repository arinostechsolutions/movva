import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";

export const run = (args: string[], cwd: string) =>
  promisify(execFile)(
    ffmpeg.path,
    ["-nostdin", "-hide_banner", "-xerror", ...args],
    { cwd, timeout: 120000, maxBuffer: 4 * 1024 * 1024 },
  );
export const fps = 30,
  rate = 48000;
export type Spec = { width: number; frames: number; cuts: number[] };

export function inspect(
  gray: Buffer,
  audio: Buffer,
  times: number[],
  spec: Spec,
) {
  const issues = new Set<string>(),
    n = gray.length / (54 * 96),
    samples = audio.length / 2;
  if (
    n !== spec.frames ||
    times.length !== spec.frames ||
    times.some((v, i) => Math.abs(v - i / fps) > 0.005)
  )
    issues.add("Quadros ou tempo incorretos");
  if (Math.abs(samples - (spec.frames * rate) / fps) > rate / fps)
    issues.add("Duração do áudio divergente");
  let prev = 0,
    freeze = 0,
    maxFreeze = 0;
  const changes: number[] = [];
  for (let i = 0; i < n; i++) {
    let luma = 0,
      diff = 0;
    for (let k = i * 5184; k < (i + 1) * 5184; k++) {
      luma += gray[k];
      if (i) diff += Math.abs(gray[k] - gray[k - 5184]);
    }
    const mean = luma / 5184;
    if (mean < 6 || mean > 250) issues.add("Quadro preto ou branco em " + i);
    if (
      i &&
      Math.abs(mean - prev) > 85 &&
      !spec.cuts.some((c) => Math.abs(c - i) <= 6)
    )
      issues.add("Salto de luz em " + i);
    prev = mean;
    changes.push(diff / 5184);
    freeze = i && diff / 5184 < 0.015 ? freeze + 1 : 0;
    maxFreeze = Math.max(maxFreeze, freeze);
  }
  if (maxFreeze >= fps * 2) issues.add("Imagem parada por 2 s");
  for (const c of spec.cuts)
    if (!changes.slice(c - 3, c + 4).some((d) => d > 4))
      issues.add("Transição ausente em " + c);
  // A short broadband sweep marks every cut in our original score.
  const highs = new Float64Array(spec.frames);
  let peak = 0,
    power = 0,
    quiet = 0,
    last = 0;
  for (let i = 0; i < samples; i++) {
    const x = audio.readInt16LE(i * 2) / 32768;
    const index = Math.floor((i * fps) / rate);
    if (index < highs.length) highs[index] += (x - last) ** 2;
    last = x;
    peak = Math.max(peak, Math.abs(x));
    power += x * x;
    quiet = Math.abs(x) < 0.001 ? quiet + 1 : 0;
    if (quiet > rate) issues.add("Silêncio maior que 1 s");
  }
  for (const c of spec.cuts) {
    const hit = Math.max(...highs.slice(c - 1, c + 2));
    const before = highs.slice(c - 9, c - 3).reduce((sum, v) => sum + v, 0) / 6;
    if (hit <= before * 1.5)
      issues.add("Acento sonoro ausente ou deslocado em " + c);
  }
  const db = (x: number) =>
    Number((20 * Math.log10(Math.max(x, 1e-6))).toFixed(1));
  const rms = db(Math.sqrt(power / Math.max(1, samples)));
  if (peak >= 0.98 || rms > -12 || rms < -35)
    issues.add("Nível de áudio fora do limite");
  return {
    status: issues.size ? "blocked" : "checked",
    issues: [...issues],
    frames: n,
    seconds: n / fps,
    audioSeconds: +(samples / rate).toFixed(3),
    peakDb: db(peak),
    rmsDb: rms,
    maxFreeze,
  };
}
export async function audit(file: string, spec: Spec) {
  const dir = await mkdtemp(join(tmpdir(), "movva-check-"));
  try {
    const { stderr } = await run(
      [
        "-i",
        resolve(file),
        "-map",
        "0:v:0",
        "-vf",
        "showinfo,scale=54:96,format=gray",
        "-vsync",
        "0",
        "-threads",
        "1",
        "-f",
        "rawvideo",
        "gray.raw",
        "-map",
        "0:a:0",
        "-ac",
        "1",
        "-ar",
        String(rate),
        "-f",
        "s16le",
        "audio.raw",
      ],
      dir,
    );
    const times = [
      ...stderr.matchAll(/showinfo[^\n]*?\bn:\s*\d+[^\n]*?pts_time:([^\s]+)/g),
    ].map((x) => Number(x[1]));
    const result = inspect(
      await readFile(join(dir, "gray.raw")),
      await readFile(join(dir, "audio.raw")),
      times,
      spec,
    );
    if (
      !stderr.includes("s:" + spec.width + "x" + (spec.width * 16) / 9 + " ")
    ) {
      result.status = "blocked";
      result.issues.push("Resolução incorreta");
    }
    return {
      ...result,
      ...spec,
      frames: result.frames,
      fps,
      sha256: createHash("sha256")
        .update(await readFile(file))
        .digest("hex"),
      review:
        "Revisar texto, sincronismo percebido, identidade e continuidade antes de publicar.",
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
