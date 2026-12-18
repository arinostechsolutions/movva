import {
  ArrowUpRight,
  ChartNoAxesColumn,
  Megaphone,
  Ticket,
} from "lucide-react";
import CampaignExample from "./CampaignExample";
import Contact from "../contato/Contact";
import { LegalLinks } from "../LegalLinks";
import "./proposal.css";
export const metadata = {
  title: "Patrocine um desafio | MOVVA",
  description:
    "Apresente seu negócio a quem pratica esporte na Região dos Lagos. Solicite uma proposta de patrocínio.",
};
export default function SponsorPage() {
  return (
    <main className="wrap proposal">
      <div className="spread">
        <a href="/">
          <img className="brand" src="/movva.svg" alt="MOVVA" />
        </a>
        <a href="/parceiros">
          Já sou parceiro <ArrowUpRight size={17} />
        </a>
      </div>
      <div className="proposalGrid">
        <div className="pitch">
          <div className="pitchKicker">MOVVA / PARCERIAS</div>
          <h1>
            Patrocine um <em>desafio.</em>
          </h1>
          <p>
            Coloque sua marca na rotina de quem treina na Região dos Lagos e dê
            a essas pessoas um motivo para visitar seu negócio.
          </p>
          <a className="cta" href="#proposta">
            Quero uma proposta <ArrowUpRight size={18} />
          </a>
          <ul>
            <li>
              <Megaphone />
              <div>
                <b>Mostre sua marca no app</b>Você cria o desafio e envia
                seu logo, um banner e um convite. Seu negócio aparece como
                patrocinador na aba Desafios.
              </div>
            </li>
            <li>
              <Ticket />
              <div>
                <b>Convide o público para a sua loja</b>
                Ofereça um cupom liberado assim que a pessoa entrar no desafio,
                sorteie prêmios entre os participantes ou combine os dois.
              </div>
            </li>
            <li>
              <ChartNoAxesColumn />
              <div>
                <b>Veja o que despertou interesse</b>
                No painel do parceiro, compare os cliques, as participações e os
                cupons com uso confirmado em cada campanha.
              </div>
            </li>
          </ul>
          <details className="panel">
            <summary>Como funcionam as parcerias?</summary>
            <p><b>Comunidade</b> · Um benefício gratuito no Clube, sem exclusividade. O QR Code leva o cliente até o Clube.</p>
            <p><b>Fundadores</b> · Para parceiros aprovados, 30 dias de teste com divulgação conjunta e revisão mensal. Por acordo, até 90 dias no total.</p>
            <p><b>Comercial</b> · Desafios patrocinados, métricas e destaque. Investimento e disponibilidade da categoria definidos com a equipe MOVVA.</p>
          </details>
          <CampaignExample />
        </div>
        <section className="proposalCard" id="proposta">
          <h2>Receba uma proposta</h2>
          <p>Sem cadastro ou compromisso. A equipe responde pelo WhatsApp.</p>
          <Contact partnership />
        </section>
      </div>
      <a href="/">← Voltar ao Radar</a>
      <LegalLinks />
    </main>
  );
}
