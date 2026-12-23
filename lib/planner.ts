import { dateAdd, type EventItem } from "./shared";
import { cost, finished, stage } from "./races";
import { publicOrigin } from "./public-links";

export type Appointment = Pick<
  EventItem,
  "title" | "id" | "place" | "city" | "starts"
> & { info?: { unknown?: boolean }; ends?: string | null };
export type SavedEvent = Pick<
  EventItem,
  | "id"
  | "title"
  | "city"
  | "place"
  | "sport"
  | "starts"
  | "ends"
  | "price"
  | "registration"
  | "opens"
  | "closes"
  | "info"
> & { changes: string[] };
export type Run = Appointment & {
  team: string;
  cancelled: boolean;
  changed: boolean;
};
export type Plan = {
  favorites: SavedEvent[];
  runs: Run[];
  visits: number;
  days: number;
  connector?: boolean;
  friends: number;
  giftUntil?: string | null;
  giftLeft?: number | null;
  code: string | null;
};
export type Update = Pick<
  EventItem,
  "id" | "title" | "city" | "sport" | "starts"
> & { code: string; name: string; sponsored: boolean; day: string };
export const upcoming = (
  e: Pick<SavedEvent, "starts" | "ends" | "registration">,
  now: string,
) => e.registration !== "Cancelado" && !finished(e, now);
export function eventNotice(e: SavedEvent, now: string) {
  if (finished(e, now)) return "";
  if (e.registration === "Cancelado") return "Evento cancelado";
  const day = now.slice(0, 10);
  const timing = e.starts.startsWith(day)
    ? "Hoje"
    : e.starts.startsWith(dateAdd(day, 1))
      ? "Amanhã"
      : "";
  const news = e.changes.filter((x) => x !== "Inscrições" && x !== "Preço");
  return [
    timing,
    news.length ? "Atualização: " + news.join(", ").toLowerCase() : "",
    e.changes.includes("Preço") ? cost(e.price) : "",
    e.changes.includes("Inscrições") ? stage(e, now) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function thisWeekend(starts: string, day: string) {
  const dow = new Date(day).getUTCDay();
  const sunday = dateAdd(day, (7 - dow) % 7);
  return (
    starts.slice(0, 10) >= (dow === 0 ? day : dateAdd(sunday, -1)) &&
    starts.slice(0, 10) <= sunday
  );
}
export function hasKm(info: EventItem["info"], km: number) {
  const source = [info?.distance, ...(info?.kits || []).map((k) => k.name)]
    .filter(Boolean)
    .join(" | ");
  const groups = source.matchAll(
    /(\d+(?:[.,]\d+)?(?:\s*(?:e|\/|,\s+)\s*\d+(?:[.,]\d+)?)*)\s*km?\b/gi,
  );
  for (const [group] of groups) {
    for (const value of group.match(/\d+(?:[.,]\d+)?/g) ?? []) {
      const n = Number(value.replace(",", "."));
      if (
        n === km ||
        (km === 21 && [21.097, 21.0975, 21.098, 21.1].includes(n)) ||
        (km === 42 && [42.195, 42.2].includes(n))
      )
        return true;
    }
  }
  return false;
}
const escapeText = (text: string) =>
  text
    .replace(/\\/g, "\\\\")
    .replace(/\r\n?|\n/g, "\\n")
    .replace(/[;,]/g, "\\$&");
function fold(line: string) {
  let out = "",
    bytes = 0;
  for (const ch of line) {
    const len = new TextEncoder().encode(ch).length;
    if (bytes + len > 75) {
      out += "\r\n ";
      bytes = 1;
    }
    out += ch;
    bytes += len;
  }
  return out;
}
function utc(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}
export function calendarEntry(e: Appointment, team?: string) {
  const day = e.starts.slice(0, 10);
  // Brazil has no daylight saving for upcoming local events. Use UTC for calendar clients.
  const stamp = (s: string) => utc(new Date(s.slice(0, 16) + ":00-03:00"));
  const start = e.info?.unknown
    ? "DTSTART;VALUE=DATE:" + day.replaceAll("-", "")
    : "DTSTART:" + stamp(e.starts);
  const uid = team ? e.id + "-" + day : e.id;
  const url = team
    ? "/equipes?id=" + encodeURIComponent(team)
    : "/?agenda=1&prova=" + encodeURIComponent(e.id) + "&origem=agenda";
  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//MOVVA//Agenda//PT",
      "BEGIN:VEVENT",
      "UID:" + uid + "@movvaaplicativo.com.br",
      "DTSTAMP:" + utc(new Date()),
      start,
      ...(!e.info?.unknown && e.ends && e.ends > e.starts
        ? ["DTEND:" + stamp(e.ends)]
        : []),
      "SUMMARY:" +
        escapeText(e.title + (e.info?.unknown ? " (horário a confirmar)" : "")),
      "LOCATION:" + escapeText([e.place, e.city].filter(Boolean).join(", ")),
      "URL:" + publicOrigin + url,
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + escapeText(e.title),
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ]
      .map(fold)
      .join("\r\n") + "\r\n"
  );
}
