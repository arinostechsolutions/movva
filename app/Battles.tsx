"use client";
import { useEffect, useState } from "react";
import { Swords, ChevronRight, Check } from "lucide-react";

type Call = (action: string, data?: Record<string, unknown>) => Promise<any>;
type Team = { id: string; name: string; city?: string; captain?: boolean };
type Match = {
  id: string;
  title: string;
  metric: "days"|"distance";
  days: number;
  side: number;
  owner: boolean;
  captain: boolean;
  home: string;
  away: string;
  invite: string;
  support: string;
  waiting: boolean;
  sponsor: string;
  banner: string;
  starts: string;
  ends: string;
  first: string;
  second: string;
  m1: number;
  m2: number;
  n1: number;
  n2: number;
};
const km = (m: number) =>
  (m / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 3 }) + " km";
const when = (ms: number) =>
  new Date(ms).toLocaleString("pt-BR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
function CopyCode({ value, label }: { value: string; label: string }) {
  const [copied, set] = useState(false);
  return (
    <div>
      <small>{label}</small>
      <input
        aria-label={label}
        readOnly
        value={value}
        onFocus={(e) => e.target.select()}
      />
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            set(true);
          } catch {
            set(false);
          }
        }}
      >
        {copied ? (
          <>
            <Check size={16} /> Copiado
          </>
        ) : (
          "Copiar código"
        )}
      </button>
    </div>
  );
}
export function Battles({ call }: { call: Call }) {
  const [open, toggle] = useState(false),
    [busy, lock] = useState(false),
    [err, say] = useState(""),
    [rev, load] = useState(0);
  const [items, list] = useState<Match[]>([]),
    [mine, teams] = useState<Team[]>([]),
    [targets, found] = useState<Team[]>([]);
  const [mode, set] = useState("list"),
    [key, enter] = useState(""),
    [selected, select] = useState(""),
    [home, pick] = useState(""),
    [away, target] = useState("");
  const [title, name] = useState(""),
    [metric,setMetric]=useState("days"),
    [days, length] = useState(7),
    [sponsored, sponsor] = useState(false),
    [search, query] = useState("");
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!open) return;
    let live = true;
    async function update() {
      try {
        const data = await call("battleList", key ? { code: key } : {});
        if (!live) return;
        list(data.items);
        teams(data.mine);
        tick(Date.now());
        if (key && !data.items.length) say("Convite expirado ou já utilizado.");
      } catch {
        if (live) say("Não foi possível atualizar. Tente novamente.");
      }
    }
    void update();
    const refresh = () => {
      if (!document.hidden) void update();
    };
    const timer = setInterval(refresh, 60000);
    window.addEventListener("battleUpdated", refresh);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("battleUpdated", refresh);
    };
  }, [call, open, rev, key]);
  function reset(id = "") {
    select(id);
    set("list");
    enter("");
    list([]);
    load((n) => n + 1);
    say("");
  }
  async function act(op: string, data: Record<string, unknown>) {
    lock(true);
    say("");
    try {
      const result = await call(op, data);
      if (op === "battleTeams") {
        found(result.teams);
        if (!result.teams.length) say("Nenhuma equipe encontrada.");
        return;
      }
      reset(result.id || "");
      window.dispatchEvent(new Event("battleSync"));
    } catch (e) {
      say(e instanceof Error ? e.message : "Confira os dados.");
    } finally {
      lock(false);
    }
  }
  const notice = (
    <small>
      Ao participar, você autoriza o envio de início, fim e distância das
      atividades da batalha. O placar mostra seu primeiro nome e resultado ou a
      média da equipe. Sem mapa ou batimentos. Use o app para sincronizar.
    </small>
  );
  const [codeInput, nameCode] = useState("");
  const b = key ? items[0] : items.find((x) => x.id === selected);
  function status(x: Match) {
    if (!x.starts)
      return x.waiting ? "Aguardando parceiro" : "Convite aberto · 48 h";
    if (now < Date.parse(x.starts))
      return "Largada em " + when(Date.parse(x.starts));
    if (now < Date.parse(x.ends)) return "Até " + when(Date.parse(x.ends));
    if (now < Date.parse(x.ends) + 86400000)
      return "Apuração · aguardando sincronização";
    return x.m1 === x.m2
      ? "Empate"
      : "Vitória de " + (x.m1 > x.m2 ? x.first : x.second);
  }
  return (
    <section className="mvBattle">
      <button
        className="battleHead"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <Swords size={20} />
        Batalhas
        <ChevronRight size={18} />
      </button>
      {open && (
        <fieldset disabled={busy}>
          {mode === "list" && !selected ? (
            <>
              <div className="battlePair">
                <button
                  className="battleGo"
                  onClick={() => {
                    say("");
                    set("create");
                  }}
                >
                  Criar batalha
                </button>
                <button
                  onClick={() => {
                    say("");
                    set("code");
                  }}
                >
                  Tenho um código
                </button>
              </div>
              {!items.length && (
                <small>Desafie um atleta ou outra equipe por distância.</small>
              )}
              {items.map((x) => (
                <button
                  key={x.id}
                  className="battleItem"
                  onClick={() => select(x.id)}
                >
                  <strong>{x.title}</strong>
                  <small>
                    {x.first} × {x.second} · {status(x)}
                  </small>
                </button>
              ))}
              <button onClick={() => reset()}>Atualizar</button>
            </>
          ) : (
            <button onClick={() => reset()}>‹ Todas as batalhas</button>
          )}
          {mode === "create" && (
            <>
              <input
                placeholder="Nome da batalha"
                aria-label="Nome da batalha"
                maxLength={64}
                value={title}
                onChange={(e) => name(e.target.value)}
              />
              <select
                aria-label="Modalidade"
                value={home}
                onChange={(e) => {
                  pick(e.target.value);
                  target("");
                }}
              >
                <option value="">Individual · 1 × 1</option>
                {mine
                  .filter((t) => t.captain)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      Equipe · {t.name}
                    </option>
                  ))}
              </select>
              {!mine.some((t) => t.captain) && (
                <small>Somente responsáveis podem desafiar outra equipe.</small>
              )}
              {home && (
                <>
                  <input
                    placeholder="Nome da equipe rival"
                    value={search}
                    onChange={(e) => {
                      query(e.target.value);
                      target("");
                      found([]);
                    }}
                  />
                  <button
                    disabled={search.trim().length < 2}
                    onClick={() => act("battleTeams", { search })}
                  >
                    Buscar equipe
                  </button>
                  {targets
                    .filter((t) => t.id !== home)
                    .map((t) => (
                      <button
                        key={t.id}
                        aria-pressed={t.id === away}
                        onClick={() => target(t.id)}
                      >
                        {t.name} · {t.city}
                      </button>
                    ))}
                </>
              )}
              <div className="battlePair">
                {["days","distance"].map(m=><button key={m} aria-pressed={metric===m} onClick={()=>setMetric(m)}>{m==="days"?"Dias ativos":"Distância"}</button>)}
              </div>
              <small>{metric==="days"?"Caminhe ou corra 5 min por dia. Cada dia vale um ponto. Equipes competem pela média.":"Só corridas contam."}</small>
              <div className="battlePair">
                {[3, 7, 14].map((n) => (
                  <button
                    key={n}
                    aria-pressed={days === n}
                    onClick={() => length(n)}
                  >
                    {n} dias
                  </button>
                ))}
              </div>
              <button
                aria-pressed={sponsored}
                onClick={() => sponsor(!sponsored)}
              >
                {sponsored
                  ? "Com patrocínio ✓"
                  : "Sem patrocínio · adicionar parceiro"}
              </button>
              {sponsored && (
                <small>
                  Envie o código de patrocínio ao parceiro. Ele deve vincular o
                  banner antes do aceite.
                </small>
              )}
              <small>
                {home
                  ? "Após o aceite, as equipes têm 24 h para se inscrever. Vence a maior média por inscrito."
                  : "Envie o código ao rival. A batalha começa no aceite e vence a maior distância."}
              </small>
              {notice}
              <button
                className="battleGo"
                disabled={title.trim().length < 3 || (!!home && !away)}
                onClick={() =>
                  act("battleCreate", {
                    title,
                    home: home || null,
                    away: home ? away : null,
                    metric,sponsored,
                    days,
                  })
                }
              >
                Criar e participar
              </button>
            </>
          )}
          {mode === "code" && (
            <>
              <input
                placeholder="Código do convite"
                onChange={(e) => nameCode(e.target.value)}
                value={codeInput}
              />
              <button
                disabled={!/^[a-f0-9]{32}$/i.test(codeInput.trim())}
                onClick={() => {
                  say("");
                  list([]);
                  enter(codeInput.trim());
                  set("list");
                  select("preview");
                  load((n) => n + 1);
                }}
              >
                Ver convite
              </button>
            </>
          )}
          {b && (
            <>
              {b.banner && (
                <>
                  <img src={b.banner} alt={b.sponsor} />
                  <small>Patrocínio de {b.sponsor}</small>
                </>
              )}
              <strong>{b.title}</strong>
              <small>
                {b.metric==="days"?"Dias ativos":"Distância"} · {b.days} dias · {status(b)}
              </small>
              {([1, 2] as const).map((i) => {
                const meters = i === 1 ? b.m1 : b.m2,
                  team = i === 1 ? b.home : b.away;
                return (
                  <div key={i}>
                    <div className="battlePair">
                      <b>{i === 1 ? b.first : b.second}</b>
                      <span>{b.metric==="days"?(meters/1000).toLocaleString("pt-BR")+" d":km(meters)}</span>
                    </div>
                    <progress value={meters} max={Math.max(1, b.m1, b.m2)} />
                    {team && (
                      <small>
                        {i === 1 ? b.n1 : b.n2} inscritos · média por atleta
                      </small>
                    )}
                    {!b.side &&
                      team &&
                      Date.parse(b.starts) > now &&
                      mine.some((t) => t.id === team) && (
                        <button
                          onClick={() =>
                            act("battleJoin", { id: b.id, side: i })
                          }
                        >
                          Participar por {i === 1 ? b.first : b.second}
                        </button>
                      )}
                  </div>
                );
              })}
              <small>
                {b.home
                  ? "Inscrições até a largada. Cada responsável já participa."
                  : "Começa quando o convite é aceito."}{" "}
                {b.metric==="days"?"Caminhada ou corrida de 5 min. Um ponto por dia de início (Brasília), até a duração da batalha.":"Valem corridas completas dentro do período."} Sincronize até 24 h
                após o fim.
              </small>
              {b.support && (
                <CopyCode
                  value={b.support}
                  label="Código exclusivo do parceiro"
                />
              )}
              {b.invite && !b.waiting && (
                <CopyCode
                  value={b.invite}
                  label="Convite individual · envie somente ao rival"
                />
              )}
              {!b.side && notice}
              {!b.starts && !b.owner && !b.waiting && (b.captain || key) && (
                <button
                  className="battleGo"
                  onClick={() =>
                    act("battleAccept", key ? { code: key } : { id: b.id })
                  }
                >
                  Aceitar e participar
                </button>
              )}
              {!b.starts && (b.owner || b.captain) && (
                <button onClick={() => act("battleCancel", { id: b.id })}>
                  {b.owner ? "Cancelar convite" : "Recusar batalha"}
                </button>
              )}
            </>
          )}
          {err && <small role="alert">{err}</small>}
        </fieldset>
      )}
    </section>
  );
}
