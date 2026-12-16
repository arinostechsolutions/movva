import { z } from "zod";
const hit = z.object({
  type: z.literal("web_search_result"),
  title: z.string().trim().min(1),
  url: z.url({ protocol: /^https$/ }).max(1000),
});
export function sources(blocks: { type: string; content?: unknown }[]) {
  const result = new Map<string, string>();
  for (const block of blocks) {
    if (
      block.type !== "web_search_tool_result" ||
      !Array.isArray(block.content)
    )
      continue;
    for (const item of block.content) {
      const p = hit.safeParse(item);
      if (!p.success) continue;
      const url = new URL(p.data.url);
      if (url.username || url.password || url.pathname === "/") continue;
      url.hash = "";
      for (const key of [...url.searchParams.keys()])
        if (/^(utm_|igsh|fbclid|gclid)/i.test(key))
          url.searchParams.delete(key);
      result.set(url.href, p.data.title.slice(0, 200));
    }
  }
  return result;
}
