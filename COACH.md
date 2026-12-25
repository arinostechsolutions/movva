# Coach no iPhone

Toda conta cadastrada usa o coach, com 100 perguntas por mês civil de São Paulo
e teto de R$ 2 por atleta. O bônus de indicação soma 100. A permissão para enviar
dados à Anthropic fica no aceite do cadastro e no aviso ao lado do botão de envio.

O app usa a sessão do atleta em `POST /api/movva`. Aplique a seção
`coach_months` de `schema.sql` no ambiente de destino antes de ativar.
Somente o servidor recebe `ANTHROPIC_API_KEY` e `COACH_BRL_PER_USD`
(decimal, padrão 5.50). Não há processamento em segundo plano no PC.

Em Admin → Métricas → Coach, informe o e-mail para bloquear uma conta ou mudar
a franquia do mês, de 1 a 500 créditos. Reativar ou mudar preserva o uso.

O app consulta `coachBalance`. Com aceite, `coachAsk` recebe UUID, pergunta
de até 240 caracteres, objetivo, nível e assunto anterior opcional. Só os
quatro últimos campos seguem para a Anthropic. O texto livre pode conter
dados pessoais. O servidor guarda recibos sem transcrições. Haiku classifica
o pedido e o aparelho compõe a resposta com o plano e histórico locais.

Cada resposta válida usa um crédito. O servidor limita a 30 tentativas por
hora por atleta. Não repetir automaticamente. O UUID é único por atleta
e mês. Uma reserva pendente bloqueia outras por 45 segundos e continua
contando no saldo até conferência se o processo cair. Falhas do provedor
devolvem o crédito. Consumo sem confirmação exige conferência manual.
Até 600 recibos por atleta por mês, inclusive falhas.

Estimativa em USD = (entrada + 5 × saída) / 10.000.000, usando tokens
informados pelo provedor e [preços padrão](https://platform.claude.com/docs/en/about-claude/pricing).
Cada recibo confirmado usa o câmbio configurado no momento da consulta.
O painel aberto atualiza a cada minuto. A partir de R$ 2 a próxima
consulta é bloqueada. Acima de R$ 2 aparece o alerta. A última chamada
pode ultrapassar o limite. Não inclui impostos nem outras operações de IA.

## Validação

- `node_modules/.bin/tsx --test scripts/coach.test.ts` usa PGlite em memória e provedor simulado.
- `node_modules/.bin/tsc --noEmit --incremental false` verifica tipos.
- `node_modules/.bin/tsx scripts/coach-smoke.ts` exige chave e
  `COACH_SMOKE=synthetic`. Executa quatro chamadas pagas fora das carteiras.
