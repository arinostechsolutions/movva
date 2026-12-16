export const topics = [
  ["Organização geral", "boa organização", "falhas de organização"],
  ["Kit", "retirada de kit bem organizada", "problemas na retirada do kit"],
  ["Largada", "pontualidade", "atrasos na largada"],
  ["Água", "hidratação adequada", "falta de água"],
  ["Percurso", "boa sinalização", "sinalização confusa"],
  [
    "Distância",
    "distância de acordo com o anúncio",
    "divergências na distância",
  ],
  ["Tempo", "cronometragem precisa", "divergências nos tempos"],
  [
    "Regras",
    "aplicação uniforme das regras",
    "dúvidas sobre igualdade de tratamento",
  ],
  [
    "Pódio",
    "premiação conforme o regulamento",
    "contestações da classificação ou premiação",
  ],
  ["Segurança", "boa estrutura de segurança", "preocupações com a segurança"],
  ["Atendimento", "bom atendimento", "dificuldade de contato"],
  ["Acessibilidade", "boa acessibilidade", "barreiras de acessibilidade"],
] as const;
export type Post = {
  ai_assisted?: boolean | null;
  id: string;
  organizer: string;
  edition: string;
  day: string;
  url: string | null;
  sample: number;
  counts: Record<string, number>;
};
export function uniqueComments(raw: string) {
  const seen = new Set<string>();
  return raw
    .split(/\r?\n/)
    .map((v) => v.normalize("NFC").trim().replace(/\s+/g, " "))
    .filter((v) => {
      const key = v.toLowerCase().replace(/[\p{P}\s]/gu, "");
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
// Positive numbers represent praise, negative numbers represent concerns.
export function tally(rows: number[][]) {
  const counts: Record<string, number> = {};
  for (const row of rows)
    for (const n of new Set(row)) if (n) counts[n] = (counts[n] || 0) + 1;
  return counts;
}
export function overview(posts: Post[]) {
  const mentions = new Map<number, { days: Set<string>; total: number }>();
  for (const post of posts)
    for (const [code, count] of Object.entries(post.counts)) {
      const item = mentions.get(+code) ?? { days: new Set<string>(), total: 0 };
      item.days.add(post.day);
      item.total += count;
      mentions.set(+code, item);
    }
  return [...mentions]
    .map(([code, { days, total }]) => ({
      code,
      text: topics[Math.abs(code) - 1][code > 0 ? 1 : 2],
      editions: days.size,
      total,
    }))
    .sort((a, b) => b.editions - a.editions || b.total - a.total);
}

export function eventSummary(posts: Post[], title: string, day: string) {
  const key = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  const same = posts.filter((p) => key(p.edition) === key(title));
  const edition = same.filter((p) => p.day === day);
  const previous = same.filter((p) => p.day < day);
  const selected = edition.length
    ? edition
    : previous.length
      ? previous
      : posts;
  const scope = edition.length
    ? ""
    : previous.length
      ? "Em edições anteriores, "
      : "Em provas dessa organizadora, ";
  const topics = overview(selected).filter((m) => m.total > 0);
  const good = topics.find((m) => m.code > 0);
  const bad = topics.find((m) => m.code < 0);
  const sentence = [good, bad]
    .map((m) => {
      if (!m) return "";
      const verb = m.code > 0 ? "destaca" : "aponta";
      return `${m.total} ${m.total === 1 ? "comentário" : "comentários"} ${verb}${m.total === 1 ? "" : "m"} ${m.text}`;
    })
    .filter(Boolean)
    .join(" e ");
  return { selected, text: sentence ? scope + sentence + "." : "" };
}
