// Comparação de provas pelo nome, tolerante a edição, ano, acento e palavras comuns.
export const plain = (s: string) =>
  s
    .replace(/[ªº°]/g, "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const stop = new Set(
  "a o e de da do das dos em no na nos nas com para por the of edicao ed corrida corridas caminhada rua run running race km k prova".split(" "),
);
// Muitas provas dividem estas palavras. Sozinhas, não identificam nenhuma.
const common = new Set(
  "meia maratona night trail kids circuito etapa internacional sao verao virada desafio cidade ultra".split(" "),
);
export function words(text: string) {
  const all = plain(text)
    .replace(/\bhalf\b/g, "meia")
    .replace(/\bmarathon\b/g, "maratona")
    .split(" ")
    .filter(Boolean);
  const core = all.filter((w) => !stop.has(w) && !/^\d+$/.test(w) && !/^[ivx]+$/.test(w));
  return [...new Set(core.length ? core : all)];
}
const weight = (w: string) => (common.has(w) ? 0.4 : 1);
// Quanto do que a pessoa escreveu aparece no nome ou na cidade da prova, de 0 a 1.
export function nameScore(query: string, title: string, city = "") {
  const asked = words(query);
  const found = plain(title + " " + city).replace(/\bhalf\b/g, "meia").replace(/\bmarathon\b/g, "maratona").split(" ");
  const total = asked.reduce((n, w) => n + weight(w), 0);
  const hit = asked.reduce(
    (n, w) => n + (found.some((f) => f === w || (w.length > 3 && f.startsWith(w))) ? weight(w) : 0),
    0,
  );
  return total ? hit / total : 0;
}
// Mesma prova: nomes que se contêm nos dois sentidos ou quase isso.
export function sameRace(a: string, b: string) {
  const x = words(a),
    y = words(b),
    both = x.filter((w) => y.includes(w)),
    sum = (l: string[]) => l.reduce((n, w) => n + weight(w), 0);
  if (!both.some((w) => !common.has(w))) return plain(a) === plain(b);
  return sum(both) / Math.min(sum(x), sum(y)) >= 0.75;
}
const months = "janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro".split(" ");
export function mentionsDate(text: string, day: string) {
  const [y, m, d] = day.split("-"),
    month = months[+m - 1],
    t = " " + plain(text) + " ";
  return [
    `${d} ${m} ${y}`, `${+d} ${+m} ${y}`, `${y} ${m} ${d}`, `${d} ${m} ${y.slice(2)}`,
    `${+d} de ${month}`, `${d} de ${month}`, `${+d} ${month}`, `${d} ${month}`,
    `${+d} ${month.slice(0, 3)}`, `${d} ${month.slice(0, 3)}`, `${month} ${+d}`, `${month.slice(0, 3)} ${d}`,
  ].some((s) => t.includes(" " + s + " ")) && (t.includes(" " + y + " ") || t.includes(` ${d} ${m} ${y.slice(2)} `));
}
export function mentionsTime(text: string, time: string) {
  const [h, m] = time.split(":");
  const t = text.toLowerCase().replace(/\s+/g, "");
  return [`${h}:${m}`, `${+h}:${m}`, `${h}h${m}`, `${+h}h${m}`, ...(m === "00" ? [`${h}h`, `${+h}h`] : [])].some((s) => t.includes(s));
}
