import { readWeather } from "../../../lib/weather-service";
import { isCity } from "../../../lib/shared";

export async function GET(req: Request) {
  const city = new URL(req.url).searchParams.get("city") ?? "Araruama";
  if (!isCity(city)) return Response.json(null, { status: 400 });
  return Response.json(await readWeather(city), {
    headers: { "Cache-Control": "public, max-age=30" },
  });
}
