import ShareChallenge from "../ShareChallenge";
import { channels } from "../../lib/channels";
import type { Slot } from "../../lib/shared";

const sum = (
  rows: NonNullable<Slot["links"]>,
  k: "visits" | "taps" | "joins",
) => rows.reduce((n, r) => n + r[k], 0);

export function LinkPanel({ slot }: { slot: Slot }) {
  const rows = slot.links ?? [];
  const visits = sum(rows, "visits"),
    joins = sum(rows, "joins");
  return (
    <section className="linkPanel">
      <h3>Link de divulgação</h3>
      <p>
        Quem abre o link vai direto para a inscrição neste desafio. Use no
        Status do WhatsApp, nos Stories e nas mensagens.
      </p>
      {slot.status === "approved" && (
        <ShareChallenge
          id={slot.id}
          title={slot.title}
          via="parceiro"
          showLink
        />
      )}
      <div className="metrics">
        {[
          [visits, "Aberturas"],
          [sum(rows, "taps"), "Toques em participar"],
          [joins, "Inscrições pelo link"],
        ].map(([v, t]) => (
          <div key={t}>
            <strong>{v}</strong>
            {t}
          </div>
        ))}
      </div>
      {visits > 0 && (
        <>
          <p>
            <b>
              {(Math.min(1, joins / visits) * 100).toLocaleString("pt-BR", {
                maximumFractionDigits: 1,
              })}
              %
            </b>{" "}
            das aberturas viraram inscrição.
          </p>
          <table className="linkTable">
            <thead>
              <tr>
                <th>Origem</th>
                <th>Aberturas</th>
                <th>Inscrições</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.via}>
                  <td>{channels[r.via]}</td>
                  <td>{r.visits}</td>
                  <td>{r.joins}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p className="fine">
        São totais, sem identificar quem abriu. A prévia automática do WhatsApp
        não conta como abertura.
      </p>
    </section>
  );
}
