import "@fontsource-variable/manrope/index.css";
import "@fontsource/anton/latin-400.css";
import "./style.css";
import CountActions from "./CountActions";
import { phoneApp } from "../lib/phone-app";
export const metadata = {
  title: "MOVVA · Região dos Lagos",
  description: "Treinos, provas e desafios na Região dos Lagos.",
  manifest: "/manifest.json",
  icons: {
    apple: { url: "/180.png?v=5", sizes: "180x180" },
    icon: [
      { url: "/favicon.ico?v=5", sizes: "16x16 32x32 48x48" },
      { url: "/favicon.svg?v=5", type: "image/svg+xml", sizes: "any" },
    ],
  },
  appleWebApp: { capable: true, title: "MOVVA" },
};
export const viewport = { themeColor: "#f6f6f7", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body><script dangerouslySetInnerHTML={{ __html: phoneApp }} /><CountActions/>{children}</body>
    </html>
  );
}
import "./events.css";
import "./find-race.css";
import "./account.css";
import "./legal.css";
import "./challenges.css";
import "./layout-theme.css";
import "./calendar.css";
import "./interactions.css";
import "./claro.css";
