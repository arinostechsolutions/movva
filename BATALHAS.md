# Batalhas · piloto local

O componente em app/Battles.tsx e app/battles.css é compartilhado com o empacotador privado do iPhone. Antes de usar a versão móvel 7 em um ambiente autorizado, aplicar schema.sql e disponibilizar a API /api/movva nesse mesmo ambiente. A versão 6 não possui a ponte das batalhas.

## Fluxos

- Desafios → Batalhas → Criar batalha. O convite de 1 × 1 é secreto, vale por 48 horas e o primeiro outro atleta autenticado com o código pode aceitar. Não divulgar em canal aberto. O aceite inicia a contagem.
- Equipes são escolhidas pelo responsável. O responsável da rival aceita ou recusa na lista. Os dois responsáveis participam. Os membros aprovados podem entrar nas 24 horas seguintes, uma única vez. O placar divide os metros de cada equipe pelo número de inscritos, incluindo quem não correu. O resultado é arredondado ao metro.
- Patrocínio é opcional. O criador entrega o código de patrocínio ao parceiro, que o vincula no painel em uma campanha aprovada com banner e dentro da vigência. A marca e a imagem acompanham a disponibilidade da campanha. O vínculo não dispara cobrança, cupons ou premiação. Convites aguardando parceiro bloqueiam o aceite.
- Corridas de GPS salvas no treino guiado e leituras autorizadas do Saúde entram no placar ao sincronizar com o app aberto. No iPhone, ativar Corridas e distâncias e Atualizar corridas ao abrir o app. O Watch pode correr sem telefone. Aguarde a transferência para o Saúde e abra o app no iPhone conectado. Não há envio direto do relógio ao servidor.
- Cada corrida deve começar e terminar dentro da batalha. A apuração aceita atrasos de até 24 horas após o fim. O servidor ignora sobreposições por atleta e batalha. O primeiro registro prevalece. São enviados início, fim e metros, sem rota. Limites de piloto de 50 m a 300 km, ao menos um minuto, menos de 24 horas, até 10 m/s e 300 atividades por participante. Últimas 50 batalhas por consulta.

## Validação

Use node_modules/.bin/tsx --test scripts/battles.test.ts (PGlite em memória) e node_modules/.bin/tsc --noEmit --incremental false. No projeto privado, qa-battles.py simula a ponte e o retorno do Saúde. Para validar em rua, comparar uma corrida registrada em dois dispositivos com o placar de duas contas, incluindo perda de rede e retorno antes da apuração. A API valida intervalos e acesso mas não atesta a origem dos dados do cliente. Antes de premiar, revisar fraude, consentimento, retenção e exclusão dos registros.
