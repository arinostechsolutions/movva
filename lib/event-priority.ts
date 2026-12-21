export function eventCity(city: string) {
  return city === "Búzios" ? "Armação dos Búzios" : city;
}

// Equal scores preserve the server's chronological order.
export function priority(
  event: { city: string; sport: string },
  city: string | undefined,
  interests: readonly string[],
) {
  return (
    (city && eventCity(event.city) === eventCity(city) ? 2 : 0) +
    Number(interests.includes(event.sport))
  );
}
