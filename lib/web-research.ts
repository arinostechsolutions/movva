import Anthropic from "@anthropic-ai/sdk";

export type Page = { url: string; text: string };
export type Research = { input: unknown; links: string[]; pages: Page[]; usd: number };
// Agregadores de terceiros não servem como fonte.
const blocked = ["corridasbr.com.br"];
// Pesquisa e abre páginas. O resultado volta por uma única ferramenta, e quem chama confere cada campo.
export async function research(o: {
  system: string;
  data: object;
  searches: number;
  schema: Anthropic.Tool.InputSchema;
  step: (n: number) => void;
}): Promise<Research> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 50_000, maxRetries: 0 });
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: JSON.stringify(o.data) }];
  const out: Research = { input: null, links: [], pages: [], usd: 0 };
  for (let turn = 0; turn < 3; turn++) {
    const stream = client.messages.stream({
      model: "claude-haiku-5-5",
      max_tokens: 4000,
      output_config: { effort: "low" },
      system: o.system + " Termine sempre chamando registrar uma única vez.",
      tools: [
        {
          type: "web_search_20260318", name: "web_search", max_uses: o.searches, allowed_callers: ["direct"],
          blocked_domains: blocked,
          user_location: { type: "approximate", country: "BR", timezone: "America/Sao_Paulo" },
        },
        { type: "web_fetch_20260318", name: "web_fetch", max_uses: 3, max_content_tokens: 8000, allowed_callers: ["direct"], blocked_domains: blocked },
        {
          name: "registrar", strict: true,
          description: "Registra o resultado. Datas em AAAA-MM-DD, horário em HH:MM, uf com duas letras. Campo desconhecido fica vazio.",
          input_schema: o.schema,
        },
      ],
      messages,
    });
    for await (const e of stream)
      if (e.type === "content_block_start" && e.content_block.type === "server_tool_use" && e.content_block.name === "web_fetch") o.step(2);
    const reply = await stream.finalMessage();
    const u = reply.usage;
    out.usd += (u.input_tokens + 5 * u.output_tokens) / 10_000_000 + (u.server_tool_use?.web_search_requests ?? 0) * 0.01;
    for (const b of reply.content) {
      if (b.type === "web_search_tool_result" && Array.isArray(b.content)) out.links.push(...b.content.map((r) => r.url));
      if (b.type === "web_fetch_tool_result" && b.content.type === "web_fetch_result") {
        const s = b.content.content.source;
        if (s.type === "text") out.pages.push({ url: b.content.url, text: (b.content.content.title ?? "") + "\n" + s.data });
      }
      if (reply.stop_reason === "tool_use" && b.type === "tool_use" && b.name === "registrar") out.input = b.input;
    }
    if (reply.stop_reason !== "pause_turn") {
      if (!out.input) throw Error("Resposta incompleta: " + reply.stop_reason);
      return out;
    }
    messages.push({ role: "assistant", content: reply.content });
  }
  throw Error("Busca longa demais");
}
