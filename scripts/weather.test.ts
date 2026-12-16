import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { q } from "../lib/db";
import { readWeather, updateCity } from "../lib/weather-service";
import { today, dateAdd } from "../lib/shared";

test("Clima compartilhado, cidades isoladas e expiração", async () => {
  delete process.env.DATABASE_URL;
  let calls = 0;
  async function request() {
    calls++;
    return Response.json({
      current: {
        temp_c: 25.3,
        wind_kph: 13,
        humidity: 65,
        is_day: 1,
        condition: { code: 1000 },
        last_updated_epoch: Math.floor(Date.now() / 1000),
      },
      forecast: {
        forecastday: [0, 1].map((n) => ({
          hour: Array.from({ length: 24 }, (_, i) => ({
            time:
              dateAdd(today(), n) + " " + String(i).padStart(2, "0") + ":00",
            feelslike_c: 24,
            wind_kph: 10,
            chance_of_rain: 0,
          })),
        })),
      },
    });
  }
  await Promise.all(
    Array.from({ length: 12 }, () => updateCity("Araruama", "", request)),
  );
  assert.equal(calls, 1);
  assert.equal(await readWeather("Saquarema"), null);
  const w = await readWeather("Araruama");
  assert.equal(w?.temp, 25);
  assert.ok(w?.window);
  await q(
    sql`update weather_cache set slot=slot-1, fetched_at=now()-interval '20 minutes'`,
  );
  await assert.rejects(
    updateCity("Araruama", "", async () => new Response(null, { status: 503 })),
  );
  assert.equal((await readWeather("Araruama"))?.stale, true);
  await q(sql`update weather_cache set fetched_at=now()-interval '3 hours'`);
  assert.equal(await readWeather("Araruama"), null);
});
