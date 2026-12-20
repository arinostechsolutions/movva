import { useEffect, useRef, useState } from "react";
import { actor, advance, paint, foreground, places } from "./loftMotion";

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
    "Inteligência de Mercado",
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

type Props = {
  seats: Seat[];
  selected: number;
  pick: (i: number) => void;
  paused?: boolean;
};
export function Campus({ seats, selected, pick, paused = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const controls = useRef<(HTMLButtonElement | null)[]>([]);
  const latest = useRef({ seats, paused });
  const [failed, fail] = useState(false);
  useEffect(() => {
    latest.current = { seats, paused };
  }, [seats, paused]);
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    if (!ctx) {
      fail(true);
      return;
    }
    const bg = new Image(),
      sheet = new Image();
    bg.src = "/loft.webp";
    sheet.src = "/loft-team.webp";
    const actors = rooms.map((_, i) => actor(i));
    const masks = foreground.map((path) => (path ? new Path2D(path) : null));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0,
      previous = 0,
      elapsed = 0,
      visible = false,
      ready = false,
      closed = false;
    let lastData: Seat[] | undefined;
    function draw(now: number) {
      if (!visible || closed || document.hidden || !ready || !ctx) return;
      timer = requestAnimationFrame(draw);
      if (now - previous < 1000 / 24) return;
      const dt = previous ? Math.min(0.1, (now - previous) / 1000) : 0;
      previous = now;
      const { seats, paused } = latest.current;
      const still = paused || reduced.matches;
      if (still && lastData === seats) return;
      lastData = seats;
      if (!still) elapsed += dt;
      ctx.clearRect(0, 0, 1536, 1024);
      for (const a of actors) {
        const row = seats.find((x) => x.seat === rooms[a.i][0]);
        advance(
          a,
          elapsed,
          dt,
          row?.state === "running",
          row?.motion === "mvBrief" && row.ended ? row.ended : "",
          still,
        );
        const control = controls.current[a.i];
        if (control) {
          control.style.left = a.x / 15.36 + "%";
          control.style.top = a.y / 10.24 + "%";
          control.style.zIndex = String(Math.round(a.y));
        }
      }
      for (const a of actors.sort((a, b) => a.y - b.y)) {
        paint(ctx, sheet, a);
        const mask = masks[a.i];
        if (mask) {
          ctx.save();
          ctx.clip(mask);
          ctx.globalAlpha = a.i === 4 ? 0.32 : 1;
          ctx.drawImage(bg, 0, 0);
          ctx.restore();
        }
      }
    }
    function resume() {
      cancelAnimationFrame(timer);
      previous = 0;
      lastData = undefined;
      if (ready && visible && !closed && !document.hidden)
        timer = requestAnimationFrame(draw);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      resume();
    });
    observer.observe(el);
    document.addEventListener("visibilitychange", resume);
    Promise.all([bg.decode(), sheet.decode()])
      .then(() => {
        ready = true;
        resume();
      })
      .catch(() => {
        if (!closed) fail(true);
      });
    return () => {
      closed = true;
      observer.disconnect();
      document.removeEventListener("visibilitychange", resume);
      cancelAnimationFrame(timer);
    };
  }, []);
  return (
    <div className="mvLoft" role="group" aria-label="Loft esportivo da MOVVA">
      <canvas ref={canvas} width="1536" height="1024" aria-hidden="true" />
      {failed && (
        <span role="alert">Não foi possível exibir os personagens.</span>
      )}
      {rooms.map(([id, name, c], i) => {
        const row = seats.find((x) => x.seat === id);
        const state = row ? labels[row.state] : "Aguardando";
        return (
          <button
            key={id}
            type="button"
            ref={(node) => {
              controls.current[i] = node;
            }}
            style={
              {
                left: places[i][2] / 15.36 + "%",
                top: places[i][3] / 10.24 + "%",
                "--accent": c,
              } as React.CSSProperties
            }
            onClick={() => pick(i)}
            aria-pressed={i === selected}
            aria-label={name + " · " + state}
            data-state={row?.state}
          >
            <span>{name}</span>
          </button>
        );
      })}
    </div>
  );
}
