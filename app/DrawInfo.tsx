import { Ticket } from "lucide-react";
import { fmt, Slot, ticketsOf, ticketLabel } from "../lib/shared";
import { clockRJ } from "../lib/races";
export function DrawInfo({
  slot: s,
  personal = false,
}: {
  slot: Slot;
  personal?: boolean;
}) {
  const g = s.giveaway,
    tickets = s.outcome ? ticketsOf(s.outcome) : [],
    won = s.ticket != null && tickets.includes(s.ticket);
  const closed = s.outcome || (g?.deadline && clockRJ() >= g.deadline);
  if (!g && (!personal || s.ticket == null)) return null;
  return (
    <div className="drawInfo">
      {g && (
        <>
          <b className="row">
            <Ticket size={19} /> Sorteio ·{" "}
            {(g.winnerCount ?? 1) === 1
              ? "1 ganhador"
              : g.winnerCount + " ganhadores"}
          </b>
          <strong>{g.prize}</strong>
          {g.deadline && g.extraction && (
            <>
              <span>
                Participe antes de {fmt(g.deadline, { dateStyle: "short" })} às{" "}
                {g.deadline.slice(11)} (Brasília). Extração da Federal em{" "}
                {fmt(g.extraction, { dateStyle: "short" })}.
              </span>
              <a href={g.rules} target="_blank" rel="noreferrer">
                Regulamento · {g.certificate}
              </a>
              {s.federal && (
                <a href={s.federal.source} target="_blank" rel="noreferrer">
                  Concurso {s.federal.contest} · 1º prêmio {s.federal.number}
                </a>
              )}
            </>
          )}
        </>
      )}
      {personal && s.ticket != null && (
        <b>Seu número · {ticketLabel(s.ticket)}</b>
      )}
      {personal && g && (s.code || s.ticket != null) && !s.eligible && (
        <span>Esta adesão não entrou no sorteio.</span>
      )}
      {personal && g && closed && !s.code && s.ticket == null && (
        <span>
          Sorteio encerrado.{s.benefit && " A adesão ainda libera o cupom."}
        </span>
      )}
      {personal && s.outcome && (
        <strong>
          {won
            ? "Seu número foi sorteado! Confira o regulamento."
            : tickets.length === 1
              ? "Número sorteado"
              : "Números sorteados"}{" "}
          · {tickets.map(ticketLabel).join(" · ")}
        </strong>
      )}
      {personal && s.eligible && closed && !s.outcome && (
        <span>Aguardando apuração.</span>
      )}
    </div>
  );
}
