# MOVVA OS · operação

Desligado por padrão. Nenhum teste precisa de tokens. `node scripts/qa/run.mjs` executa as cinco camadas. O CI isolado do PR executa o mesmo comando, registra SHA do checkout (em PR pode ser o merge sintético), resultado no resumo e TAP nos logs. Não executar código recebido por webhook. O CI, e não o POST, inicia o QA.

## Ativação após autorização de publicação

1. Aplicar o schema aditivo pelo fluxo de migração existente. Manter o app e o worker na mesma revisão, incluindo lib/os.ts e scripts/os-worker.ts. Manter flags desligadas até confirmar migração. Não usar o fluxo de produção para testes.
2. Compartilhar os dois bancos com a conexão interna do Notion do worker, incluindo acesso para leitura, inserção e atualização. O conector deste chat é independente. Em agentes, manter a configuração existente de NOTION_TOKEN, NOTION_ACTIONS_ID, NOTION_DIARY_ID e definir NOTION_TECH_ID=43c79a1c-9f1c-80d8-b9b3-000b1c50c5cb e NOTION_MARKETING_ID=43c79a1c-9f1c-813f-bdf5-000be74e8f50. São IDs de fontes, sem prefixo collection://.
3. Ativar MOVVA_OS=1 nos serviços movva e agentes. Sem assinatura configurada o endpoint recusa o provedor. No worker OS_ALERTS=0 mantém os alertas extras desligados. Somente com autorização de envio usar OS_ALERTS=1 para P0/P1 no próximo ciclo via Resend e RADAR_REPORT_TO. O relatório diário existente inclui o resumo. Não envia mensagens a parceiros nem publica posts.
4. Configurar cada provedor abaixo separadamente. Segredos independentes de alta entropia no serviço web, nunca em parâmetros da URL, repositório ou logs. Endpoint HTTPS do domínio oficial com o caminho indicado. Aceita POST com até 512 KiB. Em caso de queda ou perda conferir as entregas do provedor e solicitar reentrega. A leitura periódica cobre Notion e sinais internos, não recupera automaticamente um webhook externo nunca recebido.

## Entradas

- GitHub, /api/os/github. OS_GITHUB_SECRET, assinatura HMAC SHA256 do corpo bruto. Assinar pull_request e workflow_run do repositório arinostechsolutions/movva. PR para main cria/atualiza a ficha por chave ou URL. Merge marca Done e a data, nunca muda Teste ou Produção. Falha ou cancelamento de CI gera tarefa de investigação. O sucesso do workflow não equivale a aprovação de todas as camadas.
- Railway, /api/os/railway. Definir OS_RAILWAY_ENV com o ID do ambiente e configurar o cabeçalho X-Movva-Token igual a OS_RAILWAY_SECRET. Selecionar estados de deployment failed, crashed, oom_killed, deployed e redeployed para movva, radar e agentes. Confirmar nomes e payload na configuração. Apenas sucesso de movva leva a consulta GET /api/health no domínio oficial, sem teste de carga. Se o próprio app ou banco ficar indisponível, webhooks podem falhar. Manter alertas nativos independentes.
- Notion, /api/os/notion. Opcional, a leitura de prioridades ocorre a cada 15 minutos mesmo sem webhook. Para parear em uma única instância, configurar temporariamente OS_NOTION_SETUP com 32 bytes aleatórios ou mais, sem OS_NOTION_SECRET. Criar a assinatura page.properties_updated. Recuperar uma única vez o verification_token em até 5 minutos via GET no mesmo endpoint com Authorization Bearer usando o valor de OS_NOTION_SETUP, sem registrar a resposta. Confirmar o código na interface do Notion e somente após validação gravar o token como OS_NOTION_SECRET e remover OS_NOTION_SETUP. Recomeçar após reinício. Edições humanas antecipam a leitura apenas das duas bases permitidas. O texto recebido nunca é executado.
- Resend, /api/os/resend. OS_RESEND_SECRET é o segredo whsec_ do webhook, distinto da chave de envio. Selecionar email.failed, email.bounced e email.complained. Validação Svix com janela de cinco minutos. Uma ocorrência por tipo e dia, sem destinatários nem reenvio.

## Acompanhamento

Admin → Escritório → MOVVA OS. Os números representam sincronização e aceite de alertas, não solução do problema. Prioridade no Notion ordena a fila visível e pauta Produto e Conteúdo na próxima rodada horária. Até oito itens abertos por base com prioridade definida. Não inserir dados pessoais em títulos de PR ou fichas. O diário usa os quatro primeiros títulos. Alterações manuais de prioridade e título são preservadas.

A cada ciclo, até seis tarefas em ordem P0 a P3. Pausar o escritório suspende novos ciclos de consumo, mantendo a recepção. Repetições usam a chave de evento e a busca no Notion. A entrega é de pelo menos uma tentativa, sem garantia transacional entre serviços. Falhas de permissão HTTP 401, 403 e 404 aguardam 15 minutos sem gastar a cota de tentativas quando o alerta não falhou. Após seis tentativas, investigar a coluna failure, conferir o destino e corrigir a causa. Para reabrir somente o item revisado, no ambiente correspondente usar a consulta parametrizada abaixo. Preservar os recibos. Antes de retentar um alerta incerto, confirmar entrega no Resend.

```sql
update os_events set attempts=0,retry_at=now(),failure=null
where id=$1 and synced_at is null and attempts>=6;
```

Os limiares iniciais são hipóteses. Três erros após envio por dia geram investigação, sem afirmar indisponibilidade. Comparar duas janelas completas de sete dias com pelo menos 50 visitas cada e cinco conclusões na anterior. Queda relativa acima de 30% gera investigação técnica e de aquisição. Contatos e candidaturas são agrupados por dia. O Radar sinaliza erros para revisão sem repetir pesquisas pagas. Rascunhos e descobertas são pautas internas. Uma peça publicada com pelo menos 20 visitas entra para análise.

Para desativar, desligar MOVVA_OS nos dois serviços, suspender webhooks e manter as tabelas. Não há contratação de infraestrutura ou autorização para gasto automático.
