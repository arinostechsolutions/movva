# Manual Git da MOVVA

Usamos um fluxo leve com uma única linha de produção. A `main` deve estar pronta para publicação. Cada entrega sai de `origin/main`, passa por uma branch curta e um pull request (PR), e volta à `main` depois da validação. Não há uma branch `develop` permanente.

## 1. Preparar a máquina

Instale Git, GitHub CLI e Node.js 22. Autentique-se com `gh auth login`. Para o primeiro acesso, rode os comandos abaixo. Quem já tem o projeto deve começar pela etapa 2.

```sh
git clone https://github.com/arinostechsolutions/movva.git
cd movva
npm ci
npm run dev
```

O [README](README.md) explica o ambiente local e o banco de testes. O repositório é público. Nunca suba arquivos de ambiente locais, chaves, dados de usuários, cópias do banco ou capturas com dados pessoais. Documente apenas nomes e exemplos seguros em `.env.example`.

## 2. Escolher a branch

Use um assunto por PR. Escreva a descrição em minúsculas, sem acentos e com hífens. O Codex acrescenta `codex/` antes do tipo. A equipe pode usar os nomes da tabela diretamente.

| Objetivo | Branch de exemplo | Título do PR e exemplo de commit |
| --- | --- | --- |
| Funcionalidade | feat/perfil-publico | feat(embaixadores): exibe perfil público |
| Correção | bugfix/relatorio-diario | fix(radar): restaura envio do relatório |
| Incidente em produção | hotfix/login-indisponivel | fix(auth): recupera acesso à conta |
| Reorganização sem mudar comportamento | refactor/calculo-cupom | refactor(clube): extrai cálculo de desconto |
| Desempenho | perf/agenda | perf(eventos): reduz consultas da agenda |
| Testes | test/resgate | test(clube): cobre resgate duplicado |
| Documentação | docs/manual-git | docs: atualiza manual Git |
| Automação | ci/build | ci: valida build em Linux |
| Manutenção | chore/dependencias | chore: atualiza dependências |
| Formatação | style/formatar-css | style: padroniza indentação |

Use `tipo(escopo): descrição`. O escopo é opcional. Para mudança incompatível, use `!` antes dos dois-pontos e explique a migração no PR. As branches `bugfix` e `hotfix` usam o prefixo `fix` no título. A CI confere branch e título. Os commits individuais seguem a convenção por revisão.

```sh
git status --short --branch
git fetch origin
git switch main
git pull --ff-only origin main
git switch -c bugfix/relatorio-diario
```

Se houver alterações de outra tarefa, preserve-as antes de trocar de branch. Se o avanço rápido falhar, examine `git log --oneline --left-right main...origin/main` e reconcilie os commits. Nunca force a atualização da main.

## 3. Validar e enviar ao GitHub

Rode os testes sem credenciais de produção. Confira o fluxo afetado no navegador ou em teste isolado. Para o Radar, simule o envio de e-mail nos testes. Uma execução real pode consumir créditos e enviar mensagens.

```sh
npm test
npm run build
npx --no-install tsc --noEmit
git status --short
git add scripts/radar-report.ts scripts/radar-report.test.ts
git diff --cached --check
git diff --cached
git commit -m "fix(radar): restaura envio do relatório"
git push -u origin HEAD
gh pr create --draft --base main --title "fix(radar): restaura envio do relatório"
```

Troque os arquivos e o título pelos da tarefa. Preencha o modelo do PR. Envie cada atualização concluída com `git push` na mesma branch. Se a main avançar, integre `origin/main` na branch de trabalho, resolva conflitos e valide novamente. Evite reescrever o histórico publicado.

## 4. Revisar e integrar

1. Confira a aba Files changed e o resultado de `gh pr checks --watch`. Se falhar, consulte `gh run view ID --log-failed`, corrija e envie outro commit.
2. Use `gh pr ready` e peça revisão de outra pessoa da equipe quando disponível. Cumpra as aprovações exigidas no repositório. Para incidentes, priorize a revisão e limite o escopo.
3. Após os testes, use `gh pr merge --squash --delete-branch` para uma entrega de assunto único. Para uma sincronização com commits independentes que precisam ser preservados, use `--merge` no lugar de `--squash`.
4. Volte à main com `git switch main`, rode `git pull --ff-only origin main` e compare `git rev-parse HEAD` com `git rev-parse origin/main`. Confira a execução da main em Actions.

## 5. Publicar e verificar

| Alteração | Verificação no Railway |
| --- | --- |
| App, API ou banco | Conferir deploy de movva, pré-deploy de migrações, [/api/health](https://movvaaplicativo.com.br/api/health) e fluxo alterado |
| Radar | Conferir serviço radar, configuração radar.json, comando npm run radar e agenda 0 10 * * * |
| Código compartilhado | Conferir os dois serviços individualmente |
| Somente documentação | Nenhuma publicação manual necessária |

Confira primeiro a implantação automática e o commit no Railway. Se faltar publicação, use as instruções do README a partir da main limpa e validada. Não dispare o cron apenas para validar o deploy. Acompanhe os logs na execução agendada. Registre no PR o serviço, o commit, os testes e qualquer pendência.

## 6. Reverter uma entrega

Parta da main atualizada e crie `hotfix/reverter-entrega`. Identifique o commit com `git log --first-parent --oneline`. Para squash, rode `git revert SHA`. Para um commit de merge, confirme que o primeiro pai é a main anterior e use `git revert -m 1 SHA`. Substitua SHA pelo identificador real. Valide e envie pelo mesmo fluxo com título `fix: reverte entrega com regressão`.

Reverter código não desfaz migrações, mensagens ou alterações de dados. Verifique compatibilidade do banco antes da reversão e planeje uma migração corretiva quando necessário. Se um segredo for exposto, revogue e substitua a credencial imediatamente.
