// Keep attribution on internal navigation until the account is identified.
export function tabUrl(href: string, tab: number, signedIn: boolean) {
  const url = new URL(href);
  for (const key of [
    "agenda",
    "organizadoras",
    "equipes",
    "prova",
    "origem",
    "desafio",
    "desafios",
    "clube",
    "equipe",
    "ativarPerfil",
  ])
    url.searchParams.delete(key);
  if (signedIn) {
    url.searchParams.delete("convite");
    url.searchParams.delete("amigo");
  }
  const dest = ["", "desafios", "clube", "agenda", "equipes"][tab];
  if (dest) url.searchParams.set(dest, "1");
  url.hash = "";
  return url;
}

export function afterRace(href: string, id: string) {
  const url = new URL(href);
  const p = url.searchParams;
  if (p.get("prova") !== id) return null;
  const agenda =
    p.has("agenda") || ["agenda", "embaixador"].includes(p.get("origem") || "");
  p.delete("prova");
  p.delete("origem");
  p.set(agenda ? "agenda" : "organizadoras", "1");
  return { url, agenda };
}

export function afterChallenge(href: string) {
  const url = new URL(href);
  url.searchParams.delete("desafio");
  url.searchParams.set("desafios", "1");
  return url;
}
