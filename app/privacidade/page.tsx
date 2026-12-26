import { LegalPage } from "../LegalLinks";
export const metadata = { title: "Política de Privacidade · MOVVA" };
export default function Privacy() {
  return (
    <LegalPage
      title="Política de Privacidade"
      lead="Você pode consultar a agenda, o clima e as avaliações sem criar uma conta. Aqui explicamos o que fica público, o que é privado e como pedir uma correção."
    >
      <p>
        Para solicitar a identificação do controlador ou falar com a equipe da MOVVA,
        acesse o <a href="/contato">canal de privacidade</a> e selecione
        “Privacidade e dados pessoais”. Você não precisa entrar na conta.
      </p>
      <h2>MOVVA Connect</h2>
      <p>Registramos o vínculo de indicação para acompanhar parcerias e calcular comissões. Após aprovação, quem indicou pode consultar nome comercial, cidade, etapa do plano, mensalidades registradas e repasses da indicação. E-mail e telefone do estabelecimento ficam restritos à equipe. Você pode remover a indicação antes de enviar a proposta.</p>
      <h2>O que coletamos e para quê</h2>
      <ul>
        <li>
          <b>Candidatura a embaixador.</b> Usamos nome, cidade, Instagram,
          WhatsApp, e-mail e apresentação para avaliar seu interesse e entrar
          em contato. A candidatura é privada. Usamos o Resend para enviar a
          confirmação e, em caso de aprovação, o convite pessoal de ativação.
          Registramos o aceite e vinculamos o acesso à conta do e-mail convidado.
        </li>
        <li>
          <b>Conta e perfil.</b> Nome, apelido e e-mail identificam sua conta.
          Guardamos a senha em forma de hash, a versão dos termos e o momento do
          aceite. Pedimos seu estado e sua cidade para mostrar provas perto de
          você e buscar parcerias locais. Parceiros veem só totais por cidade.
          Depois do cadastro pedimos data de nascimento, gênero
          (feminino ou masculino) e modalidades. Eles personalizam a agenda e
          compõem estatísticas agregadas do público da MOVVA, sem identificar
          pessoas. O WhatsApp é opcional.
        </li>
        <li>
          <b>Perfil do atleta.</b> Foto, bio, cidade e redes sociais são
          opcionais e começam privadas. Se você tornar o perfil público, quem
          tiver o link vê esses dados e seu nome. O quadro de dias ativos é uma
          opção à parte: ao ligá-lo, enviamos apenas as datas em que houve
          atividade registrada no app ou lida do Apple Saúde, sem horário,
          rota, distância ou ritmo. Ao desligar o quadro ou voltar ao modo
          privado, apagamos essas datas do servidor. A foto fica no Cloudinary
          e é apagada quando você a troca ou remove.
        </li>
        <li id="treinos">
          <b>Plano e treinos.</b> Guardamos na sua conta o plano que você
          montou, com meta, rotina e exercícios, e os treinos registrados na
          MOVVA: data, hora do fim, tipo, duração, distância e esforço
          informado. Serve para você trocar de aparelho sem perder nada. Não
          guardamos rota, altura, peso ou o que vem do Apple Saúde. Só você vê
          esses registros no app. Para desligar, abra o perfil e desmarque
          Guardar plano e treinos na conta: a cópia da conta é apagada e a do
          aparelho continua. Apagar um treino no app também o apaga da conta.
        </li>
        <li>
          <b>Opiniões.</b> Vinculamos nota, comentário, edição, data e situação
          de moderação à conta para limitar duplicidades e calcular médias. A
          equipe pode ler avaliações enviadas, inclusive antes de aprová-las.
        </li>
        <li>
          <b>Agenda e comunidade.</b> Salvamos em sua conta os eventos escolhidos e os dados públicos da prova no momento em que você a salvou, para avisar sobre mudanças. Remover o favorito apaga esse registro. Os treinos consideram seus vínculos com equipes. O calendário exportado fica no dispositivo. Ao criar conta com um link de amigo, registramos a indicação para contar cadastros e conceder selos. O link fica guardado por até sete dias em um cookie. Ao abrir o convite, você vê o apelido de quem convidou. Quem convidou vê só o total.
        </li>
        <li>
          <b>Equipes e comunidades.</b> Nome, instituição, história, fotos e agenda são públicos.
          Ao pedir entrada, seu nome e seus check-ins ficam visíveis ao responsável e aos administradores indicados por ele.
          Guardamos o encontro e o horário mesmo após sua saída, sem coletar GPS.
          Nos vínculos anteriores ao aviso de gestão compartilhada, apenas o responsável vê a identificação.
          Relatórios de impacto incluem totais de participação e resultados declarados pela organização, sem lista nominal.
        </li>
        <li>
          <b>Desafios.</b> Registramos a participação ao entrar no desafio. Nos
          desafios pessoais, as datas dos seus treinos, inclusive os lidos do
          Apple Saúde com sua permissão, marcam os dias sozinhas. Enviamos só
          data, tipo e minutos, e você pode desfazer. Não
          pedimos GPS, distância ou comprovante de treino. Guardamos o apelido
          usado na adesão e o número de inscrição. O parceiro responsável vê
          esses dois dados, a elegibilidade e o resultado para acompanhar a
          campanha e identificar o contemplado. A lista não inclui contato nem
          código do cupom. Na página do desafio mostramos apenas os números
          sorteados para identificar os ganhadores. O histórico de sorteios fica
          disponível em Perfil.
        </li>
        <li>
          <b>Clube.</b> Registramos cliques de participação por usuários
          identificados, códigos gerados, parceiro, desafio e uso. Os relatórios
          de desempenho apresentam totais por parceiro. Ao mostrar o código,
          você também o compartilha com o estabelecimento.
        </li>
        <li>
          <b>Atendimento.</b> Usamos o e-mail de retorno, assunto, mensagem,
          protocolo e datas para analisar e responder pedidos. Não envie senha,
          documentos ou informações de saúde pelo formulário.
        </li>
      </ul>
      <h2>O que outras pessoas veem</h2>
      <p>
        Seu apelido, inicialmente o primeiro nome, aparece nas avaliações
        aprovadas com nota, data e texto. E-mail, nascimento, gênero e telefone
        ficam privados. Os estabelecimentos podem publicar logo, endereço
        comercial, descrição e arte da campanha. Não use dados pessoais de
        terceiros nessas imagens.
      </p>
      <h2 id="ia">Coach e treinos com inteligência artificial</h2>
      <p>
        O coach e a preparação para provas do aplicativo usam o Claude, da
        Anthropic. Ao conversar com o coach, enviamos sua mensagem, sua meta,
        seu nível e o assunto anterior. Ao preparar uma prova, enviamos
        distância, modalidade, nível, minutos por treino, dias até a prova e um
        resumo dos seus últimos 28 dias, que pode incluir treinos lidos do Apple
        Saúde: quantidade, tempo, distância, ritmo, subida e quantos foram
        pesados.
      </p>
      <p>
        Não enviamos seu nome, e-mail, rota, sono, batimentos, peso ou altura.
        Treinos do Garmin ficam fora do resumo. Evite escrever dados pessoais ou
        de saúde na conversa. Guardamos o consumo de cada consulta, sem o texto.
        A conversa fica no seu aparelho e pode ser apagada no próprio chat.
      </p>
      <p>
        Pedimos sua permissão no aceite do cadastro e avisamos ao lado do botão
        de envio. Você pode usar o aplicativo sem esses recursos e revogar a
        permissão pelo <a href="/contato">canal de privacidade</a>.
      </p>
      <h2 id="saude">Dados do Apple Saúde</h2>
      <p>
        Com sua permissão no iPhone, o aplicativo lê treinos, sono, batimentos
        em repouso, variação entre batimentos, passos, altura e peso para
        ajustar a sugestão do dia. Esses dados ficam no aparelho, exceto o
        resumo descrito acima, as datas que marcam seus desafios pessoais e o
        que você enviar a batalhas, rankings ou ao perfil público. Não os usamos em publicidade. Você muda o acesso quando
        quiser nos Ajustes do iPhone.
      </p>
      <h2>Redes sociais e inteligência artificial</h2>
      <p>
        Para resumir comentários públicos sobre provas, a equipe deve retirar
        nomes, contatos e outros identificadores antes da análise. A
        classificação pode ser manual ou assistida pelo Claude da Anthropic.
        Nesse segundo caso, o texto selecionado é enviado à Anthropic. A equipe
        revisa os temas. O banco de resumos guarda dados da edição, link da
        publicação, tamanho da amostra, método quando informado e contagens, sem
        os textos originais ou perfis dos autores. A postagem externa pode
        identificar quem comentou.
      </p>
      <p>
        Quando você pede para procurar uma prova, enviamos ao Claude o nome e o
        local que você digitou, sem identificar você. Guardamos o pedido na sua
        conta para limitar o uso e o apagamos se você excluir a conta. A prova
        encontrada entra na agenda pública, sem dizer quem pediu.
      </p>
      <p>
        O Claude também pode estruturar anúncios de eventos.{" "}
        <a href="/contato">Peça uma explicação ou revisão humana</a> se
        discordar de uma análise.
      </p>
      <p>
        Em relatos recebidos por WhatsApp, usamos apenas resumos sem
        identificação. Não publicamos números, nomes de integrantes ou conversas
        originais. A MOVVA não acessa grupos privados.
      </p>
      <h2>Serviços externos e armazenamento</h2>
      <p>
        Na versão hospedada, usamos Railway e PostgreSQL para a aplicação e o
        banco, Cloudinary para logos e banners e Anthropic para as funções de
        IA. Para recuperar a senha, enviamos seu endereço de e-mail e um código
        temporário ao Resend. O código expira em 15 minutos e só pode ser usado
        uma vez. A busca opcional de eventos consulta páginas públicas. A
        previsão usa coordenadas das cidades atendidas na WeatherAPI, sem
        solicitar o GPS do aparelho. Os prestadores podem processar dados fora
        do Brasil. Transferências internacionais devem observar os mecanismos
        aplicáveis da LGPD.
      </p>
      <p>
        Links de provas e redes sociais levam a serviços com políticas próprias.
        Patrocínio não concede acesso ao cadastro. A MOVVA não coleta dados de
        pagamento para inscrições.
      </p>
      <h2>Métricas de uso</h2>
      <p>Nos links da campanha MOVVA 1000, contamos visitas por peça, cadastros e retornos do dispositivo no sétimo dia após o cadastro. O código da peça vale por 30 minutos na aba. Para medir o retorno, o navegador guarda o código e a data do cadastro até a primeira visita a partir do sétimo dia. O servidor recebe contagens sem associar a peça ao perfil.</p>
      <p>
        Para melhorar a MOVVA, contamos por dia a origem geral das entradas
        (como Instagram ou busca no Google), a categoria de dispositivo ou modo
        de abertura, as aberturas de telas e as interações com filtros, links,
        desafios e benefícios. Esses contadores não incluem o texto das buscas,
        dados de contato ou identificadores individuais. Respeitamos as
        preferências Do Not Track e Global Privacy Control nesses novos
        contadores. Para o destaque de eventos, guardamos no dispositivo uma
        marca por evento e dia para evitar contagens repetidas. Guardamos também no dispositivo a data de primeira visita e marcas de retorno no 7º e no 30º dia para contar esses retornos sem identificar a pessoa. Suas preferências de cidade e modalidade ficam neste dispositivo.
      </p>
      <p><b>Denúncias e bloqueios.</b> Ao denunciar, guardamos seu e-mail, o motivo e uma cópia do texto denunciado para a equipe analisar. Quem foi denunciado ou bloqueado não é avisado de quem fez isso.</p>
      <p><b>Uso do app.</b> Nos apps para iPhone e Android e na versão do navegador para celular, registramos as telas e etapas abertas, o tempo em cada uma, quais campos do cadastro foram preenchidos, pulados ou tiveram aviso, as funções usadas e os erros. Serve para achar dificuldades e corrigir falhas. O registro leva o tipo de aparelho, a versão do app e um código aleatório criado no aparelho, que não ligamos à sua conta. Não inclui nome, e-mail, localização, dados de saúde ou o que você digita. Não é compartilhado para publicidade e é apagado após 90 dias. Você pode desligar no perfil, em Ajudar a melhorar o app, e o que já foi enviado por aquele aparelho é apagado. Também respeitamos Do Not Track e Global Privacy Control.</p>
      <h2>Cookies, segurança e duração</h2>
      <p>
        O cookie de sessão do atleta dura até 30 dias e os de parceiros e
        administração até 8 horas. “Sair” encerra a sessão atual. A troca de
        senha invalida sessões anteriores. A cidade fica salva no navegador até
        ser alterada ou os dados locais serem apagados. O aplicativo pode
        armazenar arquivos visuais e uma página offline em cache.
      </p>
      <p>
        Mantemos dados de conta e histórico enquanto necessários ao serviço.
        Avaliações, treinos, imagens, registros de uso e solicitações não têm
        exclusão automática ao fim do mês. O encerramento da sessão não apaga
        esses dados. Você pode excluir sua conta no perfil, em Excluir minha
        conta, ou <a href="/excluir-conta">pedir a exclusão pelo site</a>. Isso apaga perfil, fotos, treinos enviados, avaliações, cupons e
        participações. Comunidades com outros membros passam para outro
        responsável. Ao receber um pedido de exclusão, avaliamos o que pode ser
        apagado ou anonimizado e o que precisa ser preservado por obrigação
        legal ou exercício de direitos. Cópias de segurança seguem os ciclos dos
        prestadores.
      </p>
      <h2>Fundamentos e direitos</h2>
      <p>
        Conforme a finalidade, o tratamento pode se basear na execução do
        serviço solicitado, no cumprimento de obrigações legais, no exercício
        regular de direitos ou em interesse legítimo, quando cabível e
        respeitados os direitos das pessoas. Onde for necessário consentimento
        específico, nós o pedimos de forma destacada, como no uso de
        inteligência artificial. O tratamento de dados
        de crianças e adolescentes deve respeitar seu melhor interesse.
      </p>
      <p>
        Você pode solicitar confirmação, acesso, correção, informações sobre
        compartilhamento, portabilidade, anonimização, bloqueio ou eliminação
        nos casos previstos em lei. Pode ainda contestar tratamentos, revogar
        consentimento e pedir revisão de decisões automatizadas. Abra o perfil
        para atualizar seus dados ou{" "}
        <a href="/contato">envie um pedido à equipe da MOVVA</a>. Podemos confirmar sua
        identidade antes de atender. Representantes legais também podem usar o
        canal.
      </p>
      <p>
        Consulte a{" "}
        <a href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm">
          Lei Geral de Proteção de Dados
        </a>{" "}
        e as{" "}
        <a href="https://www.gov.br/anpd/pt-br/fluxo-da-peticao-do-titular">
          orientações da ANPD sobre petições
        </a>
        .
      </p>
      <h2>Embaixadores e indicações</h2>
      <p>A publicação é opcional. Apelido, selo, imagens, recomendações de eventos e dados profissionais preenchidos para divulgação ficam públicos até a retirada do perfil. Imagens enviadas ficam no Cloudinary e podem ser vistas por quem tiver o link.</p>
      <p>Ao abrir um convite, um cookie guarda o último código válido por até sete dias. A nova conta fica vinculada à indicação para medir cadastros, adesões e resgates. O embaixador recebe apenas totais.</p>
    </LegalPage>
  );
}
