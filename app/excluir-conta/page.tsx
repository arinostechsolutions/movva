import { LegalPage } from "../LegalLinks";
export const metadata = { title: "Excluir conta · MOVVA: Corrida e Saúde" };
export default function Page() {
  return (
    <LegalPage
      title="Excluir sua conta"
      lead="Veja como apagar sua conta e seus dados do aplicativo MOVVA: Corrida e Saúde, da AG2 Soluções Tecnológicas."
    >
      <h2>Pelo app ou pelo site</h2>
      <ol>
        <li>
          <a href="/?entrar=1">Entre na sua conta</a>.
        </li>
        <li>Abra o perfil e toque em Excluir minha conta.</li>
        <li>Confirme. A exclusão é imediata e definitiva.</li>
      </ol>
      <h2>Sem acesso à conta</h2>
      <p>
        <a href="/contato?assunto=privacidade">Envie um pedido à equipe</a> com o assunto Privacidade e dados
        pessoais, usando o e-mail da conta. Não é preciso ter o app instalado nem entrar. Podemos confirmar sua
        identidade antes de apagar.
      </p>
      <h2>O que é apagado</h2>
      <p>
        Perfil, fotos, plano, treinos guardados, avaliações, participações em desafios, mensagens nas comunidades,
        cupons e créditos do Coach. Comunidades com outros membros passam para outro responsável.
      </p>
      <h2>O que pode ser mantido</h2>
      <p>
        Apenas o que a lei exigir ou o necessário para o exercício de direitos, como registros de comissões do MOVVA
        Connect. Cópias de segurança são substituídas nos ciclos dos prestadores. Saiba mais na{" "}
        <a href="/privacidade">Política de Privacidade</a>.
      </p>
      <h2>Apagar só uma parte</h2>
      <p>
        Sem excluir a conta, você pode apagar treinos no histórico, desligar Guardar plano e treinos na conta e
        remover a foto do perfil.
      </p>
    </LegalPage>
  );
}
