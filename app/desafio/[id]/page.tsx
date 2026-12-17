import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { challengeUrl, publicOrigin } from "../../../lib/public-links";
import { sharedChallenge } from "../../../lib/share";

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

// Landing page for a shared link: shows the challenge and opens it in the app.
export default async function SharedChallengePage({ params }: Props) {
  const c = await sharedChallenge((await params).id);
  if (!c) notFound();
  return (
    <main className="wrap sharedChallenge">
      <a href="/" className="sharedBrand">
        <img src="/movva.svg?v=5" alt="MOVVA" height={28} />
      </a>
      <article className="campaign">
        {c.banner && (
          <div className="cover">
            <img
              src={c.banner}
              alt={c.sponsor ? "Banner de " + c.sponsor : ""}
            />
          </div>
        )}
        <div className="inner">
          <div className="campaignBadges">
            {c.sport && <span>{c.sport}</span>}
            {c.sponsor && <span>{c.sponsor}</span>}
            <span>Grátis</span>
          </div>
          <h1>{c.title}</h1>
          <p>{c.text}</p>
          {c.benefit && (
            <p>
              <b>Benefício:</b> {c.benefit}
            </p>
          )}
          <a className="cta" href={"/?desafio=" + encodeURIComponent(c.id)}>
            Participar na MOVVA
          </a>
          <a className="counter" href="/">
            Ver todos os desafios
          </a>
        </div>
      </article>
      <p className="fine">
        MOVVA · treinos, provas e desafios na Região dos Lagos. Participar é
        grátis.
      </p>
    </main>
  );
}
