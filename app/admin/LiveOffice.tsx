import { useEffect, useState } from "react";
import { Campus, labels, rooms, transitions, type Seat } from "./Campus";
import "./campus.css";

function local(date: string) {
  return new Date(date).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function LiveOffice({ paused }: { paused: boolean }) {
  const [data, set] = useState<{ seats: Seat[]; at: string }>();
  const [selected, pick] = useState(0),
    [offline, lost] = useState(false),
    [still, freeze] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>,
      current: AbortController | undefined;
    async function refresh() {
      clearTimeout(timer);
      current?.abort();
      if (document.hidden) return;
      const request = (current = new AbortController());
      const limit = setTimeout(() => request.abort(), 8000);
      try {
        const response = await fetch("/api/movva", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "officeActivity" }),
          signal: request.signal,
        });
        if (!response.ok) throw Error();
        const { seats } = await response.json();
        if (current !== request || !Array.isArray(seats)) return;
        const at = new Date().toISOString();
        set((previous) => ({ seats: transitions(seats, previous?.seats), at }));
        lost(false);
      } catch {
        if (current === request) lost(true);
      } finally {
        clearTimeout(limit);
        if (current === request && !document.hidden)
          timer = setTimeout(refresh, 2500);
      }
    }
    function visibility() {
      if (document.hidden) {
        clearTimeout(timer);
        current?.abort();
        current = undefined;
      } else {
        set(undefined);
        void refresh();
      }
    }
    void refresh();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      clearTimeout(timer);
      current?.abort();
      current = undefined;
    };
  }, []);
  const seats = (data?.seats || []).map((x) =>
    offline && x.state === "running" ? { ...x, state: "stale" as const } : x,
  );
  const [id, name, c, about] = rooms[selected],
    chosen = seats.find((s) => s.seat === id);
  const running = seats.filter((x) => x.state === "running");
  return (
    <section
      className={"mvHQ" + (still ? " mvStill" : "")}
      aria-label="Atividade dos agentes"
    >
      <div className="mvBar">
        <b>
          SEDE <i>/</i> ARARUAMA
        </b>
        <span role="status" className={offline ? "mvLost" : ""}>
          {offline
            ? "Conexão interrompida"
            : !data
              ? "Conectando"
              : running.length === 0
                ? "Entre tarefas"
                : running.length === 1
                  ? "1 setor em atividade"
                  : running.length + " setores em atividade"}
        </span>
        <time>{data ? local(data.at).slice(-8) + " RJ" : ""}</time>
        <button onClick={() => freeze(!still)} aria-pressed={still}>
          {still ? "Retomar animação" : "Pausar animação"}
        </button>
      </div>
      <div className="mvScroll">
        <Campus seats={seats} selected={selected} pick={pick} paused={still} />
      </div>
      <div className="mvInspector">
        <div>
          <b style={{ color: c }}>{name}</b> ·{" "}
          {chosen ? labels[chosen.state] : "Sem registro"}
          <p>{about}</p>
        </div>
        <div>
          {chosen ? (
            <>
              <div>Início · {local(chosen.started)}</div>
              <div>
                {chosen.ended
                  ? "Fim · " + local(chosen.ended)
                  : chosen.state === "running"
                    ? "Em curso"
                    : "Sem confirmação de término"}
              </div>
            </>
          ) : (
            "Aguardando a primeira execução registrada."
          )}
        </div>
      </div>
      <p className="mvNote">
        Selecione um personagem para ver a última execução. Atualização a cada
        2,5 s. Os agentes passeiam em espera. O ponto verde indica atividade
        registrada. Fim de ciclo não garante entrega.
        {paused ? " Decisões pausadas. Radar e relatórios continuam." : ""}
      </p>
    </section>
  );
}
