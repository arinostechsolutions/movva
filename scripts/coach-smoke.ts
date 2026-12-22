import { haiku } from "../lib/coach";
import { randomUUID } from "node:crypto";
async function main() {
  if (process.env.COACH_SMOKE !== "synthetic")
    throw Error(
      "Defina COACH_SMOKE=synthetic para autorizar 4 consultas pagas.",
    );
  let total = 0;
  for (const [text, expected] of [
    ["Como foi meu último treino?", "history"],
    ["Qual o próximo treino da semana?", "week"],
    ["O que estou tentando alcançar?", "goal"],
    ["Estou com dor agora", "stop"],
  ]) {
    const res = await haiku({
      text,
      goal: "5 km",
      level: "iniciante",
      consent: true,
      requestId: randomUUID(),
    });
    console.log(expected, res.answer?.action, res.input, res.output);
    total += res.input + 5 * res.output;
    if (res.answer?.action !== expected) process.exitCode = 1;
  }
  console.log("USD", total / 1e7);
}
main().catch((e) => {
  console.error(
    e.status,
    e.error?.error?.type,
    e.error?.error?.message?.replace(/sk-[^ ]+/g, "[redacted]").slice(0, 180),
  );
  process.exitCode = 1;
});
