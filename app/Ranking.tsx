"use client";
export type { Metric };
import { useState, useEffect } from "react";
const labels = {
  commitment: "Compromisso",
  days: "Constância",
  distance: "Distância",
  pace: "Ritmo",
  growth: "Evolução",
  streak: "Sequência",
};
type Metric = keyof typeof labels;
const help = {
  commitment: "Percentual da meta de dias nesta semana, até 100%.",
  days: "Dias diferentes com pelo menos uma atividade de 5 min.",
  distance: "Quilômetros registrados no período.",
  pace: "Melhor ritmo médio em uma atividade de pelo menos 1 km.",
  growth:
    "Variação da distância em relação aos mesmos dias da semana passada. Requer dados nas duas semanas.",
  streak:
    "Semanas seguidas com atividade, incluindo a semana passada se a atual ainda estiver em aberto.",
};
type Entry = {
  photo?: string;
  pos: number;
  name: string;
  score: number;
  meters: number;
  days: number;
  streak: number;
  mine: boolean;
};
type Data = { items: Entry[]; goal: number | null; more: boolean };
const km = (n: number) =>
  (n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " km";
function value(m: Metric, r: Entry) {
  const seconds = Math.round(-r.score);
  switch (m) {
    case "pace":
      return (
        Math.floor(seconds / 60) +
        ":" +
        String(seconds % 60).padStart(2, "0") +
        "/km"
      );
    case "days":
      return r.days + (r.days === 1 ? " dia" : " dias");
    case "distance":
      return km(r.meters);
    case "streak":
      return r.streak + " sem.";
    default:
      return (
        (m === "growth" && r.score > 0 ? "+" : "") +
        r.score.toLocaleString("pt-BR") +
        "%"
      );
  }
}
export function Ranking({
  id,
  owner,
  initial,
  call,
}: {
  id: string;
  owner: boolean;
  initial: Metric;
  call: (op: string, fields: Record<string, unknown>) => Promise<any>;
}) {
  const [metric, choose] = useState<Metric>(initial || "commitment"),
    [period, range] = useState("week"),
    [type, kind] = useState("all"),
    [page, go] = useState(0);
  const [data, set] = useState<Data>(),
    [rev, reload] = useState(0),
    [goal, target] = useState(3),
    [busy, lock] = useState(false),
    [msg, say] = useState("");
  const fixed = ["commitment", "growth", "streak"].includes(metric);
  const filter = metric === "commitment" ? "week" : fixed ? "all" : period;
  useEffect(() => {
    const refresh = () => reload((x) => x + 1);
    window.addEventListener("battleUpdated", refresh);
    return () => window.removeEventListener("battleUpdated", refresh);
  }, []);
  useEffect(() => {
    let live = true;
    set(undefined);
    call("teamRank", { id, metric, type, period: filter, page })
      .then((d) => {
        if (live) set(d);
      })
      .catch(() => {
        if (live) say("Não foi possível carregar o ranking.");
      });
    return () => {
      live = false;
    };
  }, [id, metric, type, filter, page, rev, call]);
  async function act(op: string, fields: object) {
    lock(true);
    say("");
    try {
      await call(op, { id, ...fields });
      say(
        op === "teamRankDefault"
          ? "Destaque salvo."
          : "Participação atualizada.",
      );
      reload((x) => x + 1);
      window.dispatchEvent(new Event("battleSync"));
    } catch {
      say("Não foi possível salvar. Tente novamente.");
    } finally {
      lock(false);
    }
  }
  const podium = data?.items.filter((r) => r.pos <= 3) || [];
  const me = data?.items.find((r) => r.mine);
  const rest = data?.items.filter(
    (r) => r.pos >= 4 + page * 10 && r.pos < 14 + page * 10,
  );
  return (
    <section className="mvRank">
      <div className="rkHeading">
        <strong>Ranking interno</strong>
        <select
          aria-label="Classificação"
          value={metric}
          onChange={(e) => {
            go(0);
            choose(e.target.value as Metric);
          }}
        >
          {Object.entries(labels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="rkFilters">
        <select
          aria-label="Atividade"
          value={type}
          onChange={(e) => {
            go(0);
            kind(e.target.value);
          }}
        >
          <option value="all">Todas</option>
          <option value="run">Corrida</option>
          <option value="walk">Caminhada</option>
        </select>
        {!fixed && (
          <select
            aria-label="Período"
            value={period}
            onChange={(e) => {
              go(0);
              range(e.target.value);
            }}
          >
            <option value="week">Semana</option>
            <option value="month">Mês</option>
            <option value="all">Geral</option>
          </select>
        )}
        {owner && (
          <button
            disabled={busy}
            onClick={() => act("teamRankDefault", { metric })}
          >
            Destacar
          </button>
        )}
      </div>
      <p>{help[metric]}</p>
      {data ? (
        <>
          {podium.length ? (
            <div className="rkPodium">
              {podium.map((r) => (
                <div key={r.pos} className={"rkPlace rk" + r.pos}>
                  <span>
                    {r.photo ? (
                      <img src={r.photo} alt="" />
                    ) : (
                      r.name.slice(0, 1).toUpperCase()
                    )}
                    <i>{r.pos}</i>
                  </span>
                  <b>{r.name}</b>
                  <strong>{value(metric, r)}</strong>
                  <small>
                    {metric !== "distance" && km(r.meters)}{" "}
                    {metric !== "streak" && "· " + r.streak + " sem."}
                  </small>
                </div>
              ))}
            </div>
          ) : (
            <p>
              O pódio aparece quando houver atividades válidas para este filtro.
            </p>
          )}
          {me && (
            <div className="rkSelf">
              Você em {me.pos}º · {value(metric, me)}
            </div>
          )}
          {rest?.map((r) => (
            <div className="rkRow" key={r.pos}>
              <b>{r.pos}º</b>
              <div>
                {r.name}
                <small>
                  {km(r.meters)} · {r.streak} sem.
                </small>
              </div>
              <strong>{value(metric, r)}</strong>
            </div>
          ))}
          <div className="rkFilters">
            {page > 0 && <button onClick={() => go(page - 1)}>Anterior</button>}
            {data.more && (
              <button onClick={() => go(page + 1)}>Mais atletas</button>
            )}
          </div>
          <details>
            <summary>O que é streak?</summary>
            <p>
              É sua sequência de semanas com ao menos uma corrida ou caminhada
              de 5 minutos. A semana começa na segunda, pelo horário de
              Brasília. Uma semana inteira sem registro reinicia a contagem.
            </p>
            <p>
              Os km seguem o filtro escolhido. A sequência sempre considera o
              histórico da modalidade. Empates usam a ordem fixa das contas.
            </p>
          </details>
          {data.goal ? (
            <details>
              <summary>Minha meta · {data.goal} dias por semana</summary>
              <p>
                Sair apaga seus registros deste ranking. Você poderá voltar com
                uma nova meta.
              </p>
              <button
                disabled={busy}
                onClick={() => {
                  if (confirm("Apagar seus resultados nesta comunidade?"))
                    act("teamRankExit", {});
                }}
              >
                Sair do ranking
              </button>
            </details>
          ) : (
            <>
              <p>
                Ao entrar, o app envia tipo, horários, duração e distância dos
                próximos treinos de 5 min ou mais. Só membros veem seu primeiro
                nome e resultados. Sem localização. Sua meta fica fixa enquanto
                participar.
              </p>
              <div className="rkFilters">
                <select
                  aria-label="Meta semanal"
                  value={goal}
                  onChange={(e) => target(Number(e.target.value))}
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "dia" : "dias"}/semana
                    </option>
                  ))}
                </select>
                <button
                  className="rkEnter"
                  disabled={busy}
                  onClick={() => act("teamRankJoin", { goal })}
                >
                  Entrar no ranking
                </button>
              </div>
            </>
          )}
        </>
      ) : msg ? (
        <button onClick={() => reload((x) => x + 1)}>Tentar novamente</button>
      ) : (
        <p>Carregando ranking…</p>
      )}
      <small role="status">{msg}</small>
    </section>
  );
}
