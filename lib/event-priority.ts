// Equal scores preserve the server's chronological order.
export function priority(
  event: { city: string; sport: string },
  city: string | undefined,
  interests: readonly string[],
) {
  return (
    (city && event.city === city ? 2 : 0) +
    Number(interests.includes(event.sport))
  );
}
