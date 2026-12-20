import { join } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { render, type Scene } from "./motion";

async function main() {
  const [source, output] = process.argv.slice(2);
  if (!source || !output)
    throw Error("Informe a pasta das fotos e a pasta de saída");
  await mkdir(output, { recursive: true });
  const scenes: Scene[] = [
    {
      photo: join(source, "01-frente.png"),
      label: "PONTINHA   •   ARARUAMA",
      lines: ["QUAL É A SUA", "PRÓXIMA PROVA?"],
    },
    {
      photo: join(source, "02-lateral-v2.png"),
      label: "REGIÃO DOS LAGOS",
      lines: ["ESCOLHA", "A CIDADE."],
    },
    {
      photo: join(source, "03-costas.png"),
      label: "AGENDA MOVVA",
      lines: ["COMPARE", "OS PREÇOS."],
    },
    {
      label: "UM PASSO PUXA O OUTRO.",
      lines: ["CRIE SUA", "CONTA GRÁTIS."],
      light: true,
    },
  ];
  const { video, image, qa } = await render(scenes, 1080);
  const file = join(output, "Marina-Pontinha.mp4");
  await writeFile(join(output, "qa.json"), JSON.stringify(qa, null, 2));
  console.log(qa);
  if (qa.status !== "checked") throw Error("Vídeo bloqueado");
  await writeFile(file, video);
  await writeFile(join(output, "Capa.png"), image);
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
