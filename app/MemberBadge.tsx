export default function MemberBadge({ earned, invitation }: {
  earned?: boolean;
  invitation?: boolean;
}) {
  return (
    <div className="memberBadge">
      <img src="/membro-fundador.svg" alt="Membro Fundador" width={150} height={50} />
      {(earned || invitation) && (
        <>
          <strong>{earned ? "Você faz parte do começo da MOVVA." : "Crie sua conta e ganhe este selo permanente."}</strong>
          <details>
            <summary>O que significa esse selo?</summary>
            <p>O selo fica no seu perfil e reconhece quem entrou na fase inicial da comunidade esportiva da Região dos Lagos.</p>
            <p>Estamos estudando convites para encontros locais, acesso antecipado a desafios e cupons exclusivos. Essas vantagens ainda não estão confirmadas.</p>
          </details>
        </>
      )}
    </div>
  );
}
