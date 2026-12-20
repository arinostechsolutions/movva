import test from "node:test";
import assert from "node:assert/strict";
import { inspect, rate, fps } from "./motion-qa";
import { soundtrack } from "./motion-score";
const spec = { width: 720, frames: 180, cuts: [90] };
const times = Array.from({ length: 180 }, (_, i) => i / fps);
const audio = soundtrack(spec);
const frames = Buffer.concat(
  times.map((_, i) => Buffer.alloc(5184, (i < 90 ? 80 : 135) + (i % 2))),
);
test("Motion • valida a trilha no mesmo relógio dos cortes", () => {
  assert.deepEqual(inspect(frames, audio, times, spec).issues, []);
  const shifted = Buffer.concat([
    audio.subarray(rate / 2),
    audio.subarray(0, rate / 2),
  ]);
  assert.match(inspect(frames, shifted, times, spec).issues.join(), /Acento/);
});
test("Motion • bloqueia congelamento, corte ausente e silêncio", () => {
  const q = inspect(
    Buffer.alloc(frames.length, 92),
    Buffer.alloc(audio.length),
    times,
    spec,
  );
  assert.equal(q.status, "blocked");
  for (const reason of [/parada/, /ausente/, /Silêncio/])
    assert.match(q.issues.join(), reason);
});
test("Motion • bloqueia flash, tempo irregular e áudio truncado", () => {
  const bad = Buffer.from(frames);
  bad.fill(255, 24 * 5184, 25 * 5184);
  const pts = times.slice();
  pts[20] = 0;
  const q = inspect(bad, audio.subarray(rate), pts, spec);
  for (const reason of [/branco/, /tempo/, /Duração/, /luz/])
    assert.match(q.issues.join(), reason);
});
