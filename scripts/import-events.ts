// Imports the JSON produced by the event research agent.
// Usage: npm run import-events -- arquivo.json          (simulação, não grava)
//        npm run import-events -- arquivo.json --apply  (grava no banco)
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { today } from "../lib/shared";
import { importInfo } from "../lib/event-place";
import { parseAgent, linkKey, titleKey } from "../lib/agent";
import { eventInput, datesOk, datesMessage, EventInput } from "../lib/reviews";

const updatable = [
  "title",
  "place",
  "starts",
  "ends",
  "price",
  "registration",
  "opens",
  "closes",
  "details",
  "organizer",
] as const;
const why = (err: unknown) =>
  err instanceof z.ZodError
    ? err.issues.map((i) => i.path.join(".") + ": " + i.message).join("; ")
    : String((err as Error).message ?? err);
// Agents sometimes send numeric prices.
const fix = (o: Record<string, unknown>) =>
  typeof o.price === "number" ? { ...o, price: String(o.price) } : o;
// Database values back to the agent/admin input format.
const asInput = (r: any) => ({
  ...r,
  price: r.price == null ? "" : (r.price / 100).toFixed(2).replace(".", ","),
  ends: r.ends ?? "",
  opens: r.opens ?? "",
  closes: r.closes ?? "",
});

async function main() {
  const [file] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const apply = process.argv.includes("--apply");
  if (!file) throw Error("Informe o arquivo JSON do agente.");
  const url = process.env.DATABASE_PUBLIC_URL || process.env.DATABASE_URL;
  if (!url) throw Error("Configure DATABASE_PUBLIC_URL ou DATABASE_URL.");
  const out = parseAgent(readFileSync(file, "utf8"));
  const db = postgres(url, { max: 1 });
  const day = today();
  try {
    const existing =
      await db`select id,title,city,sport,place,kind,details,organizer,price,registration,website,opens,closes,ends,
      to_char(starts,'YYYY-MM-DD"T"HH24:MI') starts from radar_events`;
    const byLink = new Map(
      existing.filter((e) => e.website).map((e) => [linkKey(e.website), e]),
    );
    const byTitle = new Set(existing.map((e) => titleKey(e.title, e.starts)));

    const highlights = new Map<EventInput, string>();
    const inserts: EventInput[] = [],
      leads: [string, string][] = [],
      updates: [string, EventInput][] = [],
      report: string[] = [];
    const lead = (link: string, title: string, reason: string) => {
      const key = linkKey(link);
      if (key && !byLink.has(key))
        leads.push([link.trim(), title.slice(0, 300)]);
      report.push(`  ↪ revisão: ${title} (${reason})`);
    };

    for (const raw of out.events) {
      const name = String(raw.title ?? "?");
      try {
        const e = eventInput.parse(fix(raw));
        if (!datesOk(e)) throw Error(datesMessage);
        if (!e.website) throw Error("website ausente");
        const link = linkKey(e.website),
          tk = titleKey(e.title, e.starts);
        if (byLink.has(link) || byTitle.has(tk)) {
          report.push(`  = já existe: ${name}`);
          continue;
        }
        byLink.set(link, e);
        byTitle.add(tk);
        if (raw.confidence === "baixa") {
          lead(e.website, e.title, "confiança baixa");
          continue;
        }
        inserts.push(e);
        const h =
          typeof raw.highlight === "string"
            ? raw.highlight.replace(/\s+/g, " ").trim().slice(0, 160)
            : "";
        if (h.length >= 10) highlights.set(e, h);
        report.push(`  + novo: ${e.title} · ${e.city} · ${e.starts}`);
      } catch (err) {
        report.push(`  ✗ inválido: ${name} → ${why(err)}`);
        const link = typeof raw.website === "string" ? raw.website : "";
        if (link) lead(link, name, "dados incompletos");
      }
    }

    for (const u of out.updates) {
      const current = byLink.get(linkKey(u.website));
      if (!current?.id) {
        report.push(`  ✗ update sem evento cadastrado: ${u.website}`);
        continue;
      }
      try {
        const changes = Object.fromEntries(
          updatable.filter((k) => k in u.changes).map((k) => [k, u.changes[k]]),
        );
        const e = eventInput.parse(fix({ ...asInput(current), ...changes }));
        if (!datesOk(e)) throw Error(datesMessage);
        updates.push([current.id, e]);
        report.push(
          `  ~ atualizado: ${current.title} → ${Object.keys(changes).join(", ")}`,
        );
      } catch (err) {
        report.push(`  ✗ update inválido: ${current.title} → ${why(err)}`);
      }
    }

    for (const l of out.leads) lead(l.url, l.title || l.url, l.why || "lead");

    console.log(
      `Agente ${out.run_date || "?"} · ${apply ? "GRAVANDO" : "simulação"}`,
    );
    console.log(report.join("\n") || "  (nada novo)");
    console.log(
      `\n${inserts.length} novos · ${updates.length} atualizações · ${leads.length} links para revisão · ${out.feedback.length} lotes de opiniões`,
    );
    if (out.feedback.length)
      console.log(
        "Opiniões: cole este JSON em /admin → Opiniões sobre as provas → Importar do agente. Os comentários não são gravados pelo script.",
      );
    if (!apply) {
      console.log("Nada foi gravado. Repita com --apply para gravar.");
      return;
    }
    await db.begin(async (tx) => {
      for (const e of inserts)
        await tx`insert into radar_events(title,city,sport,place,starts,kind,details,organizer,price,registration,website,opens,closes,ends,checked,info)
          values(${e.title},${e.city},${e.sport},${e.place},${e.starts},${e.kind},${e.details},${e.organizer},${e.price},${e.registration},${e.website},${e.opens},${e.closes},${e.ends},${day},${JSON.stringify(importInfo(e, highlights.get(e)))}::jsonb)`;
      for (const [id, e] of updates)
        await tx`update radar_events set title=${e.title},place=${e.place},starts=${e.starts},ends=${e.ends},price=${e.price},registration=${e.registration},
          opens=${e.opens},closes=${e.closes},details=${e.details},organizer=${e.organizer},checked=${day} where id=${id}`;
      for (const [link, title] of leads)
        await tx`insert into radar_sources(url,title,found) values(${link},${title},${day}) on conflict do nothing`;
    });
    console.log("Gravado.");
  } finally {
    await db.end();
  }
}
main().catch((err) => {
  console.error(why(err));
  process.exitCode = 1;
});
