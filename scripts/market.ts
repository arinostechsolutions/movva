import { observe } from "../lib/activity";
import { XMLParser } from "fast-xml-parser";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import type { Plan } from "../lib/office";
import { produce } from "./producer";
import { orlaBrief } from "../lib/orla";
const youtube = "https://www.youtube.com/feeds/videos.xml?channel_id=";
export const feeds = {
  Runna: youtube + "UCIvSfdLy4M2v3EUHcw0_xaw",
  "The Running Channel": youtube + "UCX7dV4OPDSutwMUauSD5AAA",
  Garmin: youtube + "UC6vopISsINRLQ8seRlI_LtA",
  "Sua Corrida": "https://www.suacorrida.com.br/feed/",
  "Running USA": "https://www.runningusa.org/feed/",
  "Runner’s World": "https://www.runnersworld.com/rss/all.xml/",
  "Canadian Running": "https://runningmagazine.ca/feed/",
  "DC Rainmaker": "https://www.dcrainmaker.com/feed",
};
const themes = {
  comunidade:
    /\b(club[s]?|grupo[s]?|community|social|crew|team|equipe|amigos)\b/i,
  tecnologia: /\b(garmin|gps|watch|strava|app|wearable|relógio)\b/i,
  desafio:
    /\b(desafio|challenge|goal|meta|streak|training|treino|workout|beginner)\b/i,
  provas:
    /\b(race|races|marathon|5k|10k|trail|corrida|prova|maratona|registration|inscriç)/i,
};
export type Topic = keyof typeof themes;
export type Signal = {
  source: string;
  title: string;
  url: string;
  date: string;
  topic: Topic;
};
export function extract(
  source: string,
  xml: string,
  now = Date.now(),
): Signal[] {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error("XML");
  const doc = new XMLParser({
    ignoreAttributes: false,
    processEntities: false,
    parseTagValue: false,
  }).parse(xml);
  const entries = doc.feed?.entry ?? doc.rss?.channel?.item;
  if (!entries) throw Error("feed");
  const result: Signal[] = [];
  for (const e of [entries].flat().slice(0, 30)) {
    const title = String(e.title || "")
      .replaceAll("&amp;", "&")
      .slice(0, 150);
    const time = Date.parse(e.published || e.pubDate);
    const topic = (Object.keys(themes) as Topic[]).find((k) =>
      themes[k].test(title),
    );
    if (
      !topic ||
      !Number.isFinite(time) ||
      time > now ||
      now - time > 14 * 86400000
    )
      continue;
    try {
      const link = new URL(e.link?.["@_href"] ?? e.link);
      if (link.protocol === "https:" && !link.username && !link.password)
        result.push({
          source,
          title,
          url: link.href.slice(0, 500),
          date: new Date(time).toISOString(),
          topic,
        });
    } catch {
      continue;
    }
  }
  return result;
}
async function collect() {
  const failed: string[] = [];
  const groups = await Promise.all(
    Object.entries(feeds).map(async ([name, url]) => {
      try {
        const res = await fetch(url, {
          signal: AbortSignal.timeout(10000),
          redirect: "follow",
        });
        if (!res.ok || !res.body) throw Error();
        const chunks = [];
        let size = 0;
        for await (const part of res.body as unknown as AsyncIterable<Uint8Array>) {
          if ((size += part.length) > 1500000) throw Error();
          chunks.push(part);
        }
        return extract(name, Buffer.concat(chunks).toString());
      } catch {
        failed.push(name);
        return [];
      }
    }),
  );
  return { failed, signals: groups.flat() };
}
export function rank(signals: Signal[], previous: string[]) {
  const unique = [...new Map(signals.map((s) => [s.url, s])).values()].sort(
    (a, b) => b.date.localeCompare(a.date),
  );
  const scores = (Object.keys(themes) as Topic[])
    .map((topic) => {
      const list = unique.filter((s) => s.topic === topic);
      const sources = new Set(list.map((s) => s.source)).size;
      const fresh = list.filter((s) => !previous.includes(s.url)).length;
      return {
        topic,
        sources,
        fresh,
        count: list.length,
        weight: sources * 4 + Math.min(3, fresh),
      };
    })
    .sort((a, b) => b.weight - a.weight);
  return { scores, items: unique };
}
const routes = {
  comunidade: "Conheça as comunidades e encontre companhia para correr.",
  tecnologia: "Organize suas provas favoritas em uma só agenda.",
  desafio: "Escolha um desafio e acompanhe sua participação.",
  provas: "Compare as provas da região e salve sua favorita.",
};
type ReportSnapshot = { topic: Topic; copy: string; baseline: number };
export function formulate(
  signals: Signal[],
  previous: string[],
  plan: Plan,
  last?: ReportSnapshot,
) {
  const { scores, items } = rank(signals, previous);
  const best = scores[0];
  const alternate = scores.find(
    (s) => s.topic !== last?.topic && s.sources >= 2 && s.fresh > 0,
  );
  const explore =
    last &&
    plan.s.accounts <= last.baseline &&
    last.topic === best.topic &&
    alternate;
  const suggestion = explore || best;
  const topic: Topic =
    plan.focus === "activation"
      ? "desafio"
      : plan.focus === "partners"
        ? "comunidade"
        : plan.key === "form"
          ? "provas"
          : suggestion.sources
            ? suggestion.topic
            : plan.key === "invite"
              ? "comunidade"
              : "provas";
  const change =
    plan.focus === "accounts" &&
    plan.s.complete &&
    plan.s.visits >= 50 &&
    plan.s.opens * 5 < plan.s.visits &&
    !last?.copy &&
    (scores.find((s) => s.topic === topic)?.sources ?? 0) >= 2;
  const copy = change ? routes[topic] : "";
  const action =
    plan.focus === "partners"
      ? "Patrocine um desafio na MOVVA."
      : routes[topic];
  const messages: [number, number, string][] = [
    [
      7,
      1,
      best.sources
        ? best.topic + " · " + best.sources + " fontes em 14 dias"
        : "Sem sinal recente. Usar dados internos.",
    ],
    [1, 0, plan.s.week + " cadastros em 7 dias. " + plan.title + "."],
    [0, plan.owner, plan.reason],
    [plan.owner, 4, "Preparar campanha sobre " + topic + "."],
    [4, 6, action],
    [
      6,
      0,
      copy
        ? "Testar chamada no Radar por até 24h."
        : "Manter a entrada atual do Radar.",
    ],
  ];
  return {
    topic,
    scores,
    items,
    copy,
    messages,
    action,
    rationale:
      explore && topic === explore.topic
        ? "Base sem crescimento desde o último ciclo. Variar o tema com sinais novos."
        : topic === best.topic && best.sources
          ? "Tema com maior pontuação por diversidade de fontes e novidade."
          : "Tema escolhido pela estratégia interna.",
    measure: plan.measure,
    baseline: plan.s.accounts,
  };
}
export type Report = ReturnType<typeof formulate> & {
  motion?: Awaited<ReturnType<typeof produce>>["qa"] | null;
  failed: string[];
  day: string;
  ready: boolean;
  created: string;
  delta: number;
};
export async function discovery() {
  const row =
    await one(sql`select p.revision,r.plan,(now() at time zone 'America/Sao_Paulo')::date::text as day from office_policy p join office_rounds r using(revision)
 where not paused and r.slot=floor(extract(epoch from now())/3600) and not exists(select from market_reports m where m.day=(now() at time zone 'America/Sao_Paulo')::date and m.revision=p.revision and (m.ready or m.attempts>=3 or m.created>now()-interval '60 minutes'))`);
  if (!row) return;
  return observe("research", async () => {
    const prior = await one(
      sql`select report from market_reports where day<${row.day} order by day desc,revision desc limit 1`,
    );
    const { failed, signals } = await collect();
    const report = formulate(
      signals,
      (prior?.report?.items || []).map((s: Signal) => s.url),
      row.plan,
      prior?.report,
    );
    const ready = failed.length < Object.keys(feeds).length;
    const brief = orlaBrief(report.topic, row.plan.focus === "partners", report.action, row.day);
    report.messages.push([4, 0, "Roteiro de corrida para revisão · " + brief.place]);
    const assets = await produce(
      report.topic,
      row.plan.focus === "partners",
    ).catch(() => null);
    const motion = assets?.qa ?? null;
    const done = !!assets?.video && ready;
    await q(sql`insert into market_reports(day,revision,report,ready,image,video)
   select ${row.day},revision,${JSON.stringify({ ...report, failed, brief, motion })}::jsonb,${done},${assets?.image ?? null},${assets?.video ?? null} from office_policy where revision=${row.revision} and not paused
   on conflict(day,revision) do update set report=excluded.report,ready=excluded.ready,image=excluded.image,video=excluded.video,created=now(),attempts=market_reports.attempts+1 where not market_reports.ready`);
    await q(
      sql`delete from market_reports where created<now()-interval '14 days'`,
    );
    console.log(
      "Discovery",
      signals.length,
      "sinais",
      failed.length,
      "falhas",
      "mídia",
      motion?.status ?? "erro de renderização",
    );
  });
}
