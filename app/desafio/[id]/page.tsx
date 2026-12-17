import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { appUrl, sharedChallenge } from "../../../lib/share";
import Join from "./Join";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await sharedChallenge((await params).id);
  if (!c) return { title: "Desafio não encontrado · MOVVA" };
  const title = c.title + (c.sponsor ? " · " + c.sponsor : "") + " · MOVVA";
  // Benefit first: chat previews cut the description early.
  const description = (
    (c.benefit ? "Benefício: " + c.benefit + ". " : "Participe grátis. ") +
    c.text
  )
    .replace(/\s+/g, " ")
    .slice(0, 200);
  return {
    metadataBase: new URL(appUrl()),
    title,
    description,
    openGraph: { title, description, type: "website", locale: "pt_BR" },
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
          {c.open ? (
            <>
              <Join id={c.id} sponsored={!!c.sponsor} />
              {c.sponsor && (
                <small>
                  Ao participar, você compartilha seu apelido e número de
                  inscrição com {c.sponsor}.
                </small>
              )}
            </>
          ) : (
            <b role="status">Este desafio não está mais aberto.</b>
          )}
          <a className={c.open ? "counter" : "cta"} href="/?desafio">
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
