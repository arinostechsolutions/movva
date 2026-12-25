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
// Erros de digitação que ainda contam: 1 letra em palavras de 4 a 7, 2 nas maiores. Trocar duas vizinhas vale 1.
function typo(a: string, b: string) {
  const max = Math.min(a.length, b.length) > 7 ? 2 : Math.min(a.length, b.length) > 3 ? 1 : 0;
  if (!max || Math.abs(a.length - b.length) > max) return false;
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i && j ? 0 : i + j)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length] <= max;
}
// Parecido com o que a pessoa digitou, de 0 a 1. Aceita erro de digitação e palavras juntas, como "firerun".
export function similar(query: string, title: string, city = "") {
  const asked = words(query), name = plain(title).split(" "), local = plain(city).split(" ");
  const names = [...name, ...name.slice(1).map((w, i) => name[i] + w)];
  // Grafia exata vale mais que erro de digitação, para vir primeiro na lista.
  const hit = (list: string[], w: string) => (list.some((f) => f === w || (w.length > 2 && f.startsWith(w))) ? 1 : list.some((f) => typo(w, f)) ? 0.9 : 0);
  const total = asked.reduce((n, w) => n + weight(w), 0);
  if (!total) return 0;
  // Só a cidade em comum não torna uma prova parecida, a menos que a pessoa tenha digitado só a cidade.
  if (!asked.some((w) => hit(names, w) && hit(local, w) < 1)) return asked.every((w) => hit(local, w) === 1) ? 0.7 : 0;
  return asked.reduce((n, w) => n + Math.max(hit(names, w), hit(local, w)) * weight(w), 0) / total;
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
