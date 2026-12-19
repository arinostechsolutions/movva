import { useEffect, useState, useRef } from "react";
import { api } from "../../lib/shared";
import type { Territory } from "../../lib/territory";
import { buildCity } from "./cityScene";
import { Building2, LocateFixed, Footprints, Pause, Play } from "lucide-react";
import "./city.css";

export default function City({
  openMap,
  paused,
}: {
  openMap: () => void;
  paused: boolean;
}) {
  const [data, set] = useState<Territory>(),
    [id, pick] = useState(""),
    [msg, say] = useState(""),
    [stop, freeze] = useState(false),
    [cycle, play] = useState(false),
    [phase, show] = useState("Montando a cidade…"),
    [search, filter] = useState("");
  const el = useRef<HTMLDivElement>(null),
    world = useRef<ReturnType<typeof buildCity> | null>(null);
  async function reload(payload?: object) {
    try {
      const result = await api(
        payload ? "territoryEdit" : "territory",
        payload,
      );
      set(result);
      say("");
    } catch (e) {
      say((e as Error).message);
    }
  }
  useEffect(() => {
    void reload();
    const timer = setInterval(() => {
      if (!document.hidden) void reload();
    }, 300000);
    return () => clearInterval(timer);
  }, []);
  const places = (data?.places || [])
    .filter((p) => p.stage !== "Arquivado" && !p.brand)
    .sort(
      (a, b) =>
        Number(!!(b.visit?.profile || b.visit?.phone)) -
          Number(!!(a.visit?.profile || a.visit?.phone)) ||
        Number(!!b.visit) - Number(!!a.visit) ||
        a.name.localeCompare(b.name),
    );
  const selected = places.find((p) => p.id === id) || places[0],
    v = selected?.visit;
  const profile = v?.profile || selected?.study?.instagram;
  const verified = v?.phone && /^22\d{8,9}$/.test(v.phone) ? v.phone : "";
  useEffect(() => {
    if (!data || !selected || !el.current) return;
    try {
      const engine = buildCity(
        el.current,
        data,
        selected,
        paused || stop,
        (id) => {
          play(false);
          pick(id);
        },
        show,
        () => {
          if (cycle) {
            const list = places.filter((p) => p.visit);
            if (list.length)
              pick(list[(list.indexOf(selected) + 1) % list.length].id);
          }
        },
      );
      world.current = engine;
      if (cycle) engine.tour();
      return () => {
        engine.destroy();
        world.current = null;
      };
    } catch {
      show("WebGL indisponível. Use a ficha ou o mapa 2D.");
    }
  }, [data, selected, cycle]);
  useEffect(() => {
    world.current?.pause(
      paused ||
        stop ||
        (!cycle && matchMedia("(prefers-reduced-motion: reduce)").matches),
    );
  }, [stop, paused, data]);
  return (
    <div className="city">
      <div className="cityTools">
        <span>
          <Building2 size={18} /> Araruama · RJ
        </span>
        <button onClick={openMap}>Mapa 2D e sede</button>
        <button
          disabled={paused}
          onClick={() => {
            freeze(false);
            world.current?.tour();
          }}
        >
          <Footprints size={17} />
          Acompanhar visita
        </button>
        <button
          disabled={paused}
          aria-pressed={cycle}
          onClick={() => {
            freeze(false);
            play(!cycle);
          }}
        >
          {cycle ? "Encerrar circuito" : "Circuito automático"}
        </button>
        <button onClick={() => world.current?.center()}>
          <LocateFixed size={17} />
          Loja
        </button>
        <button disabled={paused} onClick={() => freeze(!stop)}>
          {stop ? <Play size={16} /> : <Pause size={16} />}
          {stop ? "Retomar" : "Pausar cena"}
        </button>
      </div>
      <div className="cityGrid">
        <div>
          <div className="model" ref={el} />
          <div className="cityStatus">
            {paused ? "Escritório pausado" : stop ? "Cena pausada" : phase}
          </div>
          <p>
            Arraste para girar, use a roda para aproximar e clique nas lojas.
            Fachadas e deslocamentos ilustrativos. Ruas e lagoa do setor
            selecionado · <a href="https://openfreemap.org/">OpenFreeMap</a> /
            OpenMapTiles /{" "}
            <a href="https://www.openstreetmap.org/copyright">
              © OpenStreetMap
            </a>
            .
          </p>
        </div>
        <div className="file">
          {selected ? (
            <>
              <small>
                {selected.category} · {selected.stage}
              </small>
              <h2>{selected.name}</h2>
              <p>
                {v?.detail ||
                  selected.study?.evidence ||
                  "Ponto comercial do mapa. Atividade e canais ainda precisam de confirmação."}
              </p>
              {v && (
                <p>
                  Análise digital ·{" "}
                  {new Date(v.at).toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}
                </p>
              )}
              {v?.source && (
                <a href={v.source} target="_blank" rel="noreferrer">
                  Consultar fonte comercial ↗
                </a>
              )}
              {selected.study && (
                <a href={selected.study.url} target="_blank" rel="noreferrer">
                  Pesquisa do Claude ↗
                </a>
              )}
              <hr />
              {verified ? (
                <a href={"tel:+55" + verified}>
                  Telefone comercial · (22) {verified.slice(2, -4)}-
                  {verified.slice(-4)}
                </a>
              ) : (
                <p>Telefone sem confirmação</p>
              )}
              {profile ? (
                <a href={profile} target="_blank" rel="noreferrer">
                  Abrir Instagram {v?.network ? "da rede" : "comercial"} para
                  seguir ↗
                </a>
              ) : (
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={
                    "https://www.google.com/search?q=" +
                    encodeURIComponent(
                      selected.name + " Araruama site:instagram.com",
                    )
                  }
                >
                  Procurar Instagram ↗
                </a>
              )}
              {!verified && (
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={
                    "https://www.google.com/search?q=" +
                    encodeURIComponent(
                      selected.name + " Araruama telefone comercial",
                    )
                  }
                >
                  Procurar telefone ↗
                </a>
              )}
              <hr />
              <small>Proposta · Rascunho</small>
              {v ? (
                <>
                  <p>{v.proposal}</p>
                  <button
                    className="copy"
                    onClick={() =>
                      navigator.clipboard.writeText(v.proposal).then(
                        () => say("Proposta copiada."),
                        () => say("Selecione o texto para copiar."),
                      )
                    }
                  >
                    Copiar proposta
                  </button>
                </>
              ) : (
                <p>
                  Aguardando análise. Marque Validar para priorizar esta loja.
                </p>
              )}
              <p>
                Confira a unidade antes de abordar. Nenhum envio automático.
              </p>
              <label>
                Etapa{" "}
                <select
                  value={selected.stage}
                  onChange={(e) =>
                    reload({
                      mode: "stage",
                      id: selected.id,
                      stage: e.target.value,
                    })
                  }
                >
                  {[
                    "Identificado",
                    "Validar",
                    "Proposta",
                    "Em conversa",
                    "Arquivado",
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <p>{data ? "Sem lojas na fila." : "Consultando o escritório…"}</p>
          )}
          <p role="status">{msg}</p>
        </div>
      </div>
      <div className="cityTools">
        <b>
          {places.filter((p) => p.visit).length} analisadas · {places.length}{" "}
          oportunidades
        </b>
        <input
          placeholder="Buscar loja ou segmento"
          value={search}
          onChange={(e) => filter(e.target.value)}
        />
      </div>
      <div className="candidates">
        {places
          .filter((p) =>
            (p.name + " " + p.category)
              .toLowerCase()
              .includes(search.toLowerCase()),
          )
          .map((p) => (
            <button
              key={p.id}
              aria-pressed={p.id === selected?.id}
              onClick={() => {
                play(false);
                pick(p.id);
                say("");
                el.current?.scrollIntoView({ block: "nearest" });
              }}
            >
              {p.name}
              <span>
                {p.category} ·{" "}
                {p.visit?.phone || p.visit?.profile
                  ? "Com canal"
                  : p.visit
                    ? "Analisada"
                    : "Na fila"}
              </span>
            </button>
          ))}
      </div>
    </div>
  );
}
