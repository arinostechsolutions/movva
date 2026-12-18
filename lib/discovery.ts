import { registrationLink, whatsappHost } from "./whatsapp";
import { z } from "zod";
import { linkKey, titleKey } from "./agent";
import { sports, dateAdd } from "./shared";
import { stages } from "./races";

export const towns = [
  "Araruama",
  "Saquarema",
  "Cabo Frio",
  "Arraial do Cabo",
  "Armação dos Búzios",
  "Búzios",
  "São Pedro da Aldeia",
  "Iguaba Grande",
  "Rio das Ostras",
  "Casimiro de Abreu",
];
export const finding = z.object({
  title: z.string().trim().min(4).max(100),
  city: z.enum(towns),
  kind: z.enum(["Prova", "Treino"]),
  sport: z.enum(sports),
  starts: z.string().regex(/^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/),
  place: z.string().max(100),
  organizer: z.string().max(100),
  price: z.string().regex(/^(\d{1,6}([.,]\d\d?)?)?$/),
  registration: z.enum(stages),
  details: z.string().max(1000),
  website: z.url({ protocol: /^https$/ }),
  whatsapp: z.string().max(1000).optional(),
  change: z.string().max(250).optional(),
});
export type Known = {
  whatsapp?: string | null;
  title: string;
  starts: string;
  website: string;
  id: string;
  city: string;
};
export function matchRace(
  r: Known[],
  e: Pick<Known, "title" | "website" | "starts" | "city">,
) {
  const words = (title: string) =>
    new Set(
      titleKey(title, "")
        .slice(0, -1)
        .split(" ")
        .filter(
          (w) =>
            w.length > 2 &&
            !["corrida", "run", "dos", "das"].includes(w) &&
            !/^20\d\d$/.test(w),
        ),
    );
  const a = words(e.title);
  return r.find((k) => {
    if (
      k.website &&
      !whatsappHost(k.website) &&
      k.city === e.city &&
      linkKey(k.website) === linkKey(e.website) &&
      k.starts.slice(0, 4) === e.starts.slice(0, 4) &&
      (k.starts.slice(0, 10) === e.starts.slice(0, 10) ||
        titleKey(k.title, "") === titleKey(e.title, ""))
    )
      return true;
    if (k.city !== e.city || k.starts.slice(0, 10) !== e.starts.slice(0, 10))
      return false;
    if (titleKey(k.title, k.starts) === titleKey(e.title, e.starts))
      return true;
    const b = words(k.title);
    return (
      k.city === e.city &&
      a.size > 0 &&
      [...a].filter((w) => b.has(w)).length / Math.max(a.size, b.size) >= 0.75
    );
  });
}
export function candidate(
  raw: unknown,
  day: string,
  urls: Map<string, string>,
  known: Known[],
) {
  const parsed = finding.safeParse(raw);
  if (!parsed.success) return;
  const e = parsed.data,
    url = urls.get(linkKey(e.website)),
    date = e.starts.slice(0, 10);
  if (
    !url ||
    whatsappHost(url) ||
    !z.iso.date().safeParse(date).success ||
    date < day ||
    date > dateAdd(day, e.kind === "Treino" ? 45 : 365)
  )
    return;
  if (
    e.starts.length > 10 &&
    !z.iso.datetime({ local: true, precision: -1 }).safeParse(e.starts).success
  )
    return;
  const existing = matchRace(known, e);
  if (
    existing &&
    !e.change &&
    (!registrationLink(e.whatsapp) ||
      registrationLink(e.whatsapp) === existing.whatsapp)
  )
    return;
  const { change, price, starts, whatsapp, ...fields } = e;
  const event = existing
    ? { id: existing.id }
    : {
        ...fields,
        website: url,
        starts: starts.length > 10 ? starts : undefined,
        price: price ? Math.round(Number(price.replace(",", ".")) * 100) : null,
      };
  return {
    title: e.title,
    whatsapp: registrationLink(whatsapp) || undefined,
    url,
    target: existing?.id,
    event,
    note: [
      e.city,
      starts,
      change ||
        (existing && whatsapp ? "Conferir inscrição por WhatsApp" : e.details),
      existing ? e.registration : "",
      existing && price ? "Preço informado R$ " + price : "",
      starts.length === 10 ? "Horário a confirmar" : "",
    ]
      .filter(Boolean)
      .join(" · "),
  };
}
