// Cidades fora da Região dos Lagos trazem a sigla no nome: "Recife (PE)".
// Sem sigla, a prova é da região, que fica no Rio de Janeiro.
export const BRASIL = "BR";
export const states: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};
const tagged = (city: string) => /\(([A-Z]{2})\)$/.exec(city.trim())?.[1];
export const isRegional = (city: string) => !tagged(city);
export function eventUf(city: string) {
  const uf = tagged(city);
  return uf && uf in states ? uf : "RJ";
}
export const stateName = (uf: string) => states[uf] ?? "Brasil todo";
// Só estados com prova, mais o escolhido, para ele não sumir da lista.
export function stateOptions(events: { city: string }[], selected: string) {
  const count = new Map<string, number>();
  if (selected !== BRASIL) count.set(selected, 0);
  for (const e of events) {
    const uf = eventUf(e.city);
    count.set(uf, (count.get(uf) ?? 0) + 1);
  }
  return [
    [BRASIL, events.length] as const,
    ...[...count].sort((a, b) =>
      stateName(a[0]).localeCompare(stateName(b[0]), "pt-BR"),
    ),
  ];
}
// Meia-noite significa horário não informado. Provas de fora da região não
// entram na análise automática por IA, que tem custo por prova.
export function importInfo(
  e: { city: string; starts: string },
  highlight?: string,
) {
  return {
    ...(highlight ? { highlight, highlightAi: true } : {}),
    ...(e.starts.endsWith("T00:00") ? { unknown: true } : {}),
    ...(isRegional(e.city) ? {} : { noHighlight: true }),
  };
}
