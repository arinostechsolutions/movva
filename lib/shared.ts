// Região dos Lagos. Weather coordinates live in lib/weather-service.ts.
export const cities = [
  "Araruama",
  "Saquarema",
  "Cabo Frio",
  "Arraial do Cabo",
  "Armação dos Búzios",
  "São Pedro da Aldeia",
  "Iguaba Grande",
  "Rio das Ostras",
  "Casimiro de Abreu",
] as const;
export type City = (typeof cities)[number];
export const isCity = (v: string): v is City =>
  (cities as readonly string[]).includes(v);
export const passwordMin = 6;
export const sports = [
  "Corrida",
  "Caminhada",
  "Ciclismo",
  "Natação",
  "Trilha",
  "Surf",
  "Triatlo",
  "Stand up paddle",
  "Canoagem",
  "Futebol",
  "Vôlei de praia",
  "Treino funcional",
  "Outro",
];
export function today() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
}
export function dateAdd(day: string, n: number) {
  return new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
}
export const fmt = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(day.slice(0, 10) + "T12:00:00Z")
    .toLocaleDateString("pt-BR", { ...options, timeZone: "UTC" })
    .replace(".", "");
export class Notice extends Error {}
export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Notice(message);
}
export type EventItem = import("./races").RaceFields & {
  recommended?:boolean;
  id: string;
  title: string;
  city: string;
  sport: string;
  place: string;
  starts: string;
  kind: string;
  details: string;
  organizer: string;
  feedback: import("./feedback").Post[];
};
export type Partner = {
  founder?:boolean;
  paidFrom?:string|null;
  bio: string;
  address: string;
  fee?: number | null;
  id: string;
  name: string;
  category: string;
  logo: string;
  master: boolean;
  benefit: string;
  active: boolean;
  clicks: number;
  issued: number;
  used: number;
};
export const ticketLabel = (n: number) => String(n).padStart(5, "0");
export type Result = {
  descending?:boolean;
  ticket: number;
  tickets?: number[];
  at: string;
  count: number;
};
export const ticketsOf = (result: Result) => result.tickets ?? [result.ticket];
export function placements(result: Result, g: Slot["giveaway"]) {
  const list=ticketsOf(result)
  return list.map((ticket,i)=>{
    const rank=result.descending ? list.length-i : i+1
    return {ticket,rank,prize:g?.prizes?.[rank-1]??g?.prize}
  })
}
export type Participant = { name: string; ticket: number; eligible: boolean };
export type Slot = {
  walk_goal?: boolean; walk_days?: number|null; walk_open?: boolean;
  extras?: {founder?:string; ambassador?:string};
  closed?: boolean;
  revision?:string;
  begin?: string;
  finish?: string;
  trial?:boolean;
  ticket?: number | null;
  winners?: Record<string, string> | null;
  eligible?: boolean;
  giveaway?: {
    prize: string;
    prizes?:string[];
    winnerCount?: number;
    deadline?: string;
  } | null;
  outcome?: Result | null;
  id: string;
  fee?: number | null;
  sponsor: string;
  title: string;
  proposal: string;
  benefit: string;
  banner: string;
  month: string;
  status: "pending" | "approved" | "rejected" | "paused";
  code?: string;
  used?: string;
  issued?: number;
  redeemed?: number;
  clicks?: number;
};
export type Merchant = {
  partner: Partner | null;
  slots: Slot[];
  day: string;
};
export const genders = ["Feminino", "Masculino"] as const;
// Signed-in athletes without these fields see the completion modal on the home screen.
export function needsDetails(p?: {
  email: string | null;
  birth_date: string | null;
  gender: string | null;
  activities: string[];
}) {
  return (
    !!p?.email &&
    (!p.birth_date ||
      !(genders as readonly string[]).includes(p.gender ?? "") ||
      !p.activities?.length)
  );
}
export type Profile = {
  photo?:string;cover?:string;
  ambassadorPublished?: boolean;
  ambassadorBadge?: "ambassador" | "founder";
  foundingMember?: boolean;
  full_name: string | null;
  name: string;
  email: string | null;
  birth_date: string | null;
  gender: string | null;
  activities: string[];
  whatsapp: string | null;
};
export type Data = {
  radarCopy?:string;
  movvers?: number;
  offers?: {id:string;store:string;city:string;benefit:string;until:string;redeemed?:boolean;uses?:number;request_id?:string}[];
  inviter?: { code: string; name: string } | null;
  plan?: import("./planner").Plan;
  founders?: {id:string; sponsor:string;email:string;invited:string|null;paid:string|null;message:string;details:import("./pricing").SponsorDetails}[];
  personal?: { slug: string; count: number; marked: boolean }[];
  weatherCalls?: number;
  founderEnrollment?: boolean;
  profile?: Profile;
  day: string;
  events: EventItem[];
  radarHealth?: {day:string;state:string;done:number;total:number;issues:{task:string;label:string;reason:string|null;status:string;retry:boolean}[]};
  radarCosts?: {day:string;searches:number;tokens:number;micro:number;calls:number}[];
  drafts?: {
    id: string;
    category: string;
    payload: {
      title: string;
      url: string;
      note: string;
      city?: string;
      positive?: string;
      negative?: string;
      target?: string;
      whatsapp?: string;
      whatsappSource?: string;
      event?: Partial<EventItem>;
      urls?: string[];
    };
  }[];
  sources?: { id: string; title: string; url: string }[];
  requests?: import("./legal").Ticket[];
  attended?: import("./legal").Ticket[];
  moderation?: import("./races").Opinion[];
  feedback?: import("./feedback").Post[];
  partners: Partner[];
  name: string;
  slots: Slot[];
  pastDraws: Slot[];
  admin: boolean;
};
export async function api(action: string, payload: object = {}) {
  const res = await fetch("/api/movva", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  const body = await res.json();
  if (!res.ok) throw Error(body.error || "Tente novamente");
  return body;
}
export async function upload(file: File, logo = false, merchant: boolean | "ambassador" | {team:string} = false) {
  check(file.size <= 8 * 1024 * 1024, "Use uma imagem de até 8 MB.");
  const { url, fields } = await api(typeof merchant==="object" ? "teamSign" : merchant === "ambassador" ? "ambSign" : merchant ? "merchantSign" : "sign", {
    logo, ...(typeof merchant==="object" ? {id:merchant.team} : {}),
  });
  const form = new FormData();
  for (const [key, value] of Object.entries(fields))
    form.append(key, String(value));
  form.append("file", file);
  const response = await fetch(url, { method: "POST", body: form });
  check(response.ok, "Falha no envio da imagem.");
  return (await response.json()).public_id as string;
}
