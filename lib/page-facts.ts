// Dados estruturados que as plataformas de inscrição publicam no HTML e a leitura por IA não enxerga.
// As APIs de preço delas são vetadas a robôs no robots.txt, por isso não são usadas aqui.
export type Facts = { day: string; cancelled: boolean; open: boolean | null };
const hosts = ["www.sympla.com.br", "www.ticketsports.com.br"];
const obj = (x: unknown) => (x && typeof x === "object" ? (x as Record<string, any>) : null);

export function readFacts(html: string): Facts | null {
  const parse = (s: string) => {
    try {
      return obj(JSON.parse(s));
    } catch {
      return null;
    }
  };
  const next = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  const event = obj(parse(next?.[1] ?? "")?.props?.pageProps?.hydrationData?.eventHydration?.event);
  if (event && typeof event.startDate === "string")
    return { day: event.startDate.slice(0, 10), cancelled: event.cancelled === true, open: null };
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    const e = parse(m[1]);
    if (!e || !/Event$/.test(String(e["@type"])) || typeof e.startDate !== "string") continue;
    const stock = String(obj(e.offers)?.availability ?? "");
    return {
      day: e.startDate.slice(0, 10),
      cancelled: /EventCancelled$/.test(String(e.eventStatus)),
      open: /InStock$/.test(stock) ? true : /SoldOut$/.test(stock) ? false : null,
    };
  }
  return null;
}
export async function pageFacts(link: string): Promise<Facts | null> {
  try {
    const url = new URL(link);
    if (url.protocol !== "https:" || !hosts.includes(url.hostname)) return null;
    const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0 (compatible; MOVVA/1.0)", Accept: "text/html" } });
    if (!res.ok || !/text\/html/.test(res.headers.get("content-type") ?? "")) return null;
    const html = await res.text();
    return html.length > 3_000_000 ? null : readFacts(html);
  } catch {
    return null;
  }
}
