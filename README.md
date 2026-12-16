# MOVVA · Região dos Lagos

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

[Site](https://movva-production.up.railway.app) · [Projeto privado](https://railway.com/project/84d0c228-1c8d-4208-8bbc-0ee419ed68be)

A publicação inicial usou a CLI a partir da pasta local. Para atualizar, confirme o projeto MOVVA com `railway status` e execute `railway up -s movva -e production`. O serviço tem `npm run migrate` no pré-deploy, `npm start` no início e `/api/health` para verificar o banco. Confira essas três configurações antes de atualizar. O serviço radar tem agenda diária às 10h UTC e usa uma referência à chave da Anthropic de movva. Se a chave estiver ausente, o job encerra sem fazer uma busca. A publicação de movva não atualiza radar. Para atualizar o código de radar pela CLI, use uma pasta separada com package.json, package-lock.json, lib/shared.ts, lib/sources.ts, lib/agent.ts, lib/discovery.ts, lib/feedback.ts, lib/races.ts e scripts/radar.ts nos mesmos caminhos. Copie radar.json para railway.json nessa pasta, use `railway up -s radar -e production --path-as-root` com o caminho dela e confira a agenda e o comando `npm run radar`.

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
3. A configuração executa npm run radar às 10h UTC (7h de Brasília) e encerra o processo. Confira a agenda e a política de reinício no [Railway Cron](https://docs.railway.com/cron-jobs). A rotina permite até três buscas de eventos e duas buscas de relatos por dia, em rodízio. As tarefas concluídas ficam em radar_tasks. Uma análise por edição com relatos importados é reutilizada até o conteúdo mudar. Cada chamada consome créditos da Anthropic.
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

Em produção, o parceiro inclui um prêmio na solicitação, com certificado, regulamento público, encerramento no mês (horário de Brasília) e data de extração posterior. Consulte a [SPA](https://www.gov.br/fazenda/pt-br/composicao/orgaos/secretaria-de-premios-e-apostas/promocao-comercial/scpc). Antes de aprovar em /admin, confira manualmente autorização e compatibilidade integral do regulamento. A plataforma suporta uma série de 00000 a 99999, um número aleatório por conta e até 100.000 ganhadores com o mesmo prêmio individual. A quantidade é escolhida antes da aprovação e fica bloqueada depois. Só entram adesões anteriores ao horário de corte. A regra usa os cinco dígitos do primeiro prêmio da Federal como início da ordem circular dos números elegíveis. Se houver menos contas elegíveis do que prêmios, todas ganham uma vez.

Após a extração, o administrador confere na Caixa e registra uma única vez concurso, número e link oficial. A conferência é manual. O parceiro abre a campanha em Minhas campanhas e seleciona Apurar sorteio. O filtro visual não altera as chances. A apuração grava os números, o total de participantes elegíveis e o instante em uma única operação. O atleta consulta no Clube e segue o regulamento para receber o prêmio. A MOVVA não faz a entrega nem verifica identidade civil.
