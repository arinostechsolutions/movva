import { LegalPage } from "../LegalLinks";
import Contact from "./Contact";
export const metadata = { title: "Fale com a MOVVA" };
export default function Page() {
  return (
    <LegalPage
      title="Fale com a MOVVA"
      lead="Peça uma correção, conteste uma avaliação ou exerça seus direitos sobre dados pessoais. Não é preciso criar uma conta."
    >
      <p>
        Para inscrições, pagamentos e reembolsos, procure a organização da
        prova.
      </p>
      <Contact />
    </LegalPage>
  );
}
