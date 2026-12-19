"use client";
import { useEffect, useState, useRef, type CSSProperties } from "react";
import { api } from "../../lib/shared";
import type { Policy, Plan } from "../../lib/office";
import "./office.css";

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
  config: Policy;
  rounds: { created_at: string; revision: number; plan: Plan }[];
};
const stamp = (d: string) =>
  new Date(d).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });
function Studio({
  selected,
  pick,
  plan,
  stop,
}: {
  selected: number;
  pick: (n: number) => void;
  plan: Plan;
  stop: boolean;
}) {
  return (
    <div className="studio" data-stop={stop}>
      <svg
        viewBox="0 0 900 520"
        aria-label="Escritório virtual à beira da lagoa"
      >
        <defs>
          <pattern
            id="tile"
            width="48"
            height="32"
            patternUnits="userSpaceOnUse"
          >
            <rect width="48" height="32" fill="#384555" />
            <path d="M0 32V0H48" stroke="#465364" fill="none" strokeWidth="2" />
          </pattern>
          <linearGradient id="dusk" x2="0" y2="1">
            <stop stopColor="#8b91e8" />
            <stop offset="1" stopColor="#ffb592" />
          </linearGradient>
          <g id="fern">
            <ellipse rx="22" ry="7" fill="#17212c" />
            <path fill="#b6c8d7" d="M-12 -21h24l-3 20h-18Z" />
            <path
              fill="#28af94"
              d="M0 -18l-20 -12 -5 -18 19 9 5 13 -6 -26 8 -10 6 13 -3 22 8 -17 14 -3 -6 20Z"
            />
            <path
              fill="#8cee9d"
              d="M-3 -18l-18 -13 -4 -11 17 9 7 12 6 -18 12 -3 -9 20Z"
            />
          </g>
        </defs>
        <rect width="900" height="520" fill="url(#tile)" />
        <rect width="900" height="106" fill="#172333" />
        <path fill="url(#dusk)" d="M14 8h872v70H14z" />
        <circle cx="730" cy="44" r="28" fill="#fff3b0" />
        <path
          fill="#665e90"
          d="M14 55l116 -30 81 28 76 -19 66 19 285 -5 20 5 160 -19 68 9v32H14Z"
        />
        <path fill="#63bbc9" d="M14 54h872v26H14Z" />
        {Array.from({ length: 30 }, (_, i) => (
          <rect
            key={i}
            x={20 + i * 28}
            y={57 + ((i * 7) % 21)}
            width={10 + (i % 5) * 5}
            height="2"
            fill="#bdeaf2"
          />
        ))}
        {[110, 222, 334, 560, 672, 784].map((x) => (
          <rect key={x} x={x} width="9" height="82" fill="#172333" />
        ))}
        <rect x="340" width="220" height="90" fill="#111924" />
        <text
          x="450"
          y="58"
          textAnchor="middle"
          fontSize="39"
          fontStyle="italic"
          fontWeight="1000"
          fill="#dcff24"
        >
          MOVVA
        </text>
        <path fill="#222d3c" d="M0 110h900v9H0zM0 507h900v13H0z" />
        <rect
          x="309"
          y="152"
          width="282"
          height="308"
          rx="120"
          fill="#233345"
          stroke="#658491"
          strokeDasharray="6 6"
          strokeWidth="2"
        />
        {[36, 864, 354, 546].map((x, i) => (
          <use key={x} href="#fern" x={x} y={i < 2 ? 132 : 493} />
        ))}
        <ellipse cx="450" cy="328" rx="93" ry="63" fill="#111924" />
        <ellipse cx="450" cy="312" rx="93" ry="63" fill="#73899b" />
        <ellipse
          cx="450"
          cy="306"
          rx="93"
          ry="63"
          fill="#182431"
          stroke="#dfff24"
          strokeWidth="3"
        />
        <text
          x="450"
          y="304"
          fill="white"
          textAnchor="middle"
          fontSize="26"
          fontWeight="900"
        >
          {plan.s.accounts} / 1.000
        </text>
        <rect x="392" y="318" width="116" height="6" fill="#415062" />
        <rect
          x="392"
          y="318"
          width={Math.min(plan.s.accounts * 0.116, 116)}
          height="6"
          fill="#dcff24"
        />
        {names.map((name, i) => {
          const x = [85, 227, 673, 815][i % 4],
            y = i < 4 ? 166 : 358;
          const tx = [345, 410, 490, 555][i % 4],
            ty =
              i < 4 ? (i % 3 === 0 ? 278 : 230) : [352, 396, 396, 352][i % 4];
          const skin = ["#f2ae7a", "#a86040", "#edc199", "#bb7955"][i % 4];
          return (
            <g
              key={name}
              transform={`translate(${x} ${y})`}
              role="button"
              aria-label={name}
              aria-pressed={selected === i}
              tabIndex={0}
              onClick={() => pick(i)}
              onKeyDown={(e) => {
                if (["Enter", " "].includes(e.key)) {
                  e.preventDefault();
                  pick(i);
                }
              }}
            >
              <rect
                x="-60"
                y="-39"
                width="120"
                height="143"
                fill="transparent"
              />
              <rect
                x="-58"
                y="-9"
                width="116"
                height="55"
                rx="5"
                fill="#151c29"
              />
              <rect
                x="-56"
                y="-15"
                width="112"
                height="42"
                rx="4"
                fill="#8895a6"
              />
              <rect
                x="-30"
                y="-35"
                width="60"
                height="40"
                rx="3"
                fill="#141e2a"
              />
              <path
                d="M-22 -26h27m-27 9h41m-41 9h18"
                stroke={colors[i]}
                strokeWidth="4"
              />
              <path d="M-17 14h34m-63 -16v14" stroke="white" strokeWidth="7" />
              <rect
                className="plate"
                x="-64"
                y="93"
                width="128"
                height="30"
                rx="7"
                stroke={selected === i ? colors[i] : "none"}
                strokeWidth="2"
                fill="#131a24"
              />
              <text
                y="113"
                textAnchor="middle"
                fill={colors[i]}
                fontSize="14"
                fontWeight="800"
              >
                {name}
              </text>
              <g
                className="walker"
                style={
                  {
                    "--x": tx - x + "px",
                    "--y": ty - y - 57 + "px",
                    animationDelay: -i * 0.24 + "s",
                  } as CSSProperties
                }
              >
                <ellipse cy="81" rx="24" ry="7" fill="#18212d" />
                <g className="sprite">
                  <path
                    stroke="#101722"
                    strokeWidth="10"
                    d="M-8 64v14m16 -14v14"
                  />
                  <path
                    stroke="#eef4ff"
                    strokeWidth="6"
                    d="M-14 78h11m6 0h11"
                  />
                  <rect
                    x="-20"
                    y="39"
                    width="40"
                    height="21"
                    rx="6"
                    fill={skin}
                  />
                  <rect
                    x="-14"
                    y="37"
                    width="28"
                    height="29"
                    rx="4"
                    fill={colors[i]}
                  />
                  <path
                    d="M-6 46l6 9 6 -9"
                    stroke="#1c2736"
                    strokeWidth="4"
                    fill="none"
                  />
                  <rect
                    x="-18"
                    y="6"
                    width="36"
                    height={i % 2 ? 39 : 27}
                    rx="8"
                    fill={i % 3 ? "#2c202d" : "#734336"}
                  />
                  <rect
                    x="-15"
                    y="17"
                    width="30"
                    height="23"
                    rx="6"
                    fill={skin}
                  />
                  <path d="M-7 24v6m14 -6v6" stroke="#161929" strokeWidth="4" />
                  {i % 2 === 0 ? (
                    <path
                      fill={colors[i]}
                      d="M-18 17V8h6V4h24v4h6v6h5v5h-41Z"
                    />
                  ) : (
                    <circle cy="7" cx="-10" r="8" fill="#2c202d" />
                  )}
                  {selected === i && (
                    <path d="M-9 -10h18L0 0Z" fill="#dfff24" />
                  )}
                </g>
              </g>
            </g>
          );
        })}
        {[1, plan.owner, 4].map((id, i) => (
          <g
            key={i}
            className="speech"
            style={{ animationDelay: i * 2.5 + "s" }}
            pointerEvents="none"
          >
            <rect
              x="305"
              y="109"
              width="290"
              height="44"
              rx="12"
              fill="#101720"
            />
            <path d="M437 151h26l-13 12Z" fill="#101720" />
            <text
              x="450"
              y="137"
              fill={colors[id]}
              fontSize="16"
              fontWeight="800"
              textAnchor="middle"
            >
              {names[id]} · {plan.team[id][0]}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
export default function Office() {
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
        <button onClick={() => stop(!freeze)}>
          {freeze ? "Animar mapa" : "Congelar mapa"}
        </button>
      </header>
      <p role="status">{msg}</p>
      {a && (
        <>
          <div className="floor">
            <Studio
              selected={selected}
              pick={pick}
              plan={a}
              stop={freeze || !active}
            />
            <div className="minutes">
              <small>
                {active ? "Decisão" : "Última decisão"} · {stamp(r.created_at)}{" "}
                RJ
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
    </section>
  );
}
