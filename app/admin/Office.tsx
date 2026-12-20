"use client";
import { useEffect, useState, useRef } from "react";
import dynamic from "next/dynamic";
const City = dynamic(() => import("./City"), { ssr: false });
const MapOffice = dynamic(() => import("./MapOffice"), { ssr: false });
import { api } from "../../lib/shared";
import type { Policy, Plan } from "../../lib/office";
import "./office.css";
import LiveOffice from "./LiveOffice";
import Creative from "./Creative";
import type {Edition} from "../../lib/creative";
import { Studio, Discovery, type Report } from "./Studio";

const names = [
  "Direção",
  "Crescimento",
  "Comercial",
  "Embaixadores",
  "Conteúdo",
  "Sucesso",
  "Produto",
  "Radar",
];
const colors = [
  "#dcff24",
  "#69dafe",
  "#ffa467",
  "#ce9aff",
  "#ff809c",
  "#52edac",
  "#88a5ff",
  "#ffdc62",
];
const focus = {
  accounts: "1.000 cadastros",
  activation: "Participação",
  partners: "Parcerias",
};
type Data = {
  os?: {
    pending:number; blocked:number; synced:number; last_read:string|null;
    priorities:{priority:string;title:string;area:string;id:string}[];
    events:{id:string;title:string;priority:string;front?:string;created:string;synced_at:string|null;attempts:number;failure:string|null;alerted_at:string|null}[];
  };
  creative:Edition[];
  day:string;
  reports?: Report[];
  config: Policy;
  rounds: { created_at: string; revision: number; plan: Plan }[];
};
const stamp = (d: string) =>
  new Date(d).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });
export default function Office() {
  const [map, view] = useState<"city" | "map" | "creative" | false>(false);
  const [data, set] = useState<Data>(),
    [selected, pick] = useState(0),
    [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [freeze, stop] = useState(false);
  const seq = useRef(0);
  async function load(p?: Policy) {
    const id = ++seq.current;
    if (p) wait(true);
    try {
      const result = await api(p ? "officePolicy" : "office", p);
      if (id === seq.current) {
        set(result);
        say("");
      }
    } catch (e) {
      if (id === seq.current) say((e as Error).message);
    } finally {
      if (p) wait(false);
    }
  }
  useEffect(() => {
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 60000);
    return () => clearInterval(timer);
  }, []);
  if (!data) return <p>{msg || "Consultando o escritório…"}</p>;
  const { rounds, config } = data,
    r = rounds[0],
    a = r?.plan;
  const active = !config.paused && r?.revision === config.revision;
  return (
    <section className="office">
      <div className="viewModes">
        <button aria-pressed={!map} onClick={() => view(false)}>
          Escritório
        </button>
        <button aria-pressed={map === "city"} onClick={() => view("city")}>
          Araruama 3D
        </button>
        <button aria-pressed={map === "map"} onClick={() => view("map")}>
          Mapa de Araruama
        </button>
        <button aria-pressed={map==="creative"} onClick={()=>view("creative")}>Creative Studio</button>
      </div>
      {!map && <LiveOffice paused={config.paused}/>}
      {data.os && <details className="osPanel">
        <summary>MOVVA OS · {data.os.pending} na fila · {data.os.blocked} bloqueados · {data.os.synced} sincronizados em 24 h</summary>
        <div>
          <section><h3>Prioridades do Notion</h3>
            <small>{data.os.last_read ? "Leitura em "+stamp(data.os.last_read) : "Aguardando primeira sincronização"}</small>
            {data.os.priorities.map(p=><p key={p.id}><b>{p.priority} · {p.area}</b><br/><a target="_blank" rel="noreferrer" href={"https://www.notion.so/"+p.id.replaceAll("-","")}>{p.title}</a></p>)}
          </section>
          <section><h3>Últimas ações</h3>
            {!data.os.events.length && <p>Nenhum sinal registrado.</p>}
            {data.os.events.map(e=><p key={e.id}><b>{e.priority} · {e.front||"Técnico"}</b> · {stamp(e.created)}<br/>{e.title}<br/>
            <small>{e.synced_at?"Sincronizado":e.attempts>=6?"Bloqueado": "Na fila"}{e.failure?" · Falha em "+e.failure:""}{e.alerted_at?" · Alerta aceito":""}</small></p>)}
          </section>
        </div>
      </details>}
      {map==="creative"&&<Creative editions={data.creative} day={data.day} accounts={a?.s.accounts} paused={config.paused} reload={()=>load()}/>}
      {map === "city" && (
        <City openMap={() => view("map")} paused={config.paused} />
      )}
      {map === "map" && <MapOffice back={() => view(false)} />}
      <div hidden={!!map}>
        <header>
          <b>
            {config.paused
              ? "Pausado"
              : active
                ? Date.now() - Date.parse(r.created_at) > 75 * 60000
                  ? "Ciclo atrasado"
                  : "Ciclo horário"
                : "Aguardando ciclo"}
          </b>
          <select
            aria-label="Estratégia"
            disabled={busy}
            value={config.focus}
            onChange={(e) =>
              load({ ...config, focus: e.target.value as Policy["focus"] })
            }
          >
            {Object.entries(focus).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
          <button
            disabled={busy}
            onClick={() => load({ ...config, paused: !config.paused })}
          >
            {config.paused ? "Retomar decisões" : "Pausar decisões"}
          </button>
        </header>
        <p role="status">{msg}</p>
        {a && (
          <>
            <details>
            <summary>Reprodução da reunião · {a.title}</summary>
            <button onClick={() => stop(!freeze)}>
              {freeze ? "Animar reunião" : "Congelar reunião"}
            </button>
            <div className="floor">
              <Studio
                report={
                  data.reports?.[0]?.revision === config.revision
                    ? data.reports[0]
                    : undefined
                }
                selected={selected}
                pick={pick}
                plan={a}
                stop={!!map || freeze || !active}
              />
              <div className="minutes">
                <small>
                  {active ? "Decisão" : "Última decisão"} ·{" "}
                  {stamp(r.created_at)} RJ
                </small>
                <h2>{a.title}</h2>
                <p>{a.reason}</p>
                <strong>{a.missing} para a meta</strong>
                <div className="voices">
                  {[...new Set([selected || 1, a.owner, 4])].map((i) => (
                    <div key={i}>
                      <b style={{ color: colors[i] }}>{names[i]}</b>
                      <p>{a.team[i][1]}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <p>
              Selecione um personagem para ver sua análise. O mapa ilustra as
              reuniões. As decisões usam regras e dados agregados da MOVVA.
            </p>
            </details>
            <Discovery reports={data.reports || []} config={config} />
            <article>
              <small>Campanha · Rascunho interno</small>
              <h3>{a.draft}</h3>
              <p>{a.measure}</p>
              <button
                onClick={() =>
                  navigator.clipboard.writeText(a.draft).then(
                    () => say("Texto copiado."),
                    () => say("Selecione o texto para copiar."),
                  )
                }
              >
                Copiar texto
              </button>
            </article>
            <details>
              <summary>Histórico de reuniões</summary>
              {rounds.map((row) => (
                <p key={row.created_at}>
                  {stamp(row.created_at)} · {focus[row.plan.focus]} ·{" "}
                  {row.plan.title} · {row.plan.s.accounts} cadastros ·{" "}
                  {row.plan.s.participations} participações em 7 dias
                </p>
              ))}
            </details>
          </>
        )}
        <p>
          Alterações entram em vigor ao selecionar. A pausa interrompe novas
          decisões do escritório. Radar e relatórios habituais continuam. Sem
          compras, publicações ou envio de campanhas.
        </p>
      </div>
    </section>
  );
}
