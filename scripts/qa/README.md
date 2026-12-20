# MOVVA · Agentes de teste locais

Use Node 22.23.5 (versão validada) com as dependências locais do projeto, inclusive PGlite e tsx. Nenhum agente precisa de conta, token, arquivo de ambiente ou servidor. São verificadores determinísticos sob demanda, separados do serviço de agentes de produção.

```sh
npm run qa
npm run qa -- ui
npm run qa -- ux
npm run qa -- carga
npm run qa -- backend
npm run qa -- banco
npm run qa -- ui backend --pr=123
node --test scripts/qa/self.test.mjs
```

O número de PR é opcional e informado pelo operador. O executor lê o HEAD local e registra dirty quando há alterações. Nesse caso, o SHA identifica a base, não o conteúdo completo em teste. Não consulta o GitHub.

- **UI** renderiza HTML React de calendário, cancelamento e links. Não simula navegador.
- **UX** reutiliza first-step.test.ts e agenda.test.ts para observar escolha, conclusão, privacidade, cancelamento e exportação. Não mede percepção humana.
- **Carga** faz uma chamada de aquecimento e 120 chamadas diretas ao GET do catálogo, com seis tarefas concorrentes. Verifica itens, respostas 200 e 304. O p95 em milissegundos no TAP inclui leitura de resposta. Não estima capacidade do Railway.
- **Backend** verifica validação, filtragem de campos internos e ETag de eventos. Inclui MOVVA OS, escritório e rotinas de agentes com provedores simulados.
- **Banco** exercita restrições e transações e reutiliza teams.test.ts para reaplicação de schema, permissões e presença.

Cada suíte roda em processo próprio, com diretório temporário, cópia de schema.sql e ambiente reduzido. O executor desliga a segunda camada de processos do node:test para contar testes reais e limitar cada processo a 90 segundos. O guard bloqueia conexões por sockets Node, escuta, criação de sockets UDP e fetch. É uma proteção contra uso acidental, não uma sandbox para código não confiável. Só inclua suítes revisadas sem carregamento de .env, executáveis externos ou destinos configuráveis. Banco e carga usam exclusivamente PGlite em memória. Não rode as suítes de integração avulsas.

A pasta ignorada .movva/qa/<execução>/ contém results.json e os TAP relativos de cada suíte. Somente as camadas solicitadas recebem resultado. passed exige execução completa e pelo menos um teste por suíte. failed indica erro, incomplete indica contagem ausente, vazia ou parcial e blocked indica impedimento na preparação ou coleta. Qualquer resultado diferente de passed retorna código não zero. O campo notRun explicita o limite de cobertura. Se a execução for interrompida, confira se todas as camadas solicitadas estão presentes antes de usar o relatório.
