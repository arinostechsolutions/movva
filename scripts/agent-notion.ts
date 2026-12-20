import { setTimeout as wait } from "node:timers/promises";
import { dateAdd } from "../lib/shared";
import {
  duplicate,
  leadText,
  type Edition,
  type Entry,
  type Kind,
} from "./agent-plan";

type Prop = {
  title?: { plain_text: string }[];
  select?: { name: string };
  date?: { start: string };
  url?: string;
};
type Page = { properties: Record<string, Prop> };
const text = (content: string) => [
  { type: "text", text: { content: content.slice(0, 1900) } },
];
const select = (name: string) => ({ select: { name } });

export function notion(env = process.env, send = fetch) {
  const token = env.NOTION_TOKEN,
    actions = env.NOTION_ACTIONS_ID,
    diary = env.NOTION_DIARY_ID;
  if (!token || !actions || !diary) return;
  async function post(path: string, body: object, method = "POST") {
    await wait(365);
    const res = await send("https://api.notion.com/v1/" + path, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: "Bearer " + token,
        "Notion-Version": "2025-09-03",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw Error("Notion HTTP " + res.status);
    return res.json();
  }
  async function rows(id: string, filter?: object) {
    const list: Page[] = [];
    let cursor: string | undefined;
    do {
      const r = await post("data_sources/" + id + "/query", {
        filter,
        start_cursor: cursor,
      });
      list.push(...r.results);
      cursor = r.next_cursor;
    } while (cursor);
    return list;
  }
  async function queue(): Promise<Entry[]> {
    return (await rows(actions!)).map(({ properties: p }) => ({
      title: p.Oportunidade.title!.map((v) => v.plain_text).join(""),
      url: p.Fonte.url || "",
      stage: p.Etapa.select?.name,
      review: p["Revisão"].date?.start,
    }));
  }
  async function create(id: string, properties: object, body: string) {
    const chunks = Array.from(body.matchAll(/[\s\S]{1,1700}/gu), (m) => m[0]);
    return post("pages", {
      parent: { type: "data_source_id", data_source_id: id },
      properties,
      children: chunks.map((s) => ({
        object: "block",
        type: "paragraph",
        paragraph: { rich_text: text(s) },
      })),
    });
  }
  async function sync(day: string, kind: Kind, edition: Edition) {
    if (kind === "Revisão semanal") {
      const task = "Experimento · " + edition.priority.slice(0, 85);
      const known = await queue();
      if (!known.some((r) => r.title === task)) {
        await create(
          actions!,
          {
            Oportunidade: { title: text(task) },
            Etapa: select("Preparar"),
            Frente: select("Produto"),
            "Próxima ação": { rich_text: text(edition.priority) },
            Revisão: { date: { start: dateAdd(day, 7) } },
          },
          edition.body,
        );
      }
    }
    if (edition.leads?.length) {
      const known = await queue();
      for (const lead of edition.leads) {
        if (known.some((r) => duplicate(r, lead))) continue;
        await create(
          actions!,
          {
            Oportunidade: { title: text(lead.title) },
            Etapa: select("Avaliar"),
            Frente: select(lead.area),
            "Próxima ação": { rich_text: text(lead.next) },
            Fonte: { url: lead.url },
            Revisão: { date: { start: dateAdd(day, 1) } },
          },
          leadText(lead),
        );
        known.push(lead);
      }
    }
    const filter = {
      and: [
        { property: "Dia", date: { equals: day } },
        { property: "Rotina", select: { equals: kind } },
      ],
    };
    if ((await rows(diary!, filter)).length) return;
    await create(
      diary!,
      {
        Edição: { title: text(kind + " • " + day) },
        Dia: { date: { start: day } },
        Rotina: select(kind),
        Situação: select(edition.partial ? "Parcial" : "Completa"),
        Prioridade: { rich_text: text(edition.priority) },
        ...(kind === "Resultados" ? { "E-mail": select("Aceito") } : {}),
        ...Object.fromEntries(
          Object.entries(edition.numbers || {}).map(([k, number]) => [
            k,
            { number },
          ]),
        ),
      },
      edition.body,
    );
  }
  return {
    post,
    create,
    queue,
    sync,
    async verify() {
      await Promise.all([
        post("data_sources/" + diary + "/query", { page_size: 1 }),
        post("data_sources/" + actions + "/query", { page_size: 1 }),
      ]);
    },
  };
}
