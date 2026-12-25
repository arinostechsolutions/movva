import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { challengeUrl, publicOrigin } from "../../../lib/public-links";
import { sharedChallenge } from "../../../lib/share";
import "../../equipes/public.css";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await sharedChallenge((await params).id);
  if (!c) return { title: "Desafio não encontrado · MOVVA" };
  const url = challengeUrl(c.id);
  const title = c.title + (c.sponsor ? " · " + c.sponsor : "") + " · MOVVA";
  const description = c.benefit
    ? c.text + " Benefício: " + c.benefit
    : c.text + " Participe grátis na MOVVA.";
  return {
    metadataBase: new URL(publicOrigin),
    title,
    description,
    alternates: { canonical: url },
    openGraph: { url, title, description, type: "website", locale: "pt_BR" },
    twitter: { card: "summary_large_image", title, description },
  };
}

// Página pública do link compartilhado. O botão abre o desafio no app.
export default async function SharedChallengePage({ params }: Props) {
  const c = await sharedChallenge((await params).id);
  if (!c) notFound();
  return (
    <main className="clubPage">
      <a className="clubBrand" href="/">
        <img src="/movva.svg?v=5" alt="MOVVA" height={22} />
      </a>
      {c.banner && (
        <div className="clubCover goalCover">
          <img src={c.banner} alt={c.sponsor ? "Banner de " + c.sponsor : ""} />
        </div>
      )}
      <div>
        <p className="clubKind">{["Desafio", c.sport, c.sponsor].filter(Boolean).join(" · ")}</p>
        <h1>{c.title}</h1>
      </div>
      <p className="clubStory">{c.text}</p>
      {c.benefit && (
        <section className="clubMeetings">
          <h2>Benefício</h2>
          <div>
            <b>{c.benefit}</b>
          </div>
        </section>
      )}
      <div className="clubAction">
        <a className="clubJoin" target="_top" href={"/m?desafio=" + encodeURIComponent(c.id)}>
          Participar grátis
        </a>
        <p>Abre no navegador, sem baixar nada. Use sua conta MOVVA ou crie uma.</p>
      </div>
    </main>
  );
}
