# MOVVA Motion Library

O agente de Discovery chama `produce` para o vídeo diário do escritório. A campanha orgânica continua gerando o Story estático e um roteiro de apoio de 15 s. O piloto da Pontinha é um terceiro material, renderizado localmente. Nenhum desses fluxos publica em redes sociais.

## Direção para os agentes

1. Defina uma pergunta, uma sensação, a paleta, o que deve permanecer intacto e o critério de revisão. Use uma única ação no encerramento.
2. Teste uma cena de três segundos. Confira o rosto, a marca, o eixo do passeio e a posição da lagoa. Preserve as proporções. Identifique a personagem virtual e só use material autorizado. Remova dados pessoais das telas.
3. Em `scripts/motion.ts`, componha de uma a seis cenas com duas linhas e uma etiqueta curta. Use o campo photo para fotos da Marina. Sem foto, o gerador usa pistas vetoriais. Os quadros de corte também controlam a trilha instrumental de 120 BPM em `motion-score.ts`.
4. Confira o retorno de `audit` antes de entregar. Em falha de decodificação ou bloqueio, retenha o vídeo e revise a causa. No fluxo diário, o relatório guarda as ocorrências e respeita as tentativas já limitadas pelo Discovery. Uma falha de mídia impede que o relatório seja marcado pronto.
5. Veja o corte inteiro com som e confira cada transição. Valide manualmente a leitura em celular, contexto, continuidade, direitos e conteúdo. Um resultado checked indica somente que o conjunto de testes técnicos passou.

## Piloto local

Use uma pasta de saída nova, fora do Git. As imagens de entrada são 01-frente.png, 02-lateral-v2.png e 03-costas.png.

```sh
npm run motion:pontinha -- "pasta-das-fotos" ".movva/pontinha-v1"
npx --no-install tsx --test scripts/motion.test.ts scripts/market.test.ts
```

O piloto gera MP4, capa e qa.json. Compare o SHA-256 do MP4 com o relatório para identificar o corte. Não requer banco ou chaves.

## Alcance da checagem

O FFmpeg decodifica o arquivo final. O verificador compara os tempos dos quadros e a duração do áudio, usa luminância em 54 × 96, mede pico e RMS em áudio mono e procura energia de alta frequência perto dos cortes da trilha própria. Não mede LUFS, sincronia labial ou segurança fotossensível. Movimento pequeno, texto cortado e falhas de anatomia podem escapar. Recalibre os limites e as amostras negativas ao mudar a linguagem visual ou a trilha.
