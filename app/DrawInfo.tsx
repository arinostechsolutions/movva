import { Ticket } from "lucide-react";
import { fmt, Slot, placements, ticketLabel } from "../lib/shared";
import { clockRJ } from "../lib/races";
export function DrawInfo({
  slot: s,
  personal = false,
}: {
  slot: Slot;
  personal?: boolean;
}) {
  const g = s.giveaway,
    tickets = s.outcome ? placements(s.outcome, g) : [],
    won = tickets.find((w) => w.ticket === s.ticket);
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
          {g.prizes && g.prizes.length > 1 ? (
            <div className="drawPrizes">
              {g.prizes.map((prize, i) => (
                <div key={i}>
                  <b>{i + 1}º lugar</b> · {prize}
                </div>
              ))}
              {g.prizes.length < (g.winnerCount ?? 1) && (
                <div>Demais lugares · {g.prize}</div>
              )}
            </div>
          ) : (
            <strong>{g.prize}</strong>
          )}
          {g.prizes && (g.winnerCount ?? 1) > 1 && (
            <span>
              Apuração do último ao primeiro lugar. Se houver menos inscritos,
              valem os primeiros lugares.
            </span>
          )}
          {g.deadline && (
            <span>
              Encerramento em {fmt(g.deadline, { dateStyle: "short" })} às{" "}
              {g.deadline.slice(11)} (Brasília).
            </span>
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
            ? "Você ganhou o " + won.rank + "º lugar! " + won.prize
            : tickets.length === 1
              ? "Número sorteado"
              : "Números sorteados"}{" "}
          ·{" "}
          {tickets
            .map((w) => w.rank + "º · " + ticketLabel(w.ticket))
            .join(" · ")}
        </strong>
      )}
      {personal && s.eligible && closed && !s.outcome && (
        <span>Aguardando apuração.</span>
      )}
    </div>
  );
}
