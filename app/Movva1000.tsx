import { Invite } from "./Agenda";
import { milestone } from "../lib/movvers";
import type { Plan } from "../lib/planner";
import "./movvers.css";

export default function Movva1000({
  total,
  plan,
  join,
  founder,
}: {
  total: number;
  plan?: Plan;
  join: () => void;
  founder?: boolean;
}) {
  const next = milestone(total);
  return (
    <details className="movvers">
      <summary>
        <span>
          MOVVA <em>1000</em>
        </span>
        <span>{total.toLocaleString("pt-BR")} Movvers</span>
        <progress
          max={1000}
          value={Math.min(total, 1000)}
          aria-label="Contas na MOVVA rumo a mil"
        />
      </summary>
      <p>
        {total >= 1000
          ? "Chegamos a mil Movvers!"
          : "Faltam " +
            (next - total) +
            " para o marco de " +
            next.toLocaleString("pt-BR") +
            " pessoas."}{" "}
        Convide alguém para descobrir as corridas e equipes da região.
      </p>
      {plan ? (
        <Invite plan={plan} />
      ) : (
        <>
          {founder && (
            <p>Crie sua conta grátis e receba o selo de membro fundador.</p>
          )}
          <button className="moreRadar" onClick={join}>
            Fazer parte da MOVVA
          </button>
        </>
      )}
    </details>
  );
}
