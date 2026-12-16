export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build" &&
    process.env.WEATHERAPI_KEY
  ) {
    const { startWeather } = await import("./lib/weather-service");
    startWeather();
  }
}
