import { useEffect, useState } from "react";
import { api } from "../../lib/shared";

type Row = { name: string; username: string; uf: string | null; city: string | null; ambassador: boolean; total: number; recent: number };
type Report = { accounts: number; invited: number; rows: Row[] };
const n = (v: number) => v.toLocaleString("pt-BR");

// Quem mais trouxe pessoas, embaixador ou não.
export default function Invites() {
  const [data, set] = useState<Report>(),
    [fail, failed] = useState(false),
    [full, more] = useState(false);
  useEffect(() => {
    api("inviteReport").then(set, () => failed(true));
  }, []);
  if (fail) return <p role="alert">Não foi possível abrir o ranking de convites.</p>;
  if (!data) return <p role="status">Consultando convites…</p>;
  return (
    <div className="deskBox">
      <h3>Quem mais convidou</h3>
      <p>{n(data.invited)} de {n(data.accounts)} contas vieram por convite de alguém.</p>
      {data.rows.slice(0, full ? undefined : 10).map((r, i) => (
        <div className="deskEvent" key={r.username}>
          <span>{String(i + 1).padStart(2, "0")}</span>
          <b>{r.name} · @{r.username}</b>
          <span>{[r.ambassador && "Embaixador", r.city ? `${r.city} (${r.uf})` : "Cidade não informada", r.recent ? `+${n(r.recent)} em 30 dias` : ""].filter(Boolean).join(" · ")}</span>
          <strong>{n(r.total)} {r.total === 1 ? "cadastro" : "cadastros"}</strong>
        </div>
      ))}
      {!data.rows.length && <p>Ninguém se cadastrou por convite ainda.</p>}
      {data.rows.length > 10 && <button onClick={() => more(!full)}>{full ? "Ver menos" : `Ver todos (${data.rows.length})`}</button>}
    </div>
  );
}
