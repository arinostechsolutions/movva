import { useEffect, useState } from "react";
import { stateName } from "../../lib/event-place";
import { api } from "../../lib/shared";

type Row = { uf: string; city: string; athletes: number; recent: number; races: number };
type Report = { accounts: number; informed: number; rows: Row[] };
const n = (v: number) => v.toLocaleString("pt-BR");
const people = (v: number) => n(v) + (v === 1 ? " atleta" : " atletas");

// Onde estão os atletas: base para procurar parceiros em cada cidade.
export default function Cities() {
  const [data, set] = useState<Report>(),
    [fail, failed] = useState(false),
    [uf, pick] = useState(""),
    [full, more] = useState(false);
  useEffect(() => {
    api("cityReport").then(set, () => failed(true));
  }, []);
  if (fail) return <p role="alert">Não foi possível abrir os atletas por cidade.</p>;
  if (!data) return <p role="status">Consultando cidades…</p>;
  const states = [...data.rows.reduce((m, r) => m.set(r.uf, (m.get(r.uf) ?? 0) + r.athletes), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const rows = data.rows.filter((r) => !uf || r.uf === uf);
  return (
    <div className="deskBox">
      <h3>Atletas por cidade</h3>
      <p>
        {n(data.informed)} de {n(data.accounts)} contas informaram a cidade, em {n(states.length)} {states.length === 1 ? "estado" : "estados"} e {n(data.rows.length)} {data.rows.length === 1 ? "cidade" : "cidades"}.
      </p>
      {!!states.length && (
        <label>
          Estado{" "}
          <select value={uf} onChange={(e) => { pick(e.target.value); more(false); }}>
            <option value="">Todos</option>
            {states.map(([k, total]) => <option key={k} value={k}>{stateName(k)} · {n(total)}</option>)}
          </select>
        </label>
      )}
      {rows.slice(0, full ? undefined : 10).map((r, i) => (
        <div className="deskEvent" key={r.uf + r.city}>
          <span>{String(i + 1).padStart(2, "0")}</span>
          <b>{r.city} ({r.uf})</b>
          <span>{r.recent ? "+" + n(r.recent) + " em 30 dias" : "Sem novas contas em 30 dias"} · {n(r.races)} {r.races === 1 ? "prova futura" : "provas futuras"}</span>
          <strong>{people(r.athletes)}</strong>
        </div>
      ))}
      {rows.length > 10 && <button onClick={() => more(!full)}>{full ? "Ver menos" : `Ver todas (${rows.length})`}</button>}
    </div>
  );
}
