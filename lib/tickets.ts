// Ingressos à venda no Sympla e no Ticket Sports, lidos dos mesmos dados que a página deles mostra.
// Valores em centavos, sem a taxa.
export type Ticket = { name: string; audience: string; value: number; fee: number | null; until: string; state: "open" | "closed" | "soldout" };
// Sem idioma definido, o Ticket Sports responde com erro.
const headers = { "User-Agent": "Mozilla/5.0 (compatible; MOVVA/1.0)", "Accept-Language": "pt-BR" };
const tidy = (s: string) =>
  s.replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#x27;|&apos;/g, "'").replace(/&amp;/g, "&")
    .replace(/&\w+;|[<>]/g, " ").replace(/\s+/g, " ").trim();
const reais = (s: string) => Math.round(Number(s.replace(/\./g, "").replace(",", ".")) * 100);
const states: Record<string, Ticket["state"]> = { STARTED: "open", CLOSED: "closed", SOLD_OUT: "soldout" };

export function symplaTickets(json: any): Ticket[] {
  const all = [...(json?.tickets ?? []), ...(json?.groups ?? []).flatMap((g: any) => g?.tickets ?? [])];
  return all.flatMap((t: any) => {
    const value = t?.netValueMonetary?.integer, fee = t?.feeMonetary?.integer, state = states[t?.status];
    if (!state || !t.show || t.isPrivate || !Number.isInteger(value) || value < 0) return [];
    return [{ name: tidy(String(t.name)).slice(0, 100), audience: "", value, fee: Number.isInteger(fee) ? fee : null, until: String(t.endDate ?? "").slice(0, 10), state }];
  });
}
// Lista de modalidades: número e título de cada bloco.
export const sportsGroups = (html: string) =>
  [...html.matchAll(/data-id="(\d+)"[\s\S]*?titulo-categoria-menor"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => ({
    id: m[1], title: tidy(m[2]).replace(/^inscreva-se\s*-\s*/i, "").slice(0, 80),
  }));
// Opções de uma modalidade: "Corrida 5km R$ 79,90 + R$ 9,59 taxa de serviço".
export const sportsTickets = (html: string, audience: string): Ticket[] =>
  html.split(/<div class="radio /).slice(1).flatMap((part) => {
    const m = /<div class="t-categoria[^>]*>([\s\S]*?)<b>\s*R\$\s*([\d.]+,\d{2})([\s\S]*?)<\/b>/.exec(part);
    if (!m || !/>\s*Escolher\s*</.test(part)) return [];
    const name = tidy(m[1]).replace(/\s*-?\s*de R\$\s*[\d.,]+ por$/i, "").slice(0, 100), fee = /\+\s*R\$\s*([\d.]+,\d{2})/.exec(m[3]);
    return name ? [{ name, audience: audience === name ? "" : audience, value: reais(m[2]), fee: fee ? reais(fee[1]) : null, until: "", state: "open" as const }] : [];
  });

async function json(url: string, body?: URLSearchParams): Promise<any> {
  const res = await fetch(url, { method: body ? "POST" : "GET", body, headers, redirect: "error", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw Error("HTTP " + res.status);
  const s = await res.text();
  if (s.length > 2_000_000) throw Error("Resposta grande demais");
  return JSON.parse(s);
}
export async function readTickets(link: string): Promise<Ticket[]> {
  try {
    const url = new URL(link), id = /(?:^|[-/])(\d{3,9})\/?$/.exec(url.pathname)?.[1];
    if (url.protocol !== "https:" || !id) return [];
    if (url.hostname === "www.sympla.com.br" && url.pathname.startsWith("/evento/"))
      return symplaTickets(await json(`https://event-page.svc.sympla.com.br/api/event-bff/purchase/event/${id}/tickets/grouped`)).slice(0, 60);
    if (url.hostname === "www.ticketsports.com.br" && url.pathname.startsWith("/e/")) {
      const base = "https://site.ticketsports.com.br/Inscricao/Controller/CategoriaController.ashx";
      const groups = sportsGroups(String((await json(`${base}?eventoId=${id}&tagO=&action=categoria&lang=pt-BR`)).body ?? "")).slice(0, 8);
      const lists = await Promise.all(groups.map(async (g) => sportsTickets(String((await json(base, new URLSearchParams({ __idMOD: g.id, __idEV: id }))).body ?? ""), g.title)));
      return lists.flat().slice(0, 60);
    }
  } catch (e) {
    console.warn("tickets", { reason: (e as Error).message.slice(0, 60) });
  }
  return [];
}

// Camiseta, doação, aulão e festa não são inscrição na corrida. Aulão e festa viram diferencial. Infantil, PCD, idoso e meia não valem como preço de entrada.
const goods = /^(venda|camis|medalha|doa[cç]|quero contribuir|contribui|estaciona|combo de foto|foto)/i;
const activity = /\baul(a|as|ão|ao|ões)(?![a-zà-ú])|\bafter\b|futev|beach tennis|v[oô]lei|\byoga\b|pilates|palestra|workshop|jantar|almo[cç]o|\bfesta\b/i;
const extra = (t: Ticket) => goods.test(t.name) || activity.test(t.name);
export function activities(list: Ticket[], today: string) {
  const open = list.filter((t) => !goods.test(t.name) && activity.test(t.name) && t.state === "open" && !(t.until && t.until < today));
  // "Aulão Futevôlei 8h (iniciante)" e "9h (intermediário)" são a mesma atividade.
  const names = [...new Set(open.map((t) => t.name.replace(/\([^)]*\)/g, "").replace(/\b\d{1,2}h(\d\d)?\b/gi, "").replace(/\s+/g, " ").trim().slice(0, 40)))].filter(Boolean).slice(0, 3);
  if (!names.length) return "";
  const least = Math.min(...open.map((t) => t.value));
  return `Além da corrida, tem ${names.length > 1 ? names.slice(0, -1).join(", ") + " e " + names.at(-1) : names[0]}${least ? `, a partir de ${(least / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : ""}.`;
}
const special = /infant|juvenil|maratoninha|corridinha|c[ãa]ominhada|\bbaby\b|\bsub[ -]?1\d|j[uú]nior|cupom|kids|crian[cç]|\bpcd\b|\bpdc\b|\bpne\b|defici|idos|60 ?\+|\+ ?60|60 anos|60 a \d\d|estudante|meia[- ]entrada|at[ée] 1[0-7] anos|s[eê]nior|assessoria|grupo|morador|alun[oa]|colaborador|funcion[aá]ri|s[oó]ci[oa]s?\b|associad|militar|convidad|cortesia/i;
// "Público geral e 60+" continua sendo o preço de todos.
const reduced = (t: Ticket) => special.test(t.name + " " + t.audience) && !/geral e /i.test(t.name);
export function summary(list: Ticket[], today: string) {
  const all = list.filter((t) => !extra(t)).map((t) => (t.state === "open" && t.until && t.until < today ? { ...t, state: "closed" as const } : t));
  if (!all.length) return null;
  const general = all.filter((t) => !reduced(t)), base = general.length ? general : all;
  const open = [...general, ...all.filter(reduced)].filter((t) => t.state === "open"), sale = base.filter((t) => t.state === "open");
  return {
    // Com valores mistos, um ingresso grátis costuma ser cortesia.
    price: sale.length ? Math.min(...(sale.some((t) => t.value) ? sale.filter((t) => t.value) : sale).map((t) => t.value)) : null,
    registration: sale.length ? ("Inscrições abertas" as const) : base.every((t) => t.state === "soldout") ? ("Esgotado" as const) : base.every((t) => t.state === "closed") ? ("Inscrições encerradas" as const) : null,
    kits: open.slice(0, 16).map((t) => ({
      name: t.name, audience: t.audience, value: t.value / 100, fee: t.fee == null ? null : t.fee / 100,
      total: t.fee == null ? null : (t.value + t.fee) / 100, items: "", lot: t.until ? "até " + t.until.split("-").reverse().join("/") : "",
    })),
  };
}
