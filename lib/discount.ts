// Only change the amount when a single discount can be identified.
export function discount(offer: string) {
  const matches = [
    ...offer.matchAll(
      /(?<![\d.,])\d+(?:[.,]\d{1,2})?\s*%|R\$\s*\d+(?:[.,]\d{1,2})?(?![\d.,])/gi,
    ),
  ];
  if (
    matches.length !== 1 ||
    /mínim|máxim|até |acima|a partir|cashback|juros|taxa/i.test(offer)
  )
    return;
  const token = matches[0][0];
  const percent = token.endsWith("%");
  const label = offer.replace(token, "#").trim();
  if (
    !/^(?:(?:cupom|desconto|vale|off)(?: de)?\s*[:·-]?\s*#|#(?: de)? (?:desconto|off)|#(?: de)? vale)$/i.test(
      label,
    ) &&
    label !== "#"
  )
    return;
  const number = token.match(/\d+(?:[.,]\d+)?/)![0];
  const amount = Number(number.replace(",", "."));
  const max = percent ? 100 : 999999;
  if (amount >= max) return;
  return {
    amount,
    max,
    unit: percent ? "%" : "R$",
    apply: (n: number) =>
      offer.replace(token, token.replace(number, String(n).replace(".", ","))),
  };
}
