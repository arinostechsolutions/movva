import { render } from "./motion";
import type { Topic } from "./market";
const hooks = {
  comunidade: ["CORRER", "COM QUEM?", "ENCONTRE", "SUA TURMA"],
  tecnologia: ["PROVAS", "ESPALHADAS?", "SUA AGENDA", "EM UM LUGAR"],
  desafio: ["QUAL É SUA", "PRÓXIMA META?", "ENTRE EM UM", "DESAFIO"],
  provas: ["QUAL É SUA", "PRÓXIMA PROVA?", "COMPARE", "E ESCOLHA"],
};

export async function produce(topic: Topic, partner: boolean) {
  const [a, b, c, d] = partner
    ? ["SUA MARCA", "EM MOVIMENTO", "PATROCINE", "UM DESAFIO"]
    : hooks[topic];
  const { qa, image, video } = await render([
    { label: "MOVVA", lines: [a, b] },
    { label: "REGIÃO DOS LAGOS", lines: [c, d], light: true },
    {
      label: "UM PASSO PUXA O OUTRO.",
      lines: partner ? ["SEJA", "PARCEIRO"] : ["CRIE SUA", "CONTA GRÁTIS"],
    },
  ]);
  if (qa.status !== "checked") return { qa, image: null, video: null };
  return {
    qa,
    image: image.toString("base64"),
    video: video.toString("base64"),
  };
}
