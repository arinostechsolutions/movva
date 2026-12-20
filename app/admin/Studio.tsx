import { useState, useEffect } from "react";
import type { Plan, Policy } from "../../lib/office";
import type { Report as Market } from "../../scripts/market";
import { api } from "../../lib/shared";
import { orlaBrief } from "../../lib/orla";
export type Report = Market & { revision: number; media: boolean; brief?: ReturnType<typeof orlaBrief> };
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
const color = [
  "#dcff24",
  "#69dafe",
  "#ffa467",
  "#ce9aff",
  "#ff809c",
  "#52edac",
  "#88a5ff",
  "#ffdc62",
];
function Person({ i }: { i: number }) {
  const skin = [
      "#bf7650",
      "#ffc88e",
      "#915238",
      "#edb181",
      "#c67c55",
      "#99513b",
      "#ffce9d",
      "#ce865f",
    ][i],
    hair = [
      "#342431",
      "#69372d",
      "#1c1a26",
      "#472434",
      "#9d5037",
      "#20182b",
      "#342839",
      "#322737",
    ][i];
  return (
    <g className="sprite">
      <ellipse cy="41" rx="26" ry="8" opacity=".32" />
      {[-1, 1].map((k) => (
        <g key={k} className={k === 1 ? "leftFoot" : "rightFoot"}>
          <path d={`M${k * 9} 20v16`} stroke="#242239" strokeWidth="14" />
          <rect
            x={k * 10 - 9}
            y="32"
            width="18"
            height="9"
            fill="white"
            rx="4"
          />
        </g>
      ))}
      <rect x="-21" y="-10" width="42" height="35" rx="13" fill={color[i]} />
      <path stroke="#26253b" strokeWidth="4" fill="none" d="M-6 8l6 8 6 -8" />
      <path
        stroke={skin}
        strokeLinecap="round"
        strokeWidth="10"
        d="M-18 9l-3 9m39 -9 3 9"
      />
      {i % 2 === 1 && <ellipse cy="-14" rx="28" ry="25" fill={hair} />}
      <rect x="-23" y="-42" width="46" height="45" rx="19" fill={skin} />
      <path
        fill={hair}
        d="M-23 -14Q-36 -49 -8 -49Q28 -57 24 -15L13 -33Q0 -24 -15 -31Z"
      />
      {i % 3 === 1 && <circle cx="14" cy="-44" r="13" fill={hair} />}
      {[0, 7].includes(i) && (
        <path d="M-25 -30q0 -29 33 -20q19 5 16 20h7v5h-56Z" fill={color[i]} />
      )}
      {i === 2 && (
        <path fill={hair} d="M-21 -15Q0 8 21 -15Q16 10 0 5Q-19 7 -21 -15" />
      )}
      {[3, 6].includes(i) && (
        <path
          d="M-18 -21h15v10h-15ZM3 -21h15v10H3ZM-3 -18h6"
          fill="none"
          stroke="#262638"
          strokeWidth="3"
        />
      )}
      <path
        stroke="#221b28"
        strokeWidth="5"
        strokeLinecap="round"
        d="M-10 -17v3m20 -3v3"
      />
      <path d="M-5 -7q5 5 10 0" fill="none" stroke="#733b38" strokeWidth="2" />
    </g>
  );
}
import { Isometric, project, stations, meeting as seats } from "./Isometric";
const home = stations.map(([a, b]) => project(a, b));
const seat = seats.map(([a, b]) => project(a, b));
export function Studio({
  selected,
  pick,
  plan,
  stop,
  report,
}: {
  selected: number;
  pick: (i: number) => void;
  plan: Plan;
  stop: boolean;
  report?: Report;
}) {
  const [step, next] = useState(0);
  const lines =
    report?.messages ||
    ([
      [1, 0, plan.team[1][0]],
      [0, plan.owner, plan.title],
      [plan.owner, 4, plan.measure],
    ] as [number, number, string][]);
  useEffect(() => {
    if (stop || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => next((x) => x + 1), 5400);
    return () => clearInterval(id);
  }, [stop]);
  const [from, to, message] = lines[step % lines.length];
  const meeting = step % lines.length >= lines.length - 2;
  const at = (i: number) =>
    meeting || i === from || i === to ? seat[i] : home[i];
  const [x, y] = at(from),
    [u, v] = at(to);
  return (
    <div className="studio" data-stop={stop}>
      <div className="radio" aria-label="Reprodução do ciclo">
        <b style={{ color: color[from] }}>
          {names[from]} → {names[to]}
        </b>{" "}
        {message}
      </div>
      <svg viewBox="0 0 1000 730" aria-label="Escritório na lagoa">
        <Isometric />
        <text
          x="500"
          y="347"
          textAnchor="middle"
          fill="white"
          fontWeight="900"
          fontSize="25"
        >
          {plan.s.accounts}
        </text>
        <text x="500" y="369" textAnchor="middle" fill="#dcff24" fontSize="14">
          / 1.000
        </text>
        <path
          key={step}
          className="linkage"
          d={`M${x} ${y - 20}Q500 ${Math.min(y, v) - 100} ${u} ${v - 20}`}
          stroke="#ecff67"
          strokeWidth="5"
          fill="none"
          strokeDasharray="10 7"
        />
        {names.map((name, i) => (
          <g
            key={name}
            role="button"
            aria-label={name}
            tabIndex={0}
            aria-pressed={selected === i}
            onClick={() => pick(i)}
            onKeyDown={(e) => {
              if (["Enter", " "].includes(e.key)) {
                e.preventDefault();
                pick(i);
              }
            }}
          >
            <g
              transform={`translate(${home[i][0] + (home[i][0] < 500 ? -55 : 55)} ${home[i][1] + 46})`}
            >
              <rect
                className="plate"
                x="-65"
                y="-17"
                width="130"
                height="36"
                rx="10"
                fill="#162132"
                stroke={selected === i ? color[i] : "none"}
                strokeWidth="3"
              />
              <text
                y="7"
                fontWeight="900"
                fill={color[i]}
                fontSize="14"
                textAnchor="middle"
              >
                {name}
              </text>
            </g>
            <g
              className="agent"
              style={{ transform: `translate(${at(i)[0]}px,${at(i)[1]}px)` }}
            >
              <g transform="scale(.79)">
                <Person i={i} />
              </g>
              {(from === i || to === i) && (
                <g transform="translate(0 -56)">
                  <rect
                    x="-25"
                    y="-13"
                    width="50"
                    height="26"
                    rx="11"
                    fill={from === i ? color[i] : "white"}
                  />
                  <text
                    textAnchor="middle"
                    y="6"
                    fill="#111"
                    fontSize="19"
                    fontWeight="900"
                  >
                    {from === i ? "•••" : "✓"}
                  </text>
                </g>
              )}
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
export function Discovery({
  reports,
  config,
}: {
  reports: Report[];
  config: Policy;
}) {
  const [id, choose] = useState("");
  const r = reports.find((t) => t.created === id) || reports[0];
  const [preview, show] = useState("");
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const [status, say] = useState("");
  if (!r) return <p>Aguardando a primeira pesquisa de mercado.</p>;
  async function download(kind: string, view = false) {
    say("Buscando arquivo…");
    try {
      const { content } = await api("officeMedia", {
        kind,
        revision: r.revision,
        day: r.day,
      });
      const a = document.createElement("a");
      const blob = new Blob(
        [Uint8Array.from(atob(content), (c) => c.charCodeAt(0))],
        { type: kind === "video" ? "video/mp4" : "image/png" },
      );
      a.href = URL.createObjectURL(blob);
      if (view) {
        show(a.href);
        say("");
        return;
      }
      a.download = "MOVVA-" + r.day + (kind === "video" ? ".mp4" : ".png");
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      say("");
    } catch {
      say("Falha no download.");
    }
  }
  return (
    <article className="market">
      <small>
        Discovery · {r.day} · {r.items.length} sinais públicos
      </small>
      {reports.length > 1 && (
        <select
          aria-label="Produções"
          value={id}
          onChange={(e) => {
            choose(e.target.value);
            show("");
          }}
        >
          <option value="">Última produção</option>
          {reports.slice(1).map((t) => (
            <option key={t.created} value={t.created}>
              {t.day} · {t.topic} · v{t.revision}
            </option>
          ))}
        </select>
      )}
      <h3>{r.action}</h3>
      <Orla report={r} />
      {r.motion === null && <p>Falha na renderização ou na análise. Vídeo indisponível.</p>}
      {r.motion && (
        <details open={r.motion.status === "blocked"}>
          <summary>Motion Library · {r.motion.status === "checked" ? "Checagem técnica concluída" : "Vídeo bloqueado"}</summary>
          <p>{r.motion.frames} quadros · {r.motion.fps} fps · {r.motion.seconds} s · áudio de {r.motion.audioSeconds} s · pico {r.motion.peakDb} dBFS · RMS {r.motion.rmsDb} dBFS</p>
          {r.motion.issues.map(issue => <p key={issue}>{issue}</p>)}
          <p>{r.motion.review}</p>
        </details>
      )}
      <p>
        {r.rationale} {r.measure} Desde a produção, variação de {r.delta}{" "}
        cadastros na base. Sem atribuição de causa.
      </p>
      {r.media && (
        <>
          <button onClick={() => download("video", true)}>Assistir</button>{" "}
          <button onClick={() => download("image")}>Baixar arte</button>{" "}
          <button onClick={() => download("video")}>Baixar vídeo</button>
        </>
      )}{" "}
      {status}
      {preview && (
        <video
          style={{ display: "block", width: "min(100%,310px)", marginTop: 16 }}
          controls
          playsInline
          src={preview}
        />
      )}
      <p>
        {r.ready ? "" : "Ciclo incompleto. "}
        {r.copy &&
        r.ready &&
        !config.paused &&
        config.revision === r.revision &&
        Date.now() - Date.parse(r.created) < 86400000
          ? "Teste no Radar · " + r.copy
          : "Sem teste ativo no Radar."}
      </p>
      <details>
        <summary>Conversa entre áreas · Reprodução</summary>
        {r.messages.map(([a, b, t], i) => (
          <p key={i}>
            <b style={{ color: color[a] }}>
              {names[a]} → {names[b]}
            </b>{" "}
            {t}
          </p>
        ))}
      </details>
      <details>
        <summary>Fontes e temas · últimos 14 dias</summary>
        <p>
          Títulos agrupados por palavras-chave. Sinais editoriais, sem medição
          de popularidade.
        </p>
        {r.failed.length > 0 && <p>Indisponíveis · {r.failed.join(", ")}</p>}
        {r.scores.map((s) => (
          <details key={s.topic}>
            <summary>
              {s.topic} · {s.sources} fontes · {s.fresh} novos
            </summary>
            {r.items
              .filter((t) => t.topic === s.topic)
              .map((t) => (
                <p key={t.url}>
                  <a href={t.url} target="_blank" rel="noopener noreferrer">
                    {t.source} · {t.date.slice(0, 10)} · {t.title}
                  </a>
                </p>
              ))}
          </details>
        ))}
      </details>
    </article>
  );
}

function Orla({ report }: { report: Report }) {
  const b = report.brief ?? orlaBrief(report.topic, report.action.startsWith("Patrocine"), report.action, report.day);
  return (
    <details>
      <summary>Roteiro de Reel · {b.place} · 12 s</summary>
      <p>Pré-produção · Separado do vídeo tipográfico. <a href={b.source} target="_blank" rel="noreferrer">Referência da Prefeitura</a></p>
      {b.shots.map(shot => <p key={shot}>{shot}</p>)}
      <label>Prompt da cena externa
        <textarea readOnly rows={6} style={{ width: "100%" }} value={b.prompt} onFocus={e => e.currentTarget.select()} />
      </label>
      <p>Antes de produzir, confirme o trecho com duas vistas atuais e a autorização de uso. Confira a passada, as sombras e a margem quadro a quadro. Identifique cenas geradas por IA.</p>
    </details>
  );
}
