import { useState } from "react";
import { createPortal } from "react-dom";
import { ChartNoAxesColumn, Printer } from "lucide-react";
import { api } from "../../lib/shared";
import type { ImpactReport } from "../../lib/community-types";
import { DateField } from "../Calendar";
import type { Team } from "./Directory";

const br = (day: string) => day.split("-").reverse().join("/");

function Sheet({ team, data }: { team: Team; data: ImpactReport }) {
  return (
    <article className="impactSheet">
      <small>MOVVA COMUNIDADES · IMPACTO SOCIAL</small>
      <h2>{team.name}</h2>
      <p>
        {[team.institution, team.kind, team.city].filter(Boolean).join(" · ")}
      </p>
      <strong>
        {br(data.from)} a {br(data.until)}
      </strong>
      <dl>
        {[
          [data.meetings, "Encontros com presença"],
          [data.attendees, "Pessoas únicas"],
          [data.visits, "Check-ins"],
          [data.returning, "Pessoas que voltaram"],
        ].map(([v, k]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p>
        Uma pessoa conta uma vez por encontro. Quem fez check-in em dois ou mais
        encontros no período conta como recorrente.
      </p>
      <h3>Encontros e ações</h3>
      {!data.sessions.length && (
        <p>Sem presenças ou resultados registrados neste período.</p>
      )}
      {data.sessions.map((s, i) => (
        <section key={i}>
          <b>{s.activity}</b>
          <p>
            {s.date} · {s.place} · {s.visits}{" "}
            {s.visits === 1 ? "presença" : "presenças"}
          </p>
          {s.outcome && (
            <p>
              <strong>Resultado declarado pela organização</strong>
              <br />
              {s.outcome}
            </p>
          )}
        </section>
      ))}
      <small>
        Fonte MOVVA · Horário de Brasília. Check-ins registrados no app.
        Resultados informados pela comunidade, sem verificação independente.
      </small>
    </article>
  );
}
export default function Impact({ team, today }: { team: Team; today: string }) {
  const [data, set] = useState<ImpactReport>();
  const [error, say] = useState("");
  const [busy, wait] = useState(false);
  return (
    <details className="teamRun">
      <summary>
        <ChartNoAxesColumn size={18} /> Relatório de impacto social
      </summary>
      <form
        onChange={() => set(undefined)}
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          say("");
          set(undefined);
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          try {
            set(await api("teamImpact", { id: team.id, ...fields }));
          } catch (err) {
            say((err as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        <p>
          Escolha até 366 dias. O relatório é agregado e não lista os
          participantes.
        </p>
        <fieldset disabled={busy}>
          <DateField
            label="De"
            name="from"
            defaultValue={today.slice(0, 8) + "01"}
            max={today}
            required
          />
          <DateField
            label="Até"
            name="until"
            defaultValue={today}
            max={today}
            required
          />
          <button className="teamAdd" type="submit">
            Gerar relatório
          </button>
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <button onClick={() => window.print()}>
            <Printer size={16} /> Imprimir ou salvar PDF
          </button>
          <Sheet team={team} data={data} />
          {createPortal(
            <div className="impactPrint">
              <Sheet team={team} data={data} />
            </div>,
            document.body,
          )}
        </>
      )}
    </details>
  );
}
