import type postgres from "postgres";
import { z } from "zod";
import { linkKey, titleKey } from "../lib/agent";
import { matchRace, towns, type Known } from "../lib/discovery";
import { dateAdd, sports } from "../lib/shared";

// Only public event pages. No arbitrary hosts, redirects, cookies or AI calls.
const hosts = new Set([
  "ticketsports.com.br",
  "sympla.com.br",
  "doity.com.br",
  "minhasinscricoes.com.br",
  "tickets.siuni.com.br",
  "mobilizaeventos.com.br",
  "brasilquecorre.com",
  "meiamaratonaregiaodoslagos.com.br",
  "ultratribrasil.com",
  "alvoradarace.com.br",
]);
function trusted(raw: string) {
  const u = URL.parse(raw);
  return (
    u &&
    u.protocol === "https:" &&
    !u.port &&
    !u.username &&
    !u.password &&
    hosts.has(u.hostname.replace(/^www\./, "")) &&
    !u.search &&
    !u.hash &&
    u.pathname !== "/" &&
    !/login|logout|redirect|checkout|cancelar|unsubscribe/i.test(u.pathname)
  );
}
async function page(url: string) {
  const res = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (
    !res.ok ||
    !res.body ||
    !res.headers.get("content-type")?.includes("text/html")
  ) {
    await res.body?.cancel();
    throw Error();
  }
  const reader = res.body.getReader(),
    decoder = new TextDecoder();
  let html = "",
    size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return html + decoder.decode();
      size += value.length;
      if (size > 1500000) throw Error();
      html += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
}
const text = z.string().trim().min(1).max(100);
const input = z.object({
  title: text,
  city: z.enum(towns),
  sport: z.enum(sports),
  kind: z.enum(["Prova", "Treino"]),
  website: z.string().max(1000),
  starts: z.iso.datetime({ local: true, precision: -1 }).optional(),
  place: z.string().optional(),
  registration: z.string().optional(),
});
type Event = z.infer<typeof input>;
const evidence = z.object({
  name: text,
  startDate: z.string(),
  eventStatus: z.string().optional(),
  endDate: z.string().optional(),
  location: z.object({
    name: text,
    address: z.object({ addressLocality: text, addressRegion: text }),
  }),
  organizer: z.object({ name: text }).optional(),
});
function structured(html: string) {
  const events: unknown[] = [];
  for (const match of html.matchAll(
    /<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi,
  )) {
    try {
      const raw = JSON.parse(match[1]);
      for (const obj of [raw].flat()) {
        for (const v of [
          obj,
          ...(Array.isArray(obj?.["@graph"]) ? obj["@graph"] : []),
        ])
          if (["Event", "SportsEvent"].includes(v?.["@type"])) events.push(v);
      }
    } catch {
      continue;
    }
  }
  return events;
}
const norm = (s: string) => titleKey(s, "").slice(0, -1);
const city = (s: string) => norm(s).replace(/^armacao dos buzios$/, "buzios");
const name = (s: string) =>
  norm(s)
    .replace(/\b20\d\d\b/g, "")
    .trim();
const unsafe = (s: string) =>
  /@|https?:|www\.|whatsapp|[<>]|\d{8}|\d{4}[- ]\d{4}|[\r\n]/i.test(s);
function local(raw: string) {
  if (
    !z.iso.datetime({ local: true, offset: true }).safeParse(raw).success ||
    !Number.isFinite(Date.parse(raw))
  )
    return "";
  if (/(Z|[+-]\d\d:\d\d)$/.test(raw))
    return new Date(Date.parse(raw) - 10800000).toISOString().slice(0, 16);
  return raw.slice(0, 16);
}
function confirm(e: Event, date: string, html: string) {
  const list = structured(html);
  if (list.length !== 1)
    return "Fonte sem uma edição única em dados estruturados";
  const parsed = evidence.safeParse(list[0]);
  if (!parsed.success)
    return "Fonte sem nome, data, local, município ou estado verificável";
  const v = parsed.data,
    address = v.location.address,
    starts = local(v.startDate);
  if (
    !name(e.title) ||
    norm(e.title) !== norm(v.name) ||
    [e.title, v.name, v.location.name, v.organizer?.name || ""].some(unsafe)
  )
    return "Título divergente ou dados impróprios para publicação";
  if (
    !["rj", "rio de janeiro", "br rj"].includes(norm(address.addressRegion)) ||
    city(address.addressLocality) !== city(e.city)
  )
    return "Município ou estado divergente na fonte";
  if (e.place && norm(e.place) !== norm(v.location.name))
    return "Local divergente na fonte";
  if (
    !starts ||
    starts.slice(0, 10) !== date ||
    starts.endsWith("T00:00") ||
    (e.starts && e.starts !== starts) ||
    [...v.name.matchAll(/\b20\d\d\b/g)].some((m) => m[0] !== date.slice(0, 4))
  )
    return "Data, ano da edição ou horário divergente ou incompleto";
  if (
    (v.eventStatus &&
      !/^(?:https?:\/\/schema.org\/)?EventScheduled$/.test(v.eventStatus)) ||
    /cancelad|adiad|suspens|remarcad/i.test(v.name)
  )
    return "Situação da prova exige conferência";
  const ends = v.endDate ? local(v.endDate) : null;
  if (v.endDate && (!ends || ends <= starts || ends.slice(0, 10) !== date))
    return "Período da prova exige conferência";
  return {
    ...e,
    starts,
    ends,
    place: v.location.name,
    organizer: v.organizer?.name || "",
  };
}
function duplicate(rows: Known[], e: Event, date: string) {
  const normalized = rows.map((r) => ({ ...r, city: city(r.city) }));
  return (
    matchRace(normalized, { ...e, starts: date, city: city(e.city) }) ||
    normalized.find((r) => {
      const sameDay = r.starts.slice(0, 10) === date,
        sameCity = r.city === city(e.city);
      return (
        (sameDay &&
          (linkKey(r.website) === linkKey(e.website) ||
            name(r.title) === name(e.title))) ||
        (sameCity &&
          e.kind === "Prova" &&
          r.starts.startsWith(date.slice(0, 4)) &&
          (name(r.title) === name(e.title) ||
            linkKey(r.website) === linkKey(e.website)))
      );
    })
  );
}
const manual: Record<string, string> = {
  "Alerta de prova": "Alteração de prova existente exige revisão",
  Atualização: "Conferir mudança antes de substituir dados publicados",
  Síntese: "Revisar opiniões e atribuição à edição",
  "Relato a verificar": "Verificar edição e contexto do relato",
  Pista: "Falta data confirmada",
  "Grupo de corrida": "Confirmar responsável pelo grupo",
};
type Draft = { id: string; category: string; payload: Record<string, unknown> };
const existing = (sql: postgres.Sql | postgres.TransactionSql, day: string) =>
  sql<
    Known[]
  >`select id,title,city,website,to_char(starts,'YYYY-MM-DD"T"HH24:MI') as starts from radar_events where not sample and starts>=${day}::date-365`;
export async function approve(db: postgres.Sql, day: string, read = page) {
  const queue = await db<
    Draft[]
  >`select id,category,payload from radar_drafts where not dismissed order by payload->'decision'->>'checked' nulls first,created desc,id`;
  const known = await existing(db, day);
  let published = 0,
    lookups = 0;
  for (const row of queue) {
    const p = row.payload;
    if (!p || typeof p !== "object" || Array.isArray(p)) continue;
    let checked = false;
    const record = async (
      tx: postgres.Sql | postgres.TransactionSql,
      reason: string,
      eventId = "",
    ) => {
      const decision = {
        day,
        reason,
        eventId,
        checked: checked ? day : (p.decision as { checked?: string })?.checked,
      };
      const changed =
        await tx`update radar_drafts set dismissed=${!!eventId},payload=jsonb_set(payload,'{decision}',${tx.json(decision as postgres.JSONValue)}::jsonb) where id=${row.id} and not dismissed and payload=${tx.json(p as postgres.JSONValue)}::jsonb returning id`;
      return changed.length;
    };
    async function evaluate() {
      if (!["Novo evento", "Corre"].includes(row.category) || p.target)
        return manual[row.category] || "Categoria exige revisão";
      if (p.whatsapp)
        return "Confirmar canal oficial de inscrição por WhatsApp";
      const parsed = input.safeParse(p.event);
      if (!parsed.success)
        return "Dados obrigatórios ausentes ou formato inválido";
      const e = parsed.data;
      const date = e.starts?.slice(0, 10) ?? String(p.note).split(" · ")[1];
      if (
        !z.iso.date().safeParse(date).success ||
        date < day ||
        date > dateAdd(day, e.kind === "Treino" ? 45 : 365)
      )
        return "Data ausente, passada ou fora da janela";
      const hit = duplicate(known, e, date);
      if (hit)
        return (
          "Possível duplicidade com " +
          hit.title +
          " · " +
          hit.starts.slice(0, 10)
        );
      if (
        e.registration === "Cancelado" ||
        String(p.note).includes("Conferir outra fonte")
      )
        return "Cancelamento ou divergência entre fontes";
      if (!trusted(e.website) || p.url !== e.website)
        return "Fonte fora da lista validada ou link indireto";
      if (lookups++ >= 20)
        return "Limite de 20 verificações de páginas por rodada";
      checked = true;
      let html: string;
      try {
        html = await read(e.website);
      } catch {
        return "Fonte indisponível, redirecionada ou inválida";
      }
      const v = confirm(e, date, html);
      if (typeof v === "string") return v;
      if (row.category === "Corre" && e.kind !== "Treino")
        return "Modalidade de encontro divergente";
      return db.begin(async (tx) => {
        const [locked] =
          await tx`select id from radar_drafts where id=${row.id} and not dismissed and payload=${tx.json(p as postgres.JSONValue)}::jsonb for update`;
        if (!locked) return;
        await tx`lock table radar_events in share row exclusive mode`;
        if (duplicate(await existing(tx, day), v, date))
          return "Possível duplicidade detectada na publicação";
        const [added] =
          await tx`insert into radar_events(title,city,kind,sport,place,starts,ends,website,organizer,checked,details)
 values(${v.title},${v.city},${v.kind},${v.sport},${v.place},${v.starts},${v.ends},${v.website},${v.organizer},${day},'Confira modalidades, valores e inscrições na página do evento.') returning id`;
        if (
          !(await record(
            tx,
            "Edição, horário e local confirmados na fonte",
            added.id,
          ))
        )
          throw Error("Rascunho alterado");
        known.push({ ...v, id: added.id });
        published++;
      });
    }
    const reason = await evaluate();
    if (reason) await record(db, reason);
  }
  return published;
}
