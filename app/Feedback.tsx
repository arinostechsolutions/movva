import { EventItem, fmt } from "../lib/shared";
import { eventSummary, overview } from "../lib/feedback";

export type Evidence = {
  title: string;
  day: string;
  scope: "current" | "previous" | "organizer";
  reports: {
    type: string;
    topic: string;
    text: string;
    url?: string;
    origin: string;
  }[];
  summary?: string;
};
export default function Feedback({
  event,
  evidence,
}: {
  event: EventItem;
  evidence?: Evidence;
}) {
  if (event.kind !== "Prova")
    return event.organizer ? <p>Organização: {event.organizer}</p> : null;
  const { selected, text } = eventSummary(
    event.feedback ?? [],
    event.title,
    event.starts.slice(0, 10),
  );
  const items = evidence?.reports ?? [];
  const highlights = ["Positivo", "Negativo"]
    .map((t) => items.find((r) => r.type === t)?.text)
    .filter(Boolean)
    .join(" ");
  const note = evidence?.summary || highlights || items[0]?.text;
  return (
    <section className="feedback">
      <h3>O que as pessoas acham desse evento?</h3>
      {note && evidence && (
        <>
          {evidence.scope !== "current" && (
            <p>
              {evidence.scope === "previous"
                ? "Edição anterior"
                : "Outra prova da organizadora"}{" "}
              · {evidence.title} ({evidence.day.slice(0, 4)})
            </p>
          )}
          <p className="takeaway">{note}</p>
          <details>
            <summary>Ver relatos e fontes</summary>
            <p>
              Síntese de relatos reunidos em 15/12/2026. Vários pontos podem vir
              da mesma pessoa. Esses relatos não entram na nota.
            </p>
            {items.map((r, i) => (
              <article key={i}>
                <b>
                  {r.type} · {r.topic}
                </b>
                <p>{r.text}</p>
                {r.url ? (
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                  >
                    {r.origin} ↗
                  </a>
                ) : (
                  <span>
                    WhatsApp · Relato recebido, sem verificação independente
                  </span>
                )}
              </article>
            ))}
          </details>
        </>
      )}
      {text ? (
        <>
          <p className="takeaway">{text}</p>
          <details>
            <summary>Ver fontes e detalhes</summary>
            {selected.map((p) => (
              <article key={p.id}>
                <b>{p.edition}</b> · {fmt(p.day, { dateStyle: "short" })}
                <p>
                  {p.sample} {p.sample === 1 ? "comentário" : "comentários"} em
                  redes sociais
                  {p.ai_assisted
                    ? " · IA e revisão humana"
                    : p.ai_assisted === false
                      ? " · Revisão manual"
                      : ""}
                </p>
                {overview([p]).map((m) => (
                  <div key={m.code}>
                    {m.total} × {m.text}
                  </div>
                ))}
                {p.url && (
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                  >
                    Abrir postagem ↗
                  </a>
                )}
              </article>
            ))}
            <p>Os relatos das redes sociais não entram na nota da MOVVA.</p>
            <a href="/termos#opinioes" target="_blank" rel="noopener">
              Como funciona
            </a>
          </details>
        </>
      ) : (
        !note && <p>Ainda não há comentários suficientes para um resumo.</p>
      )}
    </section>
  );
}
