import type { EventItem } from "./shared";
export const stages = [
  "A confirmar",
  "Inscrições abertas",
  "Em breve",
  "Inscrições encerradas",
  "Esgotado",
  "Cancelado",
] as const;
export type Stage = (typeof stages)[number] | "Realizado" | "Em andamento";
export type RaceFields = {
  info?: {
    unknown?: boolean;
    whatsapp?: string;
    cancellation?: { notice: string; url: string };
    /** Diferencial da prova, até 160 caracteres. */
    highlight?: string;
    /** true quando o diferencial foi sugerido pela IA e não editado no painel. */
    highlightAi?: boolean;
    highlightType?: string;
    circuit?: { name: string; stage?: string; context?: string };
    insightSource?: string;
    /** IA não achou diferencial ou o painel removeu: não sugerir de novo. */
    noHighlight?: boolean;
    /** Destaque patrocinado até esta data (YYYY-MM-DD), inclusive. */
    sponsoredUntil?: string;
    distance?: string;
    deadline?: string;
    pickup?: string;
    lot?: string;
    proof?: string;
    source?: string;
    unconfirmed?: boolean;
    prior?: string[];
    profile?: {
      name: string;
      about: string;
      total: number;
      next: string;
      channel: string;
      url?: string;
    };
    kits?: {
      name: string;
      audience: string;
      value: number | null;
      fee: number | null;
      total: number | null;
      lot: string;
      items: string;
    }[];
  };
  price: number | null;
  website: string;
  registration: (typeof stages)[number];
  opens: string | null;
  closes: string | null;
  ends: string | null;
  checked: string;
  sample: boolean;
};
export type Race = EventItem & {
  /** Among the most viewed upcoming events in the last 7 days. */
  recommended?: boolean;
  hot?: boolean;
  topics?: { type: string; topic: string }[] | null;
  score: number | null;
  votes: number;
};
export type Opinion = {
  id: string;
  name: string;
  stars: number;
  comment: string;
  posted: string;
  status: "pending" | "approved" | "rejected";
  mine: boolean;
  title?: string;
};
export function clockRJ(now = new Date()) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const p = Object.fromEntries(parts.map((v) => [v.type, v.value]));
  return p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute;
}
export function finished(e: Pick<EventItem, "ends" | "starts">, now: string) {
  return e.ends ? now >= e.ends : now.slice(0, 10) > e.starts.slice(0, 10);
}
export function stage(
  e: Pick<
    EventItem,
    "registration" | "starts" | "ends" | "opens" | "closes" | "info"
  >,
  now = clockRJ(),
): Stage {
  if (e.registration === "Cancelado") return e.registration;
  if (finished(e, now))
    return "Realizado";
  if (!e.info?.unknown && now >= e.starts) return "Em andamento";
  if (
    e.registration === "Esgotado" ||
    e.registration === "Inscrições encerradas"
  )
    return e.registration;
  if (e.closes && now >= e.closes) return "Inscrições encerradas";
  if (
    !e.closes &&
    e.info?.deadline &&
    now.slice(0, 10) > e.info.deadline &&
    (e.registration === "Inscrições abertas" || (e.opens && now >= e.opens))
  )
    return "Inscrições encerradas";
  if (e.opens) return now >= e.opens ? "Inscrições abertas" : "Em breve";
  return e.registration;
}
export function cost(price: number | null) {
  if (price == null) return "Preço a confirmar";
  if (price === 0) return "Gratuito";
  return (
    "A partir de " +
    (price / 100).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    })
  );
}
