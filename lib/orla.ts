import type { Topic } from "../scripts/market";

const locations = [
  {
    place: "Orla do Centro",
    frame: "Revelar o calçadão junto à Lagoa de Araruama e a ciclovia separada. Manter a corrida na faixa de pedestres do passeio.",
    source: "https://araruama.rj.gov.br/public/noticia/o-que-fazer-em-araruama-no-feriadao-confira-sete-pontos-turisticos-para-conhecer-na-cidade",
  },
  {
    place: "Pontinha do Outeiro · Areal",
    frame: "Abrir sobre o passeio à margem da lagoa, com ciclistas ao fundo. Conferir a margem em foto local antes de compor.",
    source: "https://www.araruama.rj.gov.br/noticia/araruama-alem-da-praia-conheca-experiencias-turisticas-para-aproveitar-durante-todo-o-ano",
  },
];

const beats = {
  comunidade: ["Vai correr com quem hoje?", "Outra pessoa entra pelo lado e acompanha a passada.", "abrir uma comunidade"],
  tecnologia: ["Cadê aquela corrida que você viu?", "Ao terminar o treino, a pessoa para e pega o celular.", "consultar provas favoritas"],
  provas: ["Qual vai ser sua próxima largada?", "O olhar acompanha a curva da margem até o horizonte.", "comparar duas provas da região"],
  desafio: ["E se o desafio começasse aqui?", "A caminhada vira trote em três passos, sem salto de posição.", "participar de um desafio"],
  partners: ["Quem corre por aqui já conhece sua marca?", "Um grupo passa pelo quadro e revela o passeio.", "mostrar o convite para patrocinar um desafio"],
};

export function orlaBrief(topic: Topic, partner: boolean, action: string, day: string) {
  const index = Math.floor(Date.parse(day) / 86400000) || 0;
  const location = locations[index % locations.length] ?? locations[0];
  const [hook, beat, screen] = beats[partner ? "partners" : topic];
  const camera = index % 4 < 2
    ? "Luz baixa da manhã. Acompanhar o tênis de lado e subir até a cintura no segundo apoio."
    : "Fim de tarde. Seguir uma passada por trás e afastar a câmera suavemente na diagonal.";
  const shots = [
    "0–2 s · " + camera + " Som direto do passo. Texto na edição — " + hook,
    "2–7 s · Continuar a tomada sem corte. " + location.frame + " " + beat,
    "7–10 s · Cortar no movimento para uma captura real da MOVVA e " + screen + ". Ocultar dados pessoais.",
    "10–12 s · Aplicar a marca original em preto e verde fluorescente sobre prata. " + action,
  ];
  const prompt = [
    "Vídeo vertical 9:16, 7 segundos, câmera contínua, realismo documental. Araruama, RJ, " + location.place + ".",
    "Usar foto autorizada do trecho como referência de geometria. Corredor adulto fictício com roupa neutra sem marcas.",
    camera, location.frame, beat,
    "Teste 3 s antes do corte completo. Fixe a margem e o eixo do calçadão em todos os ângulos. Não espelhe a camisa. Na montagem, sincronize cortes e acentos na mesma linha do tempo e confira o resultado com som.",
    "Manter rosto, roupa, direção, luz e nível do horizonte. Apoio sem deslizar, braços alternados, reflexos coerentes. Sem ondas de mar aberto, monumentos inventados, textos ou interface.",
  ].join(" ");
  return { ...location, shots, prompt };
}
