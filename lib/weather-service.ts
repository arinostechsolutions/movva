import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { clockRJ } from "./races";
import { condition, labels, type WeatherData } from "./weather";

import type { City } from "./shared";

// One WeatherAPI call per city every 15 minutes (~2.900 per city per month).
const cities: Record<City, string> = {
  Araruama: "-22.87,-42.34",
  Saquarema: "-22.93,-42.51",
  "Cabo Frio": "-22.88,-42.02",
  "Arraial do Cabo": "-22.97,-42.03",
  "Armação dos Búzios": "-22.75,-41.88",
  "São Pedro da Aldeia": "-22.84,-42.10",
  "Iguaba Grande": "-22.84,-42.23",
  "Rio das Ostras": "-22.53,-41.95",
  "Casimiro de Abreu": "-22.48,-42.20",
};
const interval = 900_000;
const hour = z.object({
  time: z.string().regex(/^\d{4}-\d\d-\d\d \d\d:00$/),
  feelslike_c: z.number(),
  wind_kph: z.number(),
  chance_of_rain: z.number(),
});
const schema = z.object({
  current: z.object({
    temp_c: z.number(),
    wind_kph: z.number(),
    humidity: z.number(),
    condition: z.object({ code: z.number() }),
    is_day: z.number(),
    last_updated_epoch: z.number(),
  }),
  forecast: z.object({
    forecastday: z.array(z.object({ hour: z.array(hour).min(23) })).min(2),
  }),
});
type Forecast = z.infer<typeof schema>;

function bestWindow(data: Forecast, now: string) {
  const hours = data.forecast.forecastday.flatMap((d) => d.hour);
  const score = (h: z.infer<typeof hour>) =>
    Math.abs(h.feelslike_c - 20) + (h.wind_kph + h.chance_of_rain) / 4;
  let best = "",
    cost = Infinity;
  for (const [i, h] of hours.entries()) {
    const t = h.time.replace(" ", "T"),
      n = Number(t.slice(11, 13));
    if (t < now || n < 5 || n > 17 || !hours[i + 1]) continue;
    if (best && best.slice(0, 10) !== t.slice(0, 10)) break;
    const s = score(h) + score(hours[i + 1]);
    if (s < cost) {
      best = t;
      cost = s;
    }
  }
  if (!best) return "";
  const end = String(Number(best.slice(11, 13)) + 2).padStart(2, "0");
  return (
    (best.slice(0, 10) === now.slice(0, 10) ? "" : "Amanhã, ") +
    best.slice(11) +
    " – " +
    end +
    ":00"
  );
}

export async function updateCity(city: City, key: string, request = fetch) {
  // Uma reserva por cidade e quarto de hora, inclusive entre réplicas e reinícios.
  const claim =
    await one(sql`insert into weather_cache(city,slot,period,attempts)
    values (${city},floor(extract(epoch from now())/900),to_char(now() at time zone 'UTC','YYYY-MM'),1)
    on conflict(city) do update set slot=excluded.slot,period=excluded.period,
    attempts=case when weather_cache.period=excluded.period then weather_cache.attempts+1 else 1 end
    where weather_cache.slot<excluded.slot returning slot`);
  if (!claim) return;
  const params = new URLSearchParams({
    key,
    q: cities[city],
    days: "2",
    aqi: "no",
    alerts: "no",
  });
  const response = await request(
    "https://api.weatherapi.com/v1/forecast.json?" + params,
    {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    },
  );
  if (!response.ok) throw Error("WeatherAPI HTTP " + response.status);
  const data = schema.parse(await response.json());
  await q(sql`update weather_cache set forecast=${JSON.stringify(data)}::jsonb,fetched_at=now()
    where city=${city} and slot=${claim.slot}`);
}

export function startWeather() {
  const key = process.env.WEATHERAPI_KEY?.trim();
  if (!key) return;
  const tick = () => {
    for (const city of Object.keys(cities) as City[]) {
      updateCity(city, key).catch((e) =>
        console.warn(
          "Clima",
          city,
          e instanceof Error && /^WeatherAPI HTTP \d{3}$/.test(e.message)
            ? e.message
            : "falha na atualização",
        ),
      );
    }
    setTimeout(tick, interval - (Date.now() % interval) + 1000).unref();
  };
  tick();
}

export async function readWeather(city: City): Promise<WeatherData | null> {
  const row = await one(
    sql`select forecast,extract(epoch from fetched_at)*1000 as fetched from weather_cache where city=${city} and fetched_at>now()-interval '2 hours'`,
  );
  if (!row) return null;
  const data: Forecast = row.forecast,
    c = data.current;
  const observed = c.last_updated_epoch * 1000;
  const age = Date.now() - observed;
  if (age > 7200000) return null;
  const stale = age > 1800000 || Date.now() - Number(row.fetched) > 960000;
  const icon = condition(c.condition.code, c.is_day === 1);
  return {
    temp: Math.round(c.temp_c),
    wind: Math.round(c.wind_kph),
    humidity: c.humidity,
    icon,
    weather: labels[icon],
    updated: clockRJ(new Date(observed)).slice(11),
    stale,
    window: stale ? "" : bestWindow(data, clockRJ()),
  };
}
