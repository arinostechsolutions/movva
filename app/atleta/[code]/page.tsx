import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { MapPin, UserRound } from "lucide-react";
import { activityWeeks, publicAthlete } from "../../../lib/athlete";
import "./athlete.css";

// Sem cache: voltar a privado precisa valer na próxima visita.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ code: string }> };
const load = cache(publicAthlete);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).code);
  return {
    title: (p ? p.name : "Perfil não encontrado") + " · MOVVA",
    robots: { index: false, follow: false },
  };
}
export default async function AthletePage({ params }: Props) {
  const p = await load((await params).code);
  if (!p) notFound();
  const weeks = p.days && activityWeeks(p.days);
  const count = weeks?.flat().filter((d) => d.done).length ?? 0;
  return (
    <main className="wrap athletePage">
      <a href="/">
        <img src="/movva.svg?v=5" alt="MOVVA" height={28} />
      </a>
      <article>
        <div className="athletePhoto">
          {p.photo ? (
            <img src={p.photo} alt={"Foto de " + p.name} />
          ) : (
            <UserRound size={44} aria-hidden />
          )}
        </div>
        <h1>{p.name}</h1>
        {p.city && (
          <p className="athleteCity">
            <MapPin size={16} aria-hidden /> {p.city}
          </p>
        )}
        {p.bio && <p>{p.bio}</p>}
        {p.links.length > 0 && (
          <div className="athleteLinks">
            {p.links.map((l) => (
              <a
                key={l.label}
                href={l.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                {l.label}
              </a>
            ))}
          </div>
        )}
      </article>
      {weeks && (
        <section className="athleteDays">
          <h2>
            {count} {count === 1 ? "dia ativo" : "dias ativos"}
          </h2>
          <p>Nos últimos 6 meses</p>
          <div aria-hidden className="athleteGrid">
            {weeks.flat().map((d) => (
              <i
                key={d.day}
                className={d.future ? "future" : d.done ? "on" : undefined}
              />
            ))}
          </div>
        </section>
      )}
      <a className="cta" href="/">
        Conhecer a MOVVA
      </a>
      <a className="athleteReport" href="/contato">
        Denunciar perfil
      </a>
    </main>
  );
}
