# MOVVA · Região dos Lagos

**Equipe** · [Manual Git, branches, pull requests e publicação](CONTRIBUTING.md)

PWA em Next.js App Router, Node 22, TypeScript e Drizzle com PostgreSQL. O atleta participa grátis. O produto não processa inscrições nem pagamentos.

## Testar localmente

Use Node 22 e execute `npm ci` seguido de `npm run dev`. Abra http://localhost:3000. Sem DATABASE_URL, o servidor local usa PGlite em memória e começa vazio. Dados fictícios ficam restritos a npm test.

Para o painel, copie .env.example para .env.local, defina ADMIN_PASSWORD e reinicie. Acesse /admin. Não há senha padrão. A extração de divulgação requer ANTHROPIC_API_KEY mesmo em desenvolvimento.

Para testar o fluxo real, configure todas as variáveis e um PostgreSQL vazio, execute `node --env-file=.env.local --import tsx scripts/migrate.ts` e reinicie o servidor. Use a mesma origem configurada em NEXT_PUBLIC_APP_URL. Não use o banco de produção nos testes. Execute `npm test` e `npm run build`.

## Estrutura

- app/page.tsx e app/style.css — Radar, Desafios e Clube
- app/admin/page.tsx — revisão, agenda, parceiros e métricas mensais
- app/api/movva/route.ts — sessão, permissões e operações de negócio
- app/api/weather/route.ts — previsão e janela de duas horas
- lib/ai.ts — Claude Haiku 4.5, Zod, análise de eventos e comentários
- lib/media.ts — assinaturas, verificação de arquivo, miniatura privada e Stories
- lib/db.ts e schema.sql — Drizzle SQL parametrizado e esquema PostgreSQL
- public/ — ilustração SVG animada, marca, ícones, fundo do Story, manifest e service worker
- scripts/ — migração, geração dos recursos gráficos e testes

## Produção no Railway

[Site](https://movvaaplicativo.com.br) · [Projeto privado](https://railway.com/project/84d0c228-1c8d-4208-8bbc-0ee419ed68be)

Após integrar na main, confira o deploy automático no Railway. Para publicar manualmente, confirme o projeto MOVVA com `railway status` e use a raiz limpa do repositório. Para o app, execute `railway up -s movva -e production` e confira o pré-deploy `npm run migrate`, o comando `npm start` e `/api/health`. Para o Radar, confirme que o serviço usa `/radar.json` e execute `railway up -s radar -e production` separadamente. Confira `npm run radar` e a agenda diária às 10h UTC. O Radar depende dos módulos compartilhados e das configurações de IA e e-mail do serviço.

## Publicar em outro projeto Railway

1. Envie o projeto a um repositório privado, incluindo package-lock.json e railway.json. Exclua arquivos .env com segredos.
2. No Railway, crie o projeto, adicione PostgreSQL e conecte o repositório como serviço Node. Gere um domínio HTTPS em Networking. Use a raiz do projeto.
3. Configure o Cloudinary para uploads assinados de logos e banners públicos.
4. Em Variables do serviço Node, configure as variáveis abaixo antes do build definitivo. Use Add Reference para DATABASE_URL do PostgreSQL. Para URLs públicas, use apenas a origem, sem caminho.
5. Reimplante. O build executa `npm run build`. O railway.json define `npm run migrate` antes da publicação e `npm start` na porta fornecida pelo Railway. A migração inicial é idempotente e não remove dados. Para futuras mudanças de colunas, adicione migrações versionadas.
6. Abra /admin. Cadastre um parceiro master ativo com logo e oferta, uma categoria por parceiro. Para trocar o master, desmarque o anterior. Cadastre os treinos e provas confirmados. Confira o JSON importado no formulário antes de salvar.
7. Teste em HTTPS uma campanha aprovada, o cupom e o resgate. No Safari do iPhone use Compartilhar e Adicionar à Tela de Início. No Chrome do Android use Instalar aplicativo ou Adicionar à tela inicial.

### Variáveis

| Variável | Valor |
| --- | --- |
| DATABASE_URL | Referência privada ao PostgreSQL do Railway |
| CLOUDINARY_CLOUD_NAME | Nome da nuvem |
| CLOUDINARY_API_KEY | Chave da API Cloudinary |
| CLOUDINARY_API_SECRET | Segredo da API Cloudinary |
| ANTHROPIC_API_KEY | Chave Anthropic com acesso ao modelo |
| ADMIN_PASSWORD | Senha longa e aleatória, exclusiva do painel |
| NEXT_PUBLIC_APP_URL | Origem HTTPS final da MOVVA |
| EXTRA_ORIGINS | Outras origens aceitas pela API, separadas por vírgula (ex.: o endereço antigo do Railway, para PWAs instalados por ele) |
| WEATHERAPI_KEY | [WeatherAPI Free](https://www.weatherapi.com/signup), somente no serviço movva |
| RESEND_API_KEY | Chave de envio do Resend, somente no serviço movva |
| RESEND_FROM_EMAIL | Endereço sem nome de exibição em domínio verificado no Resend |

## Regras e limites do piloto

- A agenda cobre hoje e os próximos seis dias no horário de Brasília. O clima usa WeatherAPI Free. O processo web ativo atualiza weather_cache no PostgreSQL ao iniciar e a cada quarto de hora, uma tentativa por cidade por intervalo. Desative o modo de suspensão. Sem chave ou após 2h sem dados, o clima fica indisponível. O painel conta tentativas por mês UTC. A sugestão considera sensação térmica próxima de 20 °C, vento e chance de chuva, das 5h às 19h. Depois da última janela usa amanhã. É uma estimativa relativa e não avalia riscos ou alertas meteorológicos.
- Desafios por adesão, sem rastreamento, envio de treino ou classificação de atletas. O código emitido registra a participação de forma atômica. Uma adesão por conta, parceiro e mês. Cliques incluem novas tentativas de adesão, resgates são autodeclarados e não podem ser repetidos.
- A migração mantém dados históricos, incluindo prints enviados anteriormente. A aplicação não solicita novos prints.
- Antes de abrir ao público, defina aviso de privacidade, consentimento quando aplicável, retenção, exclusão e recuperação de acesso. Valide a licença comercial do clima, o orçamento dos serviços e a proteção contra abuso. As cotas iniciais são compartilhadas por instalação para login, novos cadastros e análise de comentários. A aplicação não verifica a titularidade do WhatsApp.
- O service worker roda em produção e guarda só arquivos estáticos e uma página offline. Dados pessoais, agenda, cupons e ações exigem internet. Atualize a versão do cache quando alterar os arquivos públicos.

[Pré-deploy Railway](https://docs.railway.com/deployments/pre-deploy-command) · [Saída estruturada Anthropic](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) · [Camadas Cloudinary](https://cloudinary.com/documentation/layers)

## Opiniões sobre as provas

1. Rode a migração para adicionar radar_events.organizer e event_feedback. Em /admin, cadastre uma Prova e informe a organizadora. Reutilize o nome da lista após conferir a identidade da empresa. O vínculo é por nome, sem distinguir maiúsculas e minúsculas. Empresas homônimas precisam de nomes distintos.
2. Em Opiniões sobre as provas, selecione a prova, preencha o nome e a data da edição comentada e cole o link HTTPS da postagem original. Use uma amostra equilibrada de 3 a 20 comentários públicos por postagem, um por linha, sem identificadores. A MOVVA não baixa comentários do link.
3. Use a classificação manual ou envie o texto anonimizado ao Claude. O modelo sugere temas e separa possíveis acusações para revisão. Revise os rótulos e exclua boatos, acusações e dados pessoais. Confirme a fonte antes de publicar. Não use uma alegação de crime para inferir falha de segurança ou favorecimento. Se houver documentação independente, avalie-a separadamente.
4. O site exibe as contagens, resumo dos temas e links das fontes nas provas da organizadora. Para corrigir, retire o resumo em Postagens publicadas e recadastre a amostra. O banco guarda somente metadados da fonte, tamanho da amostra e contagens. Não salva o texto original nem os autores. A classificação por IA transmite o texto ao provedor.
5. As contagens representam comentários e não pessoas verificadas. Um comentário pode citar vários temas. Linhas repetidas são filtradas dentro de cada lote. Links iguais após remoção de parâmetros comuns de rastreamento não são aceitos. Não há deduplicação de autores ou de comentários entre publicações. A recorrência considera datas distintas. O histórico não é uma auditoria nem uma amostra estatística de todos os participantes.

## Contas de atletas

Aplique `npm run migrate` no ambiente com DATABASE_URL antes da atualização. A tabela athletes mantém o mesmo identificador, nome público e vínculos. As colunas de e-mail e senha aceitam valores nulos para registros antigos. Com o cookie antigo ainda ativo, abra o perfil e conclua o cadastro para vincular e-mail e senha. Sem o cookie antigo não há migração automática pelo número de telefone.

O cadastro pede nome, e-mail, senha de 6 a 128 caracteres, nascimento, gênero (incluindo Prefiro não informar) e uma ou mais modalidades. No perfil, edite nome, apelido, nascimento, gênero, interesses e WhatsApp opcional. O primeiro nome é o apelido público inicial de novas contas. O filtro Minhas modalidades fica na agenda do Radar.

Senhas passam por scrypt com salt aleatório individual. As sessões duram 30 dias e podem coexistir em navegadores diferentes. Sair revoga a sessão atual. Trocar ou recuperar a senha encerra as sessões anteriores. Em Entrar → Esqueci minha senha, o Resend entrega um código de seis dígitos com validade de 15 minutos, até cinco tentativas e reenvio após um minuto. A troca da chave do Resend invalida os códigos pendentes. O painel e os parceiros usam credenciais separadas. A conta não comprova participação em eventos.

## Catálogo de eventos e avaliações da comunidade

Em /admin, cadastre cada edição como **Prova**. Treinos ficam na agenda semanal. Em Eventos, pesquise por prova, local ou organizadora, filtre cidade e preço e abra a página oficial externa. O preço inicial é informado em reais e salvo em centavos. Use zero para gratuito e deixe vazio se desconhecido. O botão de inscrição sempre abre o site externo. Não há checkout.

As datas seguem America/Sao_Paulo. Próximas inclui edições com vagas, esgotadas ou por confirmar. Inscrições abertas considera situação cadastrada e janelas de inscrição. Realizadas ordena da mais recente para a mais antiga. Sem término, a edição passa ao histórico à meia-noite seguinte. Canceladas não aceitam avaliações. As datas não detectam adiamentos ou cancelamentos externos. Confirme essas mudanças no painel.

Uma pessoa identificada pode dar de 1 a 5 estrelas e escrever de 10 a 1.000 caracteres após o fim da edição. A presença é autodeclarada. O perfil não comprova identidade, titularidade do número ou inscrição. Uma avaliação por perfil e edição. A publicação é manual em /admin. Apenas avaliações aprovadas entram nas médias. Ao pedir revisão ou retirar uma publicação, a pessoa pode corrigir e reenviar. Preserve críticas relevantes independentemente da nota ou do patrocinador. O histórico reúne todas as notas individuais aprovadas para a organizadora pelo nome e exibe até dez comentários de outras edições. Comentários externos nunca entram no cálculo.



## Busca diária opcional no Railway

1. Aplique a migração no serviço web. Para usar a [pesquisa web do Claude](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool), habilite a ferramenta na conta e confira os custos de busca e tokens.
2. Crie um segundo serviço Railway usando o mesmo repositório. Em Settings, defina o caminho da configuração como /radar.json em vez de /railway.json. Use DATABASE_URL do mesmo Postgres e ANTHROPIC_API_KEY. Não aplique cron ao serviço web.
3. A rotina está desligada desde 24/12/2026: radar.json não tem cronSchedule e o serviço só registra uma linha e encerra. Novas provas entram por scripts/import-events.ts. Para religar, use startCommand npm run radar e cronSchedule 0 10 * * * (7h de Brasília). Confira a agenda e a política de reinício no [Railway Cron](https://docs.railway.com/cron-jobs). A rotina permite até três buscas de eventos e duas buscas de relatos por dia, em rodízio. As tarefas concluídas ficam em radar_tasks. Uma análise por edição com relatos importados é reutilizada até o conteúdo mudar. Cada chamada consome créditos da Anthropic.
4. Revise os resultados em /admin → Agenda → Sugestões do Claude. Confira as fontes, preencha campos ausentes e aprove as sínteses no painel. O editor de opiniões continua disponível para novas amostras conferidas. O agente não acessa grupos de WhatsApp e não publica anúncios diretamente.

A carga de 15/12/2026 usa scripts/lagos-20261215.json e roda uma vez no projeto MOVVA. Para uma base PostgreSQL local vazia, execute npm run migrate com IMPORT_LAGOS=1. O histórico inclui divulgações sem confirmação, identificadas como tal. Os resumos recebidos são anônimos. O conteúdo original da planilha não é enviado no deploy.

A carga da Zip Sports usa scripts/zip-20261216.json e scripts/zip.ts e também roda uma vez no projeto MOVVA. Se a prova já existir, completa só os campos vazios. A Corrida São Sebastião, sem data, entra em radar_sources para revisão.

A simples instalação do site não ativa o serviço extra. Não execute npm run radar sem intenção de utilizar créditos.
## Transparência e atendimento

Os documentos públicos em /termos e /privacidade identificam a MOVVA como produto da AG2 Tech, CNPJ 46.285.107/0001-24. Ao atualizar os textos, arquive a versão anterior e altere a data ISO em lib/legal.ts. O formulário de novas contas e a migração de perfil antigo registram a versão aceita e o horário no banco. Perfis já cadastrados não recebem aceite retroativo. A leitura da política não substitui autorizações específicas. Não há fluxo de reaceite obrigatório para contas existentes.

O formulário público /contato registra pedidos no PostgreSQL e mostra um protocolo. Use /admin → Atendimento e privacidade para ler o pedido, verificar a identidade quando necessário, responder pelo cliente de e-mail e só então marcar como atendido. A plataforma não envia mensagens automáticas. Marcar como atendido retira o pedido da fila, sem excluir o registro.

O registro de cada nova postagem distingue classificação manual e classificação assistida pelo Claude. A equipe deve revisar as duas. Fontes antigas sem registro de método ficam identificadas como tal. Não use os resumos para afirmar que houve crime ou para atribuir notas.

Antes da publicação, valide com a AG2 Tech o nome empresarial, o canal de atendimento e a rotina de resposta, as bases legais de cada operação, os prazos de retenção, a necessidade de coletar nascimento e gênero, a proteção de menores e dados de saúde, além dos contratos e transferências internacionais dos fornecedores.
## Desafios e patrocínio

1. O comércio solicita parceria em /contato. A equipe verifica o estabelecimento, cadastra nome, categoria exclusiva, oferta inicial e valor mensal em /admin → Parceiros. Deixe o valor vazio para combinar. A área de acesso gera uma chave aleatória por empresa, exibida uma vez para entrega privada. Uma nova chave revoga a anterior. O acesso do parceiro é separado da conta de atleta.
2. Em /parceiros, o responsável entra com a chave. Cada entrada substitui a sessão anterior e dura oito horas. O parceiro edita logo, endereço e apresentação, escolhe o mês e propõe atividade, benefício e banner. Imagens de até 8 MB em JPEG, PNG ou WebP. Em produção o upload é direto e assinado para Cloudinary.
3. A proposta registra o preço da cota vigente no envio. Contratação, confirmação comercial e cobrança são externas. A equipe define o título na aprovação. O parceiro escolhe cupom, sorteio ou ambos e aparece como patrocinador. A equipe aprova, solicita ajustes ou pausa adesões pelo painel. Cada categoria exclusiva tem um parceiro e cada parceiro tem uma vaga por mês. Se precisar trocar de patrocinador, não reutilize a identidade comercial nem a chave anterior. Campanhas aprovadas não são editáveis pelo parceiro. O banner pertence à campanha, enquanto logo, descrição e endereço são comuns e atualizados diretamente.
4. A aba Desafios apresenta apenas campanhas aprovadas no mês. Quando há cupom, participar entrega um código único sem GPS, meta, envio de print ou análise por IA. O Clube guarda os códigos do mês até o último dia no horário de Brasília. Pausar a campanha não invalida benefícios emitidos. Repetir uma adesão preserva o código e o estado de uso.
5. O parceiro vê métricas agregadas da própria campanha. Para novas adesões, vê o apelido registrado na entrada, número e elegibilidade. A lista não contém contatos ou códigos. Os totais são de contas, sem garantia de pessoa única. Registrar uso é uma declaração do atleta e não comprova compra no caixa.

## Sorteios nos desafios

Execute `npm run migrate` antes de atualizar a aplicação. Adesões anteriores sem número conservam o cupom e ficam fora da lista.

O parceiro define os prêmios por colocação e o encerramento das inscrições (Brasília). Após o prazo, em Minhas campanhas, abre Ver inscritos e sorteio e seleciona Sortear. A MOVVA embaralha os números elegíveis sem repetição e grava o resultado uma única vez. A busca na lista não altera as chances. A revelação segue do último lugar ao primeiro. Quando faltam inscritos, são preenchidas as primeiras colocações. O atleta consulta o resultado no Clube.
## Relatório de crescimento

O relatório lê apenas totais pela ação administrativa `growth`. A partir de uma cópia revisada da main, com o CLI vinculado ao projeto MOVVA, use:

```sh
railway run --service movva --environment production --no-local -- node --import tsx scripts/growth.ts
```

Sem argumentos o script apenas imprime o JSON. Para o envio diário autorizado, defina `RADAR_REPORT_TO` com o destinatário interno, confira o destino e acrescente `--email`. Usa `ADMIN_PASSWORD`, `RESEND_API_KEY` e `RESEND_FROM_EMAIL` do serviço. A chave de idempotência de crescimento usa o dia do Rio e é distinta da chave do Radar. Se o resultado do envio for incerto, confira o histórico do Resend antes de repetir.

Compare ontem e dois intervalos consecutivos de sete dias encerrados à meia-noite de Brasília. O retorno considera contas com e-mail e ao menos uma ação registrada em cada intervalo. Favoritos removidos ou sem data e registros excluídos não entram. Os cliques em `metrics` são contagens agregadas, não usuários. Ausência de histórico não significa atividade zero. Os totais em `campaigns` são acumulados por campanha ativa. `radar_sent` confirma aceite do e-mail de eventos, sem garantir conclusão de todas as fontes.

Se o comando falhar, registre o horário e o motivo sem imprimir variáveis ou cookies. O Radar do Railway continua independente. Não execute o cron do Radar para atualizar este relatório.

## Serviço agentes (Railway)

O worker privado é um processo permanente sem domínio, cron externo ou modo de suspensão. No serviço agentes, use Railpack, build `node --version`, start `npm run agents`, uma réplica e restart ALWAYS. O serviço movva aplica schema.sql antes de publicar o worker. O Radar permanece separado. Configure apenas no ambiente do serviço:

- DATABASE_URL, ANTHROPIC_API_KEY, RESEND_FROM_EMAIL, RESEND_API_KEY e RADAR_REPORT_TO por referência ao radar.
- NOTION_TOKEN de conexão interna com acesso de leitura e inserção à Central MOVVA. NOTION_ACTIONS_ID e NOTION_DIARY_ID são IDs das fontes de dados, não das páginas.
- AGENTS_START_DAY em AAAA-MM-DD no fuso do Rio. Comece no primeiro dia sem cobertura da automação anterior.

Após o merge e a migração, publique o recorte do commit aprovado. Não inclua o railway.json da aplicação web. No PowerShell, a partir da main limpa:

```powershell
$sha = git rev-parse HEAD
$dir = ".movva/worker-$sha"
git archive --format=zip -o "$dir.zip" HEAD package.json package-lock.json tsconfig.json lib scripts public/movva.svg
Expand-Archive "$dir.zip" -DestinationPath $dir
railway up $dir --path-as-root -s agentes -e production --detach --message "agentes $sha"
```

Valide os logs de inicialização, acesso ao banco e Notion. Versões futuras do worker exigem uma publicação do recorte atualizado. Para rollback, republique a versão anterior. Para parar, suspenda apenas o serviço agentes. Não mantenha agendamentos locais concorrentes.

O relógio de Brasília é consultado a cada minuto. Pesquisa às 07h45 (até três buscas por tentativa, até duas tentativas, com Haiku). Indicadores às 08h30. Revisão de segunda às 09h30. São horários de início, não garantias de entrega. O serviço recupera rotinas do dia após reinício e retenta tarefas pendentes em growth_jobs inclusive de dias anteriores. Não recompõe dias inteiros sem nenhuma execução. A trava no banco exclui ciclos concorrentes. Resultados e texto de e-mail ficam persistidos antes do envio, com chave diária do Resend. Falhas de sincronização não bloqueiam e-mail. A API do Notion preserva edições já existentes. O serviço produz rascunhos, sem iniciar conversa ou publicar externamente.

Para diagnóstico confira day, kind, attempts, retry_at, sent_at e synced_at em growth_jobs. Pesquisa não envia e-mail próprio. O envio interno é feito no fechamento e na revisão semanal. Não repita um envio de resultado incerto sem conferir o Resend. Se o Notion retornar 404, compartilhe a central e as duas fontes com a conexão. Para aprovar uma oportunidade, confira as fontes e eventuais recusas manualmente.

## MOVVA 1000

De 18/12/2026 a 17/03/2027, com fechamento em 18/03 no fuso do Rio. Datas e metas em lib/movvers.ts. O contador inclui contas com e-mail e não representa usuários ativos. O selo fundador continua sob controle independente. No Diário, totais de contas, equipes de embaixadores ativos e parceiros com campanha ou oferta ativa são retratos da execução. Atividade e usos usam dias completos. A quarta semana considera quem se cadastrou de 28 a 34 dias atrás e teve ação nos dias 22 a 28, contando o cadastro como dia 1. Sem base, o percentual fica vazio. Parceiros pagantes conta somente indicações Connect com mensalidade lançada no mês corrente. Uso de benefício não comprova venda.

Antes de publicar agentes, conferir as colunas numéricas do Diário conforme score em scripts/movva-1000.ts. A pesquisa prioriza Araruama no primeiro mês. A fila anterior e o envio único por rotina são preservados. O fechamento encerra a campanha pública, mantendo as rotinas normais. Sem contatos ou posts automáticos.

Em Parceiros, abrir pedido sem patrocinador para aprovar uma oferta de comunidade com aceite, validade e QR do Clube. Encerrar antes de converter para patrocinador. O piloto de 30 dias pode ser prorrogado por acordo por mais 30 a cada revisão, no máximo 90 dias a partir do início. Janela de revisão de cinco dias antes a sete depois do vencimento. Não altera sorteios, comissões nem planos já pagos.

## Radar ampliado e previsão diária de IA

No admin, abra Radar para conferir as tarefas de hoje. Uma falha isolada deixa a cobertura parcial. Uma busca web com erro transitório, JSON inválido ou resposta interrompida ganha uma segunda tentativa antes de salvar sugestões. Credenciais recusadas, falhas de infraestrutura, falha de todas as buscas ou do relatório interrompem o cron. O histórico técnico fica em `radar_log`. O botão de reprocessamento executa apenas a tarefa pendente do dia, com bloqueio de concorrência por tarefa, até oito solicitações por hora e sem reenviar o relatório. Configure o mesmo `RADAR_DAILY_USD` no app e no radar para aplicar o mesmo limite às duas rotinas. O custo é contabilizado a cada resposta recebida.

O cron roda às 07h de Brasília. A rotina econômica pesquisa novidades diariamente, verifica até duas provas de hoje a D+6 (prioridade para hoje e amanhã), uma das nove plataformas, uma frente temática e uma zona de treinos ou relatos. A cada cinco dias percorre preços, inscrições locais, redes, circuitos e organizadoras, as três zonas de treinos e duas frentes de reputação. As nove plataformas entram em nove dias. Seis buscas planejadas no máximo, além de retentativas e reprocessamentos. Essa redução de frequência pode atrasar a identificação de mudanças.

A aprovação automática do cron completo reavalia a fila antes do e-mail. Só novos eventos e corres são elegíveis. A página de inscrição deve usar HTTPS em domínio permitido em scripts/radar-approve.ts, sem redirecionamento ou parâmetros, e identificar uma única edição por JSON-LD Event ou SportsEvent. O Radar compara título, data, hora local, município, UF e local, e confere duplicidade novamente dentro da transação. Até 20 páginas por rodada, sem chamadas adicionais à IA. O preço e a situação de inscrição ficam a confirmar. O painel mantém pendentes alterações, cancelamentos, WhatsApp, grupos, opiniões, divergências e fontes sem confirmação. Não há entrada em grupos nem contato com participantes. Cada decisão fica em radar_drafts.payload.decision e sai no relatório diário. Reprocessar uma pesquisa isolada não publica nem envia e-mail. Para desfazer uma publicação, revisar a prova no painel. Reverter o código não remove dados publicados.

Custo da Anthropic no Radar, separado do agente de crescimento e das ações interativas. Haiku 4.5 padrão em USD, por milhão de tokens, 1 entrada, 5 saída, 1,25 gravação de cache de cinco minutos e 0,10 leitura. Cada busca custa 0,01 adicional. Consulte https://platform.claude.com/docs/en/about-claude/pricing e atualize scripts/radar-cost.ts se mudar. Os tokens incluem os resultados da web.

RADAR_DAILY_USD é opcional no app e no serviço radar, padrão 0.18. Ao atingir a referência acumulada no dia, o processo suspende novas chamadas. Não é teto de fatura. A última resposta pode ultrapassar o limite. Chamadas sem uso retornado não entram na estimativa. radar_usage registra os totais por resposta, sem textos nem contatos. O relatório mostra consumo diário, média dos dias medidos na última semana e projeção de 30 dias. O histórico também fica no admin. Aplique schema.sql pelo deploy do movva antes de publicar o serviço radar.

### Escritório MOVVA

Em /admin#escritorio, a estratégia vale para toda a operação do escritório. O serviço agentes consulta o banco a cada minuto e grava uma rodada por hora e revisão de estratégia. O painel relê as últimas oito rodadas a cada minuto. Congelar o mapa é local. Pausar decisões suspende novas rodadas e a inclusão de novas recomendações nos Resultados. Não cancela relatórios já montados, Pesquisa, Radar ou notificações existentes.

A direção usa regras em lib/office.ts. A meta inicial conta atletas com e-mail. Ao atingir mil, prioriza participação. Antes disso, testa cadastro direto se houver sete dias de cobertura, ao menos 30 aberturas e menos de uma conclusão por quatro aberturas. Esses eventos são agregados e não medem pessoas únicas. Com perfis publicados e indicações ou ritmo estável, prepara convites. Nos demais casos, prepara divulgação da agenda. Parcerias e participação podem ser priorizadas manualmente.

Os personagens ilustram funções. A rodada não chama modelos, não compra mídia, não publica e não aborda contatos. Usa agregados do growth e produz uma prioridade e um rascunho para o relatório interno de Resultados. A pesquisa já agendada continua usando Claude. Verifique a hora da última rodada no painel e os logs de agentes em caso de atraso.

### Discovery e produção interna

O serviço agentes consulta oito feeds públicos no primeiro ciclo do dia de Brasília e a cada nova revisão ativa. As decisões horárias continuam. Em caso de falha total das fontes ou da produção, repete até três vezes com intervalo de uma hora. O admin exibe as últimas sete produções. O worker remove registros com mais de 14 dias ao produzir.

scripts/market.ts classifica títulos recentes por palavras-chave. Cada fonte vale quatro pontos mais até três pontos de novidade por tema. Se a base não cresceu e há alternativa nova com duas fontes, pode variar o tema. Não mede alcance nem atribui crescimento à campanha. scripts/producer.ts renderiza modelos locais com Anton, Sharp e FFmpeg. Nenhum texto externo vira comando ou conteúdo publicado. Os materiais ficam restritos ao admin. O mapa reproduz mensagens da rodada.

Somente o convite no Radar para visitantes sem login pode variar. Requer foco em cadastro, cobertura de sete dias, pelo menos 50 visitas e menos de uma abertura por cinco visitas, com duas fontes no tema escolhido. O texto vem de opções locais por até 24 horas e não se repete em dias consecutivos com teste. Pausar desativa o convite experimental na próxima carga. Não há postagem em redes sociais nem alteração autônoma de código.

### Mapa comercial de Araruama

Em /admin#escritorio, abra Mapa de Araruama. A sede é virtual. Clique em Mover sede ou Mapear negócio, marque o ponto e confirme. Para recuperar um negócio retirado da fila, filtre por Arquivado e mude a etapa.

O limite em lib/araruama.json vem da malha IBGE do município 3300209 (qualidade máxima, geometria aproximada). A camada de fundo usa os mapas do OpenStreetMap. Os pontos vêm de OpenFreeMap / OpenMapTiles / © colaboradores do OpenStreetMap sob ODbL (https://www.openstreetmap.org/copyright). São locais a verificar. Cinco setores por ciclo de seis horas, começando pelo centro, com renovação após 14 dias. O escritório pausado não inicia novas coletas. Para preservar os dados, falhas mantêm o último setor válido.

O serviço agentes prioriza até três nomes nas pesquisas já programadas de Araruama. Apenas correspondências únicas de nome normalizado são vinculadas às fontes das últimas 90 pesquisas. Sem garantia de confirmação. Sem contato automático ou chamadas adicionais ao Claude. A etapa comercial e os pontos manuais ficam no PostgreSQL do admin. Não cadastre endereços pessoais.

### Araruama 3D e visitas digitais

O admin abre em Escritório → Araruama 3D. Escolha uma oportunidade pela lista ou pelos nomes flutuantes. Acompanhar visita segue dois personagens, Circuito automático alterna as fichas analisadas. A câmera usa o setor vetorial da loja. Ruas e água vêm do OpenFreeMap, edifícios e avatares são ilustrativos. O trajeto simulado pode ter trechos diretos. Não serve para navegação física.

O worker verifica até três negócios por hora. Prioriza Validar e volta a avaliar após sete dias. Ignora nomes de patrocinadores e negócios arquivados, em proposta ou em conversa. Respeita a pausa global. A pausa de cena é apenas visual. Busca dados comerciais públicos de pontos OSM elegíveis via Overpass e lê a página oficial da unidade Rei do Mate de Araruama. A pesquisa já programada pode associar o Instagram de uma empresa quando a URL está nos resultados. Não há chamadas adicionais ao Claude.

Telefone comercial com DDD 22, perfil e origem ficam em territory_visits no painel interno. Se faltarem dados, a ficha oferece busca manual. Confira a unidade e se o canal é comercial antes de abordar. A proposta usa nome e segmento, sem preço ou promessa de comissão. O app não segue contas, não envia mensagem e não faz ligações automaticamente.

## MOVVA OS

Consulte [ativação, limites e recuperação](scripts/qa/MOVVA-OS.md). A operação é opcional. Use `npm run qa` para validar offline.
