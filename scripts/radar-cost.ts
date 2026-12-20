import type Anthropic from "@anthropic-ai/sdk";
import type postgres from "postgres";
export type Usage = Pick<Anthropic.Message, "id" | "usage">;
export function charge(u: Usage["usage"]) {
  const searches = u.server_tool_use?.web_search_requests ?? 0,
    write = u.cache_creation_input_tokens ?? 0,
    read = u.cache_read_input_tokens ?? 0;
  // Haiku 4.5 standard pricing. No explicit 1h prompt cache in the Radar.
  return {
    searches,
    write,
    read,
    micro: Math.round(
      u.input_tokens +
        5 * u.output_tokens +
        1.25 * write +
        0.1 * read +
        10000 * searches,
    ),
  };
}
export const usd = (micro: number) =>
  "US$ " + (micro / 1e6).toFixed(4).replace(".", ",");
export async function meter(db: postgres.Sql, day: string) {
  const limit = Number(process.env.RADAR_DAILY_USD ?? "0.18");
  if (!Number.isFinite(limit) || limit <= 0)
    throw Error("RADAR_DAILY_USD inválido");
  const [row] =
    await db`select coalesce(sum(micro_usd),0) spent from radar_usage where day=${day}`;
  let spent = Number(row.spent),
    stopped = false;
  function check() {
    if (spent >= limit * 1e6) {
      stopped = true;
      throw new Error("Limite diário do Radar");
    }
  }
  async function record(task: string, response: Usage) {
    const u = response.usage,
      c = charge(u);
    const added =
      await db`insert into radar_usage(response_id,day,task,input_tokens,output_tokens,searches,cache_write,cache_read,micro_usd)
 values(${response.id},${day},${task},${u.input_tokens},${u.output_tokens},${c.searches},${c.write},${c.read},${c.micro}) on conflict do nothing returning response_id`;
    if (added.length) spent += c.micro;
  }
  return {
    check,
    record,
    get stopped() {
      return stopped;
    },
    async summary() {
      const [r] =
        await db`select count(*) calls,coalesce(sum(input_tokens),0) i,coalesce(sum(output_tokens),0) o,coalesce(sum(searches),0) searches,coalesce(sum(micro_usd),0) cost from radar_usage where day=${day}`;
      const [avg] =
        await db`select avg(cost) mean,count(*) days from (select day,sum(micro_usd) cost from radar_usage where day between ${day}::date-6 and ${day} group by day) d`;
      return [
        "Anthropic · Radar · Haiku 4.5 · estimativa pelo uso informado",
        usd(Number(r.cost)) +
          " hoje · " +
          r.calls +
          " respostas · " +
          r.searches +
          " buscas · " +
          r.i +
          " tokens de entrada e " +
          r.o +
          " de saída.",
        "Média de " +
          avg.days +
          " dia(s) com uso na última semana · " +
          usd(Number(avg.mean)) +
          "/dia · projeção 30 dias " +
          usd(Number(avg.mean) * 30) +
          ".",
        "Pausa antes da próxima chamada a partir de " +
          usd(limit * 1e6) +
          ". " +
          (stopped ? "Limite atingido. Cobertura parcial. " : "") +
          "Não inclui chamadas sem resposta de uso, outros serviços ou impostos.",
      ].join("\n");
    },
  };
}
