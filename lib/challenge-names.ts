export function challengeNames(name: string) {
  const full = name.trim().replace(/\s+/g, " ");
  const brand =
    full
      .replace(
        /^(?:farmácia de manipulação|farmácia|academia|cafeteria|loja de suplementos|restaurante|clínica)\s+/i,
        "",
      )
      .replace(
        /\s+(?:moda infantil|suplementos|farmácia de manipulação|ltda\.?)$/i,
        "",
      )
      .trim() || full;
  const article = /^(restaurante|mercado|bar|café|studio|estúdio)\b/iu.test(
    full,
  )
    ? "do"
    : /^(farmácia|academia|cafeteria|loja|clínica)\s|moda infantil$/i.test(full)
      ? "da"
      : "";
  return [
    article ? "Desafio " + article + " " + brand : "Desafio " + brand,
    brand + " em Movimento",
    "No Ritmo " + (article || "de") + " " + brand,
  ].map((s) => (s.length <= 90 ? s : s.slice(0, 89).trim() + "…"));
}
