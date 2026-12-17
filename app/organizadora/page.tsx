import CancelledBadge from "../CancelledBadge";
import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { Star } from "lucide-react";
import { q } from "../../lib/db";
import { fmt } from "../../lib/shared";
import { Topics, type Evidence } from "../Feedback";

export default async function Organizer({
  searchParams,
}: {
  searchParams: Promise<{ nome?: string }>;
}) {
  const { nome } = await searchParams;
  if (typeof nome !== "string" || !nome.trim() || nome.length > 150) notFound();
  const events =
    await q(sql`select e.id,e.registration,e.organizer,e.city,e.title,e.website,e.info,
 to_char(e.starts,'YYYY-MM-DD"T"HH24:MI') as starts,
 coalesce(nullif(e.ends,'')::timestamp,e.starts::date+interval '1 day') <= timezone('America/Sao_Paulo',now()) and e.registration <> 'Cancelado' as past
 from radar_events e where kind='Prova' and lower(trim(organizer))=lower(${nome.trim()}) order by e.starts desc`);
  if (!events.length) notFound();
  const reviews = await q(
    sql`select r.stars,r.comment,e.title,a.name from event_reviews r join radar_events e on e.id=r.event_id join athletes a on a.id=r.athlete where r.status='approved' and e.kind='Prova' and lower(trim(e.organizer))=lower(${nome.trim()}) order by r.created_at desc`,
  );
  const refs = new Map<string, string>();
  const reports: Evidence["reports"] = [];
  for (const e of events) {
    const profile = e.info?.profile;
    if (profile?.url?.startsWith("https://"))
      refs.set(
        profile.url,
        profile.url.includes("instagram.com/")
          ? "Instagram · @" +
              profile.url.split("instagram.com/")[1].split("/")[0]
          : profile.channel || e.title,
      );
    if (e.registration !== "Cancelado" && e.website?.startsWith("https://")) refs.set(e.website, e.title);
    if (e.past && !e.info?.unconfirmed)
      for (const report of e.info?.reports ?? []) {
        reports.push(report);
        if (report.url?.startsWith("https://"))
          refs.set(report.url, "Relatos · " + e.title);
      }
  }
  const rated = reviews.length > 0;
  const average = rated
    ? (reviews.reduce((sum, r) => sum + r.stars, 0) / reviews.length)
        .toFixed(1)
        .replace(".", ",")
    : null;
  const about = events.find((e) => e.info?.profile?.about)?.info.profile.about;
  const last = events.find((e) => e.past && !e.info?.unconfirmed);
  return (
    <main className="orgPage">
      <a href="/?organizadoras" className="orgLink">
        Voltar às organizadoras
      </a>
      <h1>{events[0].organizer}</h1>
      {about && <p>{about}</p>}
      <section>
        <h2>Nota MOVVA</h2>
        <div className="orgRating">
          <Star size={22} fill={rated ? "currentColor" : "none"} />
          {rated
            ? average +
              " / 5 · " +
              reviews.length +
              (reviews.length === 1 ? " avaliação" : " avaliações")
            : "Sem avaliações"}
        </div>
        <p>Nota dos atletas nas provas desta organização.</p>
        {last && (
          <a className="orgLink" href="#provas">
            Escolher prova para avaliar
          </a>
        )}
        {rated && (
          <details>
            <summary>Comentários dos atletas</summary>
            {reviews.map((r, i) => (
              <article key={i}>
                <b>
                  {r.name} · {r.stars}/5
                </b>
                <p>{r.title}</p>
                {r.comment}
              </article>
            ))}
          </details>
        )}
      </section>
      <section>
        <h2>Relatos de participantes</h2>
        {reports.some((r) => ["Positivo", "Negativo"].includes(r.type)) ? (
          <>
            <Topics items={reports} />
            <details>
              <summary>Ver relatos por prova</summary>
              {events
                .filter(
                  (e) =>
                    e.past && !e.info?.unconfirmed && e.info?.reports?.length,
                )
                .map((e) => (
                  <article key={e.id}>
                    <b>
                      {e.title} · {e.starts.slice(0, 4)}
                    </b>
                    {e.info.reports.map(
                      (r: Evidence["reports"][number], i: number) => (
                        <p key={i}>
                          {r.text}{" "}
                          {r.url?.startsWith("https://") ? (
                            <a href={r.url} target="_blank" rel="noreferrer">
                              Fonte
                            </a>
                          ) : (
                            r.origin
                          )}
                        </p>
                      ),
                    )}
                  </article>
                ))}
            </details>
            <p>Relatos externos não entram na nota MOVVA.</p>
          </>
        ) : (
          <p>Ainda não há relatos suficientes.</p>
        )}
      </section>
      <section id="provas">
        <h2>Provas ({events.length})</h2>
        {events.map((e) => (
          <a key={e.id} className="orgRow" href={"/?prova=" + e.id}>
            <span>
              {e.registration === "Cancelado" && <CancelledBadge kind="Prova" />}
              {e.title}
              <small>
                {e.city} · {fmt(e.starts, { dateStyle: "short" })}
              </small>
            </span>
            <em>
              {e.past && !e.info?.unconfirmed ? "Ver e avaliar" : "Ver prova"}
            </em>
          </a>
        ))}
      </section>
      <section>
        <h2>Redes e referências</h2>
        <p>Canais da organização e de suas provas.</p>
        {refs.size ? (
          [...refs].map(([url, label]) => (
            <a
              className="orgRow"
              href={url}
              key={url}
              target="_blank"
              rel="noreferrer"
            >
              {label}
            </a>
          ))
        ) : (
          <p>Nenhum link confirmado.</p>
        )}
      </section>
    </main>
  );
}

