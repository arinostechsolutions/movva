import { memo } from "react";

export const rooms = [
  [
    "strategy",
    "Direção",
    "#d5ff44",
    "Define a prioridade da rodada com os indicadores e o foco escolhido.",
  ],
  [
    "growth",
    "Crescimento",
    "#50cfff",
    "Prepara pesquisas, relatórios e revisões de crescimento.",
  ],
  [
    "research",
    "Pesquisa",
    "#b09bff",
    "Analisa tendências esportivas e prepara materiais para revisão.",
  ],
  [
    "radar",
    "Radar",
    "#ffcf66",
    "Busca provas e atualizações do calendário regional.",
  ],
  [
    "studio",
    "Criação",
    "#ff7cb4",
    "Monta o Story da campanha no Creative Studio.",
  ],
  [
    "ops",
    "Operações",
    "#57ecd3",
    "Consulta prioridades e sincroniza os backlogs no Notion.",
  ],
  [
    "geo",
    "Cartografia",
    "#87a7ff",
    "Atualiza pontos comerciais no mapa de Araruama.",
  ],
  [
    "sales",
    "Comercial",
    "#ff945a",
    "Pesquisa canais públicos e prepara propostas sem iniciar contato.",
  ],
] as const;
export type Seat = {
  seat: string;
  started: string;
  ended: string | null;
  state: "running" | "finished" | "error" | "stale";
  motion?: "mvReturn" | "mvBrief";
};
export function transitions(rows: Seat[], previous?: Seat[]) {
  return rows.map((row) => {
    if (!previous || !row.ended) return row;
    const before = previous.find((p) => p.seat === row.seat);
    if (before?.ended === row.ended) return { ...row, motion: before.motion };
    const motion: Seat["motion"] =
      before?.started === row.started ? "mvReturn" : "mvBrief";
    return { ...row, motion };
  });
}
export const labels = {
  running: "Em atividade",
  finished: "Ciclo encerrado",
  error: "Falha",
  stale: "Sem sinal",
};
const seq = (n: number) => Array.from({ length: n }, (_, i) => i);

// Each sprite is drawn on the same 24 x 40 grid with independently articulated limbs.
function Sprite({ i, c }: { i: number; c: string }) {
  const skin = [
    "#a55e3e",
    "#ffbc8c",
    "#794031",
    "#efaa77",
    "#c37c58",
    "#885239",
    "#ffcc9b",
    "#ac6947",
  ][i];
  const hair = [
    "#251f32",
    "#932f35",
    "#1a1b33",
    "#482e29",
    "#291f36",
    "#16162b",
    "#693832",
    "#23192b",
  ][i];
  return (
    <g strokeLinejoin="round">
      <ellipse cy="1" rx="15" ry="3" fill="#080e21" opacity=".46" />
      {[-1, 1].map((d) => (
        <g key={d} className={d === 1 ? "mvLeg" : "mvBackLeg"}>
          <path
            d={`M${4 * d} -17v14`}
            stroke={d === 1 ? "#1b253b" : "#10182e"}
            strokeWidth="7"
          />
          <path d={`M${4 * d - 3} -4h6v1h3v3h-9z`} fill="#ecf4ff" />
          <path d={`M${4 * d - 3} -1h9`} stroke={c} />
        </g>
      ))}
      <g className="mvBody">
        <rect x="-11" y="-26" width="5" height="10" rx="2" fill={skin} />
        <rect x="-9" y="-29" width="18" height="15" rx="4" fill={c} />
        <path d="M-9-25h6v8H9v3H-9z" fill="#0d2241" opacity=".35" />
        <path
          d="M1-22l3-2 2 2"
          fill="none"
          stroke="#172139"
          strokeWidth="1.6"
        />
        <g className="mvArm">
          <rect x="7" y="-26" width="5" height="12" rx="2" fill={skin} />
          <rect x="6" y="-27" width="6" height="6" rx="2" fill={c} />
        </g>
        <g className="mvHead">
          {i === 4 && (
            <rect x="-15" y="-41" width="9" height="16" rx="4" fill={hair} />
          )}
          {i === 2 && <circle cy="-40" r="12" fill={hair} />}
          {i === 1 && <circle cx="-5" cy="-48" r="6" fill={hair} />}
          <rect x="-9" y="-45" width="19" height="17" rx="5" fill={skin} />
          <path d="M-10-32v-11h2v-4H6v2h4v5H-4v5h-3v3z" fill={hair} />
          <path d="M-7-44H5" stroke="#fff" opacity=".18" strokeWidth="2" />
          <rect x="-10" y="-36" width="5" height="5" rx="2" fill={skin} />
          <path d="M0-37v3m7-3v3" stroke="#161629" strokeWidth="2.5" />
          <path d="M2-31h4" stroke="#763a3d" strokeWidth="1.4" />
          {(i === 0 || i === 6) && (
            <path
              d="M-5-38h16v5H6v-4H2v4h-6z"
              fill="none"
              stroke="#20213a"
              strokeWidth="1.5"
            />
          )}
          {(i === 3 || i === 7) && (
            <path d="M-10-40v-5h3v-3H6v2h4v4h5v2z" fill={c} />
          )}
          {(i === 5 || i === 4) && (
            <path
              d="M-9-32v-10q0-10 14-6M-11-37v6"
              fill="none"
              stroke={c}
              strokeWidth="3"
            />
          )}
          {i === 7 && <path d="M-5-32l4 2h9v3H-4z" fill={hair} />}
        </g>
      </g>
    </g>
  );
}

function Plant({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse rx="20" ry="4" fill="#030f1b" opacity=".4" />
      {[-52, -28, 0, 29, 60].map((a, i) => (
        <path
          key={a}
          transform={`translate(0 -18) rotate(${a})`}
          d="M0 0Q-17-21 0-42Q12-20 0 0"
          fill={["#157e78", "#5dbb7f", "#22ac89", "#79d182", "#289777"][i]}
        />
      ))}
      <path d="M-14-21h28L10 0h-20z" fill="#afc4cb" />
      <path d="M-14-21h15L-2 0h-8z" fill="#536781" />
    </g>
  );
}

const Skyline = memo(function Skyline() {
  return (
    <g>
      <defs>
        <linearGradient id="mvSky" x2="0" y2="1">
          <stop stopColor="#222758" />
          <stop offset=".6" stopColor="#a06cac" />
          <stop offset="1" stopColor="#ffb69e" />
        </linearGradient>
        <pattern
          id="mvTile"
          width="36"
          height="18"
          patternUnits="userSpaceOnUse"
        >
          <rect width="36" height="18" fill="#33445b" />
          <path d="M0 18V0H36" fill="none" stroke="#46546a" />
        </pattern>
      </defs>
      <rect width="1200" height="662" fill="#091222" />
      <path d="M0 0H1200V80H0Z" fill="url(#mvSky)" />
      <circle cx="967" cy="42" r="27" fill="#ffddad" />
      {seq(44).map((j) => (
        <circle
          key={j}
          cx={(j * 179) % 1200}
          cy={(j * 31) % 51}
          r={j % 3 ? 0.95 : 1.5}
          fill="white"
          opacity=".7"
        />
      ))}
      <path
        d="M0 68L137 20 201 45 259 32 367 61 486 55 571 24 730 61 822 32 920 64 1050 49 1110 30 1200 53V80H0"
        fill="#484277"
      />
      <path d="M0 63H1200V80H0Z" fill="#7089b7" />
      {seq(75).map((j) => (
        <path
          key={j}
          d={`M${(j * 77) % 1200} ${65 + ((j * 7) % 15)}h${4 + (j % 18)}`}
          stroke={j % 3 ? "#f9c6c3" : "#ffffff"}
          opacity=".46"
          strokeWidth="2"
        />
      ))}
      {seq(25).map((j) => (
        <g
          key={j}
          transform={`translate(${j % 2 ? j * 13 : 1180 - j * 13} ${30 + ((j * 9) % 29)})`}
        >
          <rect width="25" height="40" fill={j % 3 ? "#25344e" : "#1a2944"} />
          <path
            d="M4 5h16M4 14h16M4 23h16"
            stroke={j % 3 ? "#f7cd88" : "#75e5e0"}
            strokeDasharray="4 4"
            strokeWidth="3"
          />
        </g>
      ))}
      <rect x="444" y="22" width="312" height="58" rx="8" fill="#101a31" />
      <text
        x="600"
        y="62"
        fontSize="36"
        fontWeight="1000"
        fontStyle="italic"
        textAnchor="middle"
        fill="#d5ff44"
      >
        MOVVA
      </text>
      <path d="M456 50h52m182 0h54" stroke="#d5ff44" strokeWidth="3" />
      <g transform="translate(12 302)">
        <rect width="1176" height="126" fill="#26394a" />
        <path d="M0 90H1176V126H0Z" fill="url(#mvTile)" />
        <path
          d="M0 114H1176M0 119H1176"
          stroke="#8bc2ad"
          opacity=".58"
          strokeWidth="2"
        />
        {seq(6).map((j) => (
          <g key={j} transform={`translate(${85 + j * 195} 0)`}>
            <path d="M0 0v18" stroke="#071724" strokeWidth="3" />
            <path d="M-19 24l9-11h20l9 11z" fill="#faba69" />
            <path d="M-19 24h38l32 70H-51z" fill="#f9c786" opacity=".09" />
          </g>
        ))}
        <Plant x={30} y={102} />
        <text
          x="122"
          y="42"
          fontSize="13"
          fontWeight="800"
          letterSpacing="2"
          fill="#ffdb9c"
        >
          CAFÉ
        </text>
        <rect x="57" y="66" width="175" height="39" rx="3" fill="#8c5b41" />
        {seq(17).map((j) => (
          <path
            key={j}
            d={`M${64 + j * 10} 69v34`}
            stroke="#684634"
            strokeWidth="4"
          />
        ))}
        <path d="M50 65h190" stroke="#dfaa76" strokeWidth="7" />
        <path d="M67 62V32H111V62" fill="#0e202e" />
        <path d="M73 39h32" stroke="#8cb3ce" strokeWidth="5" />
        <path
          d="M82 51h12v10H82zM159 50h12v11h-12zm18 0h12v11h-12z"
          fill="#eee6d3"
        />
        <Plant x={214} y={62} s={0.47} />
        <g transform="translate(266 32)">
          <rect width="174" height="60" rx="12" fill="#176369" />
          <rect y="31" width="174" height="35" rx="10" fill="#259399" />
          <path
            d="M9 25v37m155-37v37M86 2v52"
            stroke="#12434a"
            strokeWidth="5"
          />
          <path
            d="M36 28l17-19 19 19-17 15zm74 4 12-20 23 8-8 22Z"
            fill="#ffc478"
          />
          <ellipse cx="88" cy="65" rx="41" ry="10" fill="#111f34" />
          <ellipse cx="88" cy="59" rx="41" ry="10" fill="#d2a67e" />
        </g>
        <Plant x={457} y={105} s={1.2} />
        <rect
          x="488"
          y="6"
          width="236"
          height="87"
          rx="4"
          fill="#325567"
          stroke="#77a2b8"
          strokeWidth="3"
        />
        <text
          x="606"
          y="30"
          fontSize="13"
          fontWeight="800"
          letterSpacing="2"
          textAnchor="middle"
          fill="#ecfddd"
        >
          SALA DE ESTRATÉGIA
        </text>
        {seq(4).map((j) => (
          <rect
            key={j}
            x={521 + 46 * j}
            y="47"
            width="31"
            height="32"
            rx="9"
            fill="#101c31"
          />
        ))}
        <path d="M528 81v23m155-23v23" stroke="#091729" strokeWidth="7" />
        <path d="M525 61h160l20 22H505z" fill="#b98a65" />
        {seq(3).map((j) => (
          <rect
            key={j}
            x={540 + j * 53}
            y="74"
            width="25"
            height="29"
            rx="5"
            fill="#1c2f41"
            stroke="#7291a9"
          />
        ))}
        <path
          d="M540 7l-47 85h26l47-85m116 0-46 85h9l46-85"
          fill="white"
          opacity=".09"
        />
        <Plant x={755} y={100} />
        <g transform="translate(798 34)">
          <rect width="131" height="61" rx="6" fill="#0f2134" />
          <text
            x="65"
            y="20"
            textAnchor="middle"
            fontWeight="800"
            fontSize="12"
            fill="#b0efec"
          >
            MOVVA 1000
          </text>
          <path
            d="M18 47l20-13 18 7 30-14 17 8 15-8"
            fill="none"
            stroke="#d5ff44"
            strokeWidth="3"
          />
        </g>
        <g transform="translate(946 0)">
          <text
            x="97"
            y="39"
            textAnchor="middle"
            fontSize="12"
            letterSpacing="2"
            fill="#ffcb88"
          >
            TREINO
          </text>
          {[0, 82].map((j) => (
            <g key={j} transform={`translate(${j} 0)`}>
              <path
                d="M24 96L10 54h17M15 97h69"
                stroke="#081321"
                strokeWidth="9"
                fill="none"
              />
              <path d="M15 49h21M16 93h67" stroke="#82baba" strokeWidth="5" />
            </g>
          ))}
        </g>
        <Plant x={1143} y={104} />
      </g>
    </g>
  );
});

export function Campus({
  seats,
  selected,
  pick,
}: {
  seats: Seat[];
  selected: number;
  pick: (n: number) => void;
}) {
  return (
    <svg
      viewBox="0 0 1200 662"
      className="mvCampus"
      role="group"
      aria-label="Sede da MOVVA em Araruama"
    >
      <Skyline />
      {rooms.map(([id], i) => {
        const row = seats.find((x) => x.seat === id);
        return (
          <Suite
            key={id}
            i={i}
            seat={row}
            selected={selected === i}
            onPick={() => pick(i)}
          />
        );
      })}
    </svg>
  );
}

function Screen({ i, c }: { i: number; c: string }) {
  return (
    <g transform="translate(144 57)">
      <rect
        width="104"
        height="61"
        rx="5"
        fill="#0d162a"
        stroke="#526581"
        strokeWidth="3"
      />
      <path d="M6 7h35" stroke={c} strokeWidth="2" />
      <circle cx="96" cy="7" r="2" fill={c} />
      {i === 0 ? (
        <>
          <path
            d="M13 48h78M15 40l17-12 12 9 17-16 10 5 17-12"
            stroke={c}
            strokeWidth="3"
            fill="none"
          />
          <circle cx="88" cy="14" r="4" fill={c} />
        </>
      ) : i === 1 ? (
        <>
          {[16, 25, 20, 36, 22, 29, 42].map((h, j) => (
            <rect
              key={j}
              x={12 + j * 12}
              y={52 - h}
              width="7"
              height={h}
              fill={c}
              opacity={0.42 + j * 0.09}
            />
          ))}
        </>
      ) : i === 2 ? (
        <>
          {[0, 1, 2].map((n) => (
            <g key={n} transform={`translate(${20 + n * 32} 32)`}>
              <circle r="12" fill="none" stroke="#364156" strokeWidth="5" />
              <circle
                r="12"
                fill="none"
                stroke={c}
                strokeWidth="5"
                strokeDasharray={`${25 + n * 15} 100`}
              />
            </g>
          ))}
        </>
      ) : i === 3 ? (
        <g transform="translate(52 32)" stroke={c} fill="none">
          <circle r="23" />
          <circle r="13" />
          <path d="M-32 0H32M0-23V23" opacity=".4" />
          <path
            className="mvSweep"
            d="M0 0L-5-22A23 23 0 0 1 22-6Z"
            fill={c}
            opacity=".6"
          />
          <circle cx="-12" cy="7" r="2" fill={c} />
        </g>
      ) : i === 4 ? (
        <>
          <rect x="9" y="15" width="84" height="31" rx="3" fill="#573765" />
          <path d="M46 21v20l17-10z" fill={c} />
          <path d="M9 51h85" stroke={c} strokeWidth="3" strokeDasharray="9 3" />
        </>
      ) : i === 5 ? (
        <>
          {seq(6).map((j) => (
            <path
              key={j}
              d={`M${10 + (j % 3) * 6} ${16 + j * 7}h${30 + ((j * 19) % 48)}`}
              stroke={j % 2 ? c : "#c7e1ff"}
              strokeWidth="3"
            />
          ))}
        </>
      ) : i === 6 ? (
        <>
          <path
            d="M5 26L34 14 61 23 94 13V40L61 53 39 41 5 55Z"
            fill="#34536e"
          />
          <path
            d="M9 40l14-9 14 2 13-7 14 11 25-13"
            stroke={c}
            strokeWidth="3"
            fill="none"
          />
          <circle cx="64" cy="37" r="5" fill="#e6ff60" />
        </>
      ) : (
        <>
          {seq(3).map((j) => (
            <g key={j}>
              <circle cx="15" cy={18 + 15 * j} r="5" fill={c} />
              <rect
                x="26"
                y={15 + 15 * j}
                width={60 - j * 10}
                height="6"
                rx="3"
                fill="#6486a2"
              />
            </g>
          ))}
        </>
      )}
    </g>
  );
}

function Suite({
  i,
  seat,
  selected,
  onPick,
}: {
  i: number;
  seat?: Seat;
  selected: boolean;
  onPick: () => void;
}) {
  const [, name, c] = rooms[i],
    busy = seat?.state === "running";
  const status = seat ? labels[seat.state] : "Aguardando";
  const lamp = busy
    ? c
    : seat?.state === "error"
      ? "#ff785c"
      : seat?.state === "stale"
        ? "#ffbe59"
        : "#8195a9";
  return (
    <g
      transform={`translate(${12 + (i % 4) * 295} ${i < 4 ? 82 : 432})`}
      className={"mvSuite" + (busy ? " busy" : "")}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={name + " · " + status}
      onClick={onPick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPick();
        }
      }}
    >
      <rect width="291" height="216" rx="6" fill="#19273a" />
      <path d="M0 0H291V146H0z" fill={c} opacity={busy ? 0.23 : 0.065} />
      <path d="M0 145H291V215H0z" fill="url(#mvTile)" />
      <path d="M0 145H291" stroke="#0b1426" strokeWidth="6" />
      <path
        d="M8 144V8H282V144"
        fill="none"
        stroke="#9ed7ff"
        strokeWidth="4"
        opacity=".13"
      />
      <path
        d="M30 42V144M73 42V144M116 42V144"
        stroke="#000"
        opacity=".19"
        strokeWidth="4"
      />
      <rect x="14" y="12" width="263" height="30" rx="5" fill="#0f1929" />
      <rect x="14" y="12" width="5" height="30" rx="2" fill={c} />
      <text x="28" y="33" fontSize="17" fontWeight="800" fill="#f6fbff">
        {name}
      </text>
      <circle cx="261" cy="27" r="5" fill={lamp} />
      <text
        x="248"
        y="31"
        textAnchor="end"
        fontSize="11.5"
        fontWeight="700"
        fill={seat?.state === "finished" || !seat ? "#c2cfe4" : lamp}
      >
        {status}
      </text>
      <path d="M154 44h84" stroke={c} strokeWidth="3" />
      <path d="M154 45h84l27 98H129z" fill={c} opacity={busy ? 0.22 : 0.06} />
      {i % 2 ? (
        <g>
          <rect x="26" y="57" width="70" height="38" fill="#131d30" />
          {seq(9).map((j) => (
            <rect
              key={j}
              x={30 + j * 7}
              y={68 - (j % 4) * 2}
              width="5"
              height={21 + (j % 4) * 2}
              fill={[c, "#556683", "#b8bcca"][j % 3]}
            />
          ))}
          <path d="M22 91H100" stroke="#ab755c" strokeWidth="6" />
        </g>
      ) : (
        <g>
          <rect
            x="32"
            y="55"
            width="56"
            height="39"
            fill="#10243d"
            stroke="#90abc1"
            strokeWidth="3"
          />
          <circle cx="69" cy="68" r="7" fill={c} />
          <path d="M34 88l19-20 13 14 8-6 12 15H34" fill="#3d787b" />
        </g>
      )}
      <rect
        x="100"
        y="175"
        width="169"
        height="22"
        rx="11"
        fill={c}
        opacity=".12"
      />
      <path d="M147 137v41M251 137v41" stroke="#13172c" strokeWidth="9" />
      <path d="M146 122H250L266 140H130Z" fill="#a77b64" />
      <path d="M130 140H266V148H130Z" fill="#6f5050" />
      <path d="M196 114v13m-13 0h26" stroke="#8092a2" strokeWidth="6" />
      <Screen i={i} c={c} />
      <path d="M154 132h46l4 5h-53z" fill="#cad2dd" />
      <path d="M234 119h12v13h-12z" fill={c} />
      <path d="M245 122h5v6h-5" stroke={c} strokeWidth="2" fill="none" />
      <Plant x={25} y={170} s={0.87} />
      {i === 4 ? (
        <g stroke="#0b1426" strokeWidth="4" fill="none">
          <path d="M265 113v66m-12 0 12-22 12 22" />
          <circle cx="265" cy="95" r="17" stroke="#ffe5fe" />
        </g>
      ) : (
        <Plant x={269} y={162} s={0.53} />
      )}
      <g transform="translate(65 186) scale(1.58)">
        <g
          className={busy ? "mvAtDesk" : seat?.motion || "mvIdle"}
          style={{ "--delay": -i * 2.17 + "s" } as React.CSSProperties}
          key={String(seat?.started) + ":" + seat?.state}
        >
          <Sprite i={i} c={c} />
        </g>
      </g>
      <rect
        className="mvBorder"
        x="2"
        y="2"
        width="287"
        height="212"
        rx="6"
        stroke={selected ? c : busy ? lamp : "#384963"}
        strokeWidth={selected ? 4 : 2}
        fill="none"
      />
    </g>
  );
}
