import test from "node:test";
import assert from "node:assert/strict";
import { catalog } from "./fixture";

test("Carga local GET eventos: 120 chamadas, concorrência 6, catálogo aquecido", async (t) => {
  const get = await catalog(t);
  const warm = await get();
  assert.equal(warm.status, 200);
  const tag = warm.headers.get("etag");
  assert.ok(tag);
  assert.equal((await warm.json()).items.length, 24);
  const times: number[] = [];
  const counts = { ok: 0, cached: 0 };
  const start = performance.now();
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let i = 0; i < 20; i++) {
        const begin = performance.now();
        const cached = i % 2 === 1;
        const res = await get(undefined, cached ? tag : undefined);
        assert.equal(res.status, cached ? 304 : 200);
        if (cached) assert.equal(await res.text(), "");
        else assert.equal((await res.json()).items.length, 24);
        counts[cached ? "cached" : "ok"]++;
        times.push(performance.now() - begin);
      }
    }),
  );
  times.sort((a, b) => a - b);
  t.diagnostic(
    JSON.stringify({
      ...counts,
      totalMs: performance.now() - start,
      p95Ms: times[Math.ceil(times.length * 0.95) - 1],
    }),
  );
  assert.deepEqual(counts, { ok: 60, cached: 60 });
});
