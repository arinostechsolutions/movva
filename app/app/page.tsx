import "./app.css";
import Landing from "./Landing";

const title = "MOVVA · Seu ritmo. Sua região.";
const description =
  "O app de corrida e caminhada que ajusta o treino ao seu dia, conecta você à sua comunidade e mostra as provas da região. Janeiro de 2027.";
export const metadata = {
  metadataBase: new URL("https://movvaaplicativo.com.br"),
  title,
  description,
  alternates: { canonical: "/app" },
  openGraph: {
    title,
    description,
    url: "/app",
    siteName: "MOVVA",
    locale: "pt_BR",
    type: "website",
    images: [{ url: "/app/capa.jpg", width: 1200, height: 630, alt: "MOVVA. Seu ritmo. Sua região." }],
  },
  twitter: { card: "summary_large_image" },
};
export const viewport = { themeColor: "#050505", viewportFit: "cover" };
export default function Page() {
  return <Landing />;
}
