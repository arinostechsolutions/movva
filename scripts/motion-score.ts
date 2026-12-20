import { fps, rate, type Spec } from "./motion-qa";

// Original instrumental, 120 BPM. All accents use the picture clock.
export function soundtrack({ frames, cuts }: Spec) {
  const total = frames / fps,
    out = Buffer.alloc(total * rate * 2);
  const tau = 2 * Math.PI;
  const roots = [146.83, 116.54, 174.61, 130.81];
  const notes = [
    0, 7, 12, 15, 19, 15, 12, 7, 5, 12, 17, 21, 24, 19, 17, 12,
  ].map((k) => 146.83 * 2 ** (k / 12));
  let seed = 17,
    last = 0;
  const accents = cuts.map((f) => f / fps);
  for (let i = 0; i < out.length / 2; i++) {
    const t = i / rate,
      b = t % 0.5,
      e = t % 0.25,
      h = t % 0.125,
      bar = t % 2,
      r = roots[Math.floor(t / 2) % 4];
    const noise = (seed = (seed * 16807) % 2147483647) / 1073741824 - 1;
    const high = noise - last;
    last = noise;
    let mix =
      0.23 *
      Math.sin(tau * (54 * b + 1.35 * (1 - Math.exp(-36 * b)))) *
      Math.exp(-15 * b);
    mix += 0.118 * Math.sin(tau * r * 0.5 * b) * Math.sin(Math.PI * b * 2);
    mix += 0.031 * high * Math.exp(-65 * h) * (h === e ? 0.42 : 1);
    if (t % 1 >= 0.5) mix += 0.066 * noise * Math.exp(-24 * b);
    mix +=
      0.083 *
      (Math.sin(tau * r * bar) + Math.sin(tau * r * 1.5 * bar)) *
      Math.sin((Math.PI * bar) / 2);
    mix +=
      0.032 *
      Math.sin(tau * r * (r === 174.61 || r === 116.54 ? 2.5 : 2.4) * bar) *
      Math.sin((Math.PI * bar) / 2);
    const f = notes[Math.floor(t * 4) % notes.length];
    mix +=
      0.085 *
      (Math.sin(tau * f * e) + 0.23 * Math.sin(2 * tau * f * e)) *
      Math.exp(-12 * e) *
      Math.min(1, e * 190);
    for (const a of accents) {
      const d = t - a;
      if (Math.abs(d) < 0.25)
        mix += 0.056 * noise * Math.exp(-Math.abs(d) * 18);
    }
    out.writeInt16LE(
      Math.round(32767 * Math.tanh(mix) * Math.min(1, t * 25, (total - t) * 2)),
      i * 2,
    );
  }
  return out;
}
