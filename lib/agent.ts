// Parses the JSON produced by the event research agent (prompts/agente-eventos.md).
// Client-safe: no database or SDK imports.
import { z } from "zod";
import { topics, uniqueComments } from "./feedback";

const list = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .nullish()
    .transform((v) => v ?? []);
const text = z
  .string()
  .nullish()
  .transform((v) => v ?? "");
export const agentOutput = z.object({
  run_date: text,
  events: list(
    z.looseObject({
      sources: list(z.string()),
      confidence: text,
    }),
  ),
  updates: list(
    z.object({
      website: z.string(),
      changes: z.record(z.string(), z.unknown()),
      sources: list(z.string()),
    }),
  ),
  feedback: list(
    z.object({
      event_title: text,
      organizer: text,
      edition: text,
      day: text,
      url: text,
      comments: list(z.object({ text: z.string(), topics: list(z.number()) })),
      flagged: list(z.string()),
    }),
  ),
  leads: list(z.object({ title: text, url: z.string(), why: text })),
});
export type AgentOutput = z.infer<typeof agentOutput>;
export type AgentFeedback = AgentOutput["feedback"][number];

export function parseAgent(raw: string): AgentOutput {
  const start = raw.indexOf("{"),
    end = raw.lastIndexOf("}");
  if (start < 0 || end < start) throw Error("JSON do agente não encontrado.");
  return agentOutput.parse(JSON.parse(raw.slice(start, end + 1)));
}

// Comparable form of a link: https only, no tracking params, hash or trailing slash.
export function linkKey(input: string) {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== "https:") return "";
    url.hash = "";
    for (const k of [...url.searchParams.keys()])
      if (/^(utm_|igsh|fbclid|gclid)/i.test(k)) url.searchParams.delete(k);
    url.searchParams.sort();
    url.hostname = url.hostname.replace(/^www\./, "");
    url.pathname = url.pathname.replace(/\/+$/, "");
    return url.href.replace(/\/$/, "").toLowerCase();
  } catch {
    return "";
  }
}

export function titleKey(title: string, starts: string) {
  return (
    title
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim() +
    "|" +
    starts.slice(0, 10)
  );
}

// Turns one feedback batch into the editor state: distinct lines and valid topic codes per line.
export function feedbackDraft(f: AgentFeedback) {
  const lines: string[] = [],
    rows: number[][] = [];
  const seen = new Set<string>();
  for (const c of f.comments) {
    const [line] = uniqueComments(c.text.replace(/\s+/g, " ").slice(0, 700));
    const key = line?.toLowerCase().replace(/[\p{P}\s]/gu, "");
    if (!line || seen.has(key)) continue;
    seen.add(key);
    lines.push(line);
    rows.push(
      [
        ...new Set(
          c.topics.filter(
            (n) => Number.isInteger(n) && n && Math.abs(n) <= topics.length,
          ),
        ),
      ].slice(0, 6),
    );
  }
  return { raw: lines.join("\n"), rows };
}
