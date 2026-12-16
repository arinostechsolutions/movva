import { version } from "../lib/legal";
export function LegalLinks() {
  return (
    <footer className="legalLinks">
      <div>
        <a href="/termos">Termos de Uso</a>
        <a href="/privacidade">Política de Privacidade</a>
        <a href="/contato">Fale com a MOVVA</a>
        <a href="/parceiros">Área do parceiro</a>
      </div>
      MOVVA - 2026
    </footer>
  );
}
export function LegalPage({
  title,
  lead,
  children,
}: {
  title: string;
  lead: string;
  children: React.ReactNode;
}) {
  return (
    <main className="legalPage">
      <div className="spread">
        <a href="/">
          <img className="brand" src="/movva.svg?v=5" alt="MOVVA" />
        </a>
        <a href="/">Voltar ao Radar</a>
      </div>
      <article>
        {title !== "Fale com a MOVVA" && (
          <div className="over">
            Versão de {version.split(".")[0].split("-").reverse().join("/")} ·
            revisão {version.split(".")[1]}
          </div>
        )}
        <h1>{title}</h1>
        <p className="lead">{lead}</p>
        {children}
      </article>
      <LegalLinks />
    </main>
  );
}
