import { useState, useEffect } from "react";
import type { Plan, Policy } from "../../lib/office";
import type { Report as Market } from "../../scripts/market";
import { api } from "../../lib/shared";
export type Report = Market & { revision: number; media: boolean };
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
function Scene() {
  return (
    <>
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#435c9b" />
          <stop offset=".65" stopColor="#ef9691" />
          <stop offset="1" stopColor="#ffdf99" />
        </linearGradient>
        <linearGradient id="water" x2="0" y2="1">
          <stop stopColor="#f7ac86" />
          <stop offset="1" stopColor="#36758b" />
        </linearGradient>
        <linearGradient id="oak" x2="0" y2="1">
          <stop stopColor="#d39f79" />
          <stop offset="1" stopColor="#855a4e" />
        </linearGradient>
        <pattern
          id="boards"
          width="210"
          height="38"
          patternUnits="userSpaceOnUse"
          patternTransform="skewX(-24)"
        >
          <path fill="#c59472" d="M0 0H210V38H0z" />
          <path fill="#daa783" d="M0 19H210V38H0z" />
          <path
            stroke="#855143"
            strokeOpacity=".55"
            d="M0 0H210M0 19H210M150 0V19M43 19V38M12 6h33m37 20h82M136 34h36"
          />
        </pattern>
        <pattern id="grain" width="7" height="7" patternUnits="userSpaceOnUse">
          <path stroke="#e7ce97" opacity=".14" d="M0 1h7M2 0v7" />
        </pattern>
        <g id="plant">
          <ellipse rx="29" ry="10" fill="#251b2c" opacity=".4" />
          <path fill="#e8b394" d="M-19 -35h38L13 0q-13 6 -26 0Z" />
          <ellipse cy="-34" rx="19" ry="7" fill="#452839" />
          {[-65, -37, 0, 31, 66].map((r, i) => (
            <path
              key={r}
              transform={`translate(0 -32) rotate(${r})`}
              fill={["#166059", "#52aa78", "#236f57", "#93c571", "#318364"][i]}
              d="M0 0Q-24 -25 1 -55Q22 -32 0 0"
            />
          ))}
        </g>
        <g id="desk">
          <rect
            x="-71"
            y="12"
            rx="12"
            width="148"
            height="46"
            fill="#392436"
            opacity=".45"
          />
          <path d="M-60 13v30M60 13v30" stroke="#2b2435" strokeWidth="12" />
          <rect x="-74" y="-13" width="148" height="44" rx="5" fill="#624537" />
          <rect x="-74" y="-22" width="148" height="45" rx="6" fill="#ffcb90" />
          <path stroke="#392e37" strokeWidth="7" d="M-22 1h44M0 0v-14" />
          <rect x="-38" y="-52" rx="5" width="76" height="49" fill="#202135" />
          <rect x="-33" y="-48" rx="2" width="66" height="40" fill="#313750" />
          <path
            d="M-27 -19l11 -14 12 7 12 -13 8 5 10 -8"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
          />
          <path stroke="#aeb7cb" strokeWidth="2" d="M-27 -13h30m-30 -29h11" />
          <rect x="-32" y="7" width="57" height="11" rx="3" fill="#414057" />
          <path
            d="M-28 12h48"
            stroke="#9d96ac"
            strokeWidth="5"
            strokeDasharray="2 2"
          />
          <rect x="46" y="-11" width="14" height="19" rx="4" fill="white" />
          <ellipse cx="53" cy="-10" rx="7" ry="4" fill="#634331" />
          <ellipse cx="38" cy="11" rx="5" ry="7" fill="#f9eed7" />
        </g>
      </defs>
      <rect width="1000" height="700" fill="#201f30" />
      <rect x="14" y="12" width="972" height="151" fill="url(#sky)" />
      <circle cx="789" cy="78" r="39" fill="#fff2ba" />
      <path
        fill="#696086"
        d="M14 90L105 59 196 83 321 51 492 91 650 64 716 88 893 77 986 48V117H14Z"
      />
      <path
        fill="#374962"
        d="M14 99L137 80 256 101 410 71 758 100 986 87V112H14Z"
      />
      <rect x="14" y="103" width="972" height="60" fill="url(#water)" />
      {Array.from({ length: 65 }, (_, i) => (
        <path
          key={i}
          d={`M${20 + ((i * 73) % 927)} ${106 + ((i * 11) % 54)}h${10 + (i % 22)}`}
          stroke="#ffe8b6"
          strokeWidth="2"
          opacity=".55"
        />
      ))}
      {[172, 845].map((x) => (
        <path
          key={x}
          transform={`translate(${x} 130)`}
          fill="#fff7e2"
          d="M-15 0h32l-5 4h-22ZM0 -25V-3h-13ZM3 -17v14h9Z"
        />
      ))}
      {[22, 145, 268, 391, 608, 731, 854, 978].map((x) => (
        <path key={x} stroke="#292539" strokeWidth="13" d={`M${x} 0v174`} />
      ))}
      <rect x="390" width="220" height="175" fill="#342c39" />
      {Array.from({ length: 22 }, (_, i) => (
        <path
          key={i}
          stroke="#735047"
          strokeWidth="5"
          d={`M${395 + i * 10} 0v169`}
        />
      ))}
      <rect x="405" y="42" width="190" height="78" rx="12" fill="#171d29" />
      <text
        x="500"
        y="92"
        textAnchor="middle"
        fontSize="37"
        fill="#dfff34"
        fontWeight="1000"
        fontStyle="italic"
      >
        MOVVA
      </text>
      <rect x="14" y="177" width="972" height="509" fill="url(#boards)" />
      <path
        fill="#fff4ba"
        opacity=".22"
        d="M22 177h114L14 465V180ZM156 177h105L42 686H14V507ZM744 177h100L635 686H534ZM866 177h106L768 686H657Z"
      />
      {[80, 305, 697, 920].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path stroke="#211d2a" strokeWidth="4" d="M0 0v42" />
          <circle cy="63" r="13" fill="#fff9ba" />
          <path fill="#282236" d="M-30 61q30 -50 60 0Z" />
        </g>
      ))}
      {[28, 646].map((x) => (
        <g key={x} transform={`translate(${x} 204)`}>
          <rect width="326" height="437" rx="23" fill="#304355" />
          <rect width="326" height="437" rx="23" fill="url(#grain)" />
          <rect
            x="7"
            y="7"
            width="312"
            height="423"
            rx="17"
            stroke="#819599"
            fill="none"
          />
        </g>
      ))}
      <rect x="375" y="272" width="250" height="326" rx="122" fill="#275c61" />
      <rect
        x="383"
        y="280"
        width="234"
        height="310"
        rx="114"
        fill="url(#grain)"
        stroke="#a6c4aa"
      />
      {[55, 945, 425, 575].map((x, i) => (
        <use key={x} href="#plant" x={x} y={i < 2 ? 208 : 676} />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(500 ${293 + i * 84})`}>
          <rect x="-99" y="-5" width="198" height="48" fill="#163645" rx="20" />
        </g>
      ))}
      <rect
        x="423"
        y="290"
        width="154"
        height="311"
        rx="75"
        fill="#111724"
        opacity=".4"
      />
      <rect x="423" y="272" width="154" height="303" rx="74" fill="#5c403c" />
      <rect
        x="423"
        y="258"
        width="154"
        height="303"
        rx="74"
        fill="url(#oak)"
        stroke="#ffcf9a"
        strokeWidth="4"
      />
      <path d="M460 330h80m-80 155h80" stroke="#67483d" strokeWidth="2" />
      <rect x="437" y="358" width="126" height="91" rx="14" fill="#192432" />
      <use href="#plant" transform="translate(500 319) scale(.55)" />
    </>
  );
}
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
const home = [
  [111, 301],
  [272, 301],
  [728, 301],
  [889, 301],
  [111, 511],
  [272, 511],
  [728, 511],
  [889, 511],
];
const seat = [
  [393, 307],
  [393, 387],
  [607, 307],
  [607, 387],
  [393, 471],
  [393, 550],
  [607, 471],
  [607, 550],
];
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
      <svg viewBox="0 0 1000 700" aria-label="Escritório na lagoa">
        <Scene />
        <text
          x="500"
          y="400"
          textAnchor="middle"
          fill="white"
          fontWeight="900"
          fontSize="32"
        >
          {plan.s.accounts}
        </text>
        <text x="500" y="430" textAnchor="middle" fill="#dcff24" fontSize="17">
          / 1.000
        </text>
        {home.map(([a, b], i) => (
          <use key={i} href="#desk" color={color[i]} x={a} y={b - 49} />
        ))}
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
            <g transform={`translate(${home[i][0]} ${home[i][1] + 63})`}>
              <rect
                className="plate"
                x="-77"
                y="-17"
                width="154"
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
                fontSize="17"
                textAnchor="middle"
              >
                {name}
              </text>
            </g>
            <g
              className="agent"
              style={{ transform: `translate(${at(i)[0]}px,${at(i)[1]}px)` }}
            >
              <Person i={i} />
              {(from === i || to === i) && (
                <g transform="translate(0 -69)">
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
