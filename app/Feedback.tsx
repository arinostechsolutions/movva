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
export function Topics({
  items,
}: {
  items: { type: string; topic: string }[];
}) {
  return (
    <>
      {["Positivo", "Negativo"].map((type, i) => {
        const names = [
          ...new Set(
            items
              .filter((r) => r.type === type)
              .map((r) => r.topic)
              .filter(Boolean),
          ),
        ];
        return names.length ? (
          <p key={type} className="reportLine">
            <strong>{i ? "Atenção" : "Elogios"}</strong>{" "}
            {names.slice(0, 3).join(" · ")}
          </p>
        ) : null;
      })}
    </>
  );
}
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
  if (!items.length && !text && !evidence?.summary) return null;
  const groups = new Map<string, typeof items>();
  for (const r of items) {
    const topic = r.topic || r.type;
    const group = groups.get(topic);
    if (group) group.push(r);
    else groups.set(topic, [r]);
  }
  const highlights = ["Positivo", "Negativo"]
    .map((t) => items.find((r) => r.type === t)?.text)
    .filter(Boolean)
    .join(" ");
  const note = evidence?.summary || highlights || items[0]?.text;
  return (
    <section className="feedback">
      <h3>Relatos de participantes</h3>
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
          {evidence.scope !== "organizer" && <Topics items={items} />}
          {evidence.scope !== "organizer" && <p className="takeaway">{note}</p>}
          <details>
            <summary data-metric="feedback">Ver análise detalhada</summary>
            <p>
              {evidence.title} · {fmt(evidence.day, { dateStyle: "short" })}
            </p>
            {evidence.scope === "organizer" && <p>{note}</p>}
            <p>
              Relatos sem verificação independente. Uma pessoa pode citar vários
              pontos. Esses relatos não entram na nota da MOVVA.
            </p>
            {Array.from(groups, ([topic, reports]) => (
              <details className="reportTopic" key={topic}>
                <summary>{topic}</summary>
                {reports.map((r, i) => (
                  <article key={i}>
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
                      <span>{r.origin || "Relato recebido"}</span>
                    )}
                  </article>
                ))}
              </details>
            ))}
          </details>
        </>
      )}
      {text ? (
        <>
          {!note && <p className="takeaway">{text}</p>}
          <details>
            <summary>Ver fontes e detalhes</summary>
            {note && <p>{text}</p>}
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
