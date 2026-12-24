"use client";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { cities } from "../../lib/shared";
import type { Stage } from "./stage";

const join = "/?criar=1";
const chapters = [
  {
    word: "TREINE",
    screen: "treino",
    title: "O treino se ajusta ao seu dia.",
    text: "Diga como você está. A MOVVA monta caminhada, corrida leve ou descanso para hoje.",
  },
  {
    word: "CORRA",
    screen: "corrida",
    title: "Distância, tempo e ritmo. Ao vivo.",
    text: "Toque em correr e vá. O percurso se desenha enquanto você avança.",
  },
  {
    word: "PERGUNTE",
    screen: "coach",
    title: "Só tem 20 minutos? Fale com o coach.",
    text: "O Coach MOVVA responde sobre seu treino, sua semana e seu rendimento.",
  },
  {
    word: "REÚNA",
    screen: "comunidade",
    title: "Crie a comunidade da sua rua.",
    text: "Metas em grupo, mural, encontros e convites. Aberta para todos ou só para os seus.",
  },
  {
    word: "DESCUBRA",
    screen: "radar",
    title: "As provas perto de você.",
    text: "Data, cidade, valor de referência e a avaliação de quem já correu.",
  },
];
// A ordem segue a costa: é o caminho que a câmera percorre no relevo.
const coast: [string, number, number][] = [
  ["Saquarema", -22.93, -42.51],
  ["Araruama", -22.87, -42.34],
  ["Iguaba Grande", -22.84, -42.23],
  ["São Pedro da Aldeia", -22.84, -42.1],
  ["Cabo Frio", -22.88, -42.02],
  ["Arraial do Cabo", -22.97, -42.03],
  ["Búzios", -22.75, -41.88],
  ["Rio das Ostras", -22.53, -41.95],
  ["Casimiro de Abreu", -22.48, -42.2],
];
const manifesto = "Ninguém começa correndo dez quilômetros. Começa calçando o tênis.".split(" ");
const clamp = (v: number) => Math.min(1, Math.max(0, v));

// flat: vídeo usado só na versão sem 3D.
function Clip({ name, flat }: { name: string; flat?: boolean }) {
  return (
    <video
      data-clip
      data-flat={flat || undefined}
      muted
      loop
      playsInline
      preload="none"
      poster={`/app/${name}.jpg`}
      src={`/app/${name}.mp4`}
      aria-hidden="true"
      tabIndex={-1}
    />
  );
}

export default function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [still, freeze] = useState(false);
  const paused = useRef(false);
  const stage = useRef<Stage | null>(null);

  // Uma leitura de rolagem por quadro. Cada cena recebe o próprio progresso em --p.
  useEffect(() => {
    const page = root.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const scenes = [...page.querySelectorAll<HTMLElement>("[data-scene]")];
    const lights = [...page.querySelectorAll<HTMLElement>("[data-light]")];
    // Sem WebGL 2, com movimento reduzido ou economia de dados, fica a versão em HTML.
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    let alive = true,
      progress: WeakMap<Element, number> | undefined;
    const film = page.querySelector<HTMLVideoElement>("[data-film]")!;
    const deep = !calm.matches && !saver && !!document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (deep) {
      page.dataset.gl = "wait";
      film.src = "/app/corredora.mp4";
      film.play().catch(() => {});
      import("./stage")
        .then(async (m) => {
          const made = await m.createStage(page, chapters.map((c) => c.screen), () => {
            if (alive) page.dataset.gl = "on";
          });
          if (!alive) return made.dispose();
          stage.current = made;
          progress = m.progress;
          measure();
          for (const b of boxes) progress.set(b.el, clamp((y - b.top) / b.run));
        })
        .catch((e) => {
          console.warn("Versão 3D indisponível", e);
          if (alive) delete page.dataset.gl;
        });
    }
    let boxes: { el: HTMLElement; top: number; run: number; through: boolean }[] = [];
    let total = 1,
      y = scrollY,
      frame = 0,
      shown = -1;
    function measure() {
      total = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      boxes = scenes.map((el) => {
        const r = el.getBoundingClientRect(),
          through = el.dataset.scene === "through";
        // "through": do instante em que entra até sair. Demais: enquanto está preso na tela.
        return {
          el,
          through,
          top: r.top + scrollY - (through ? innerHeight : 0),
          run: Math.max(1, through ? r.height + innerHeight : r.height - innerHeight),
        };
      });
      wake();
    }
    function draw() {
      const gap = scrollY - y;
      y = calm.matches || Math.abs(gap) < 0.4 ? scrollY : y + gap * 0.16;
      for (const b of boxes) {
        const p = (y - b.top) / b.run;
        if (p < -0.4 || p > 1.4) continue;
        b.el.style.setProperty("--p", clamp(p).toFixed(4));
        progress?.set(b.el, clamp(p));
        if (b.el.dataset.steps) {
          const next = Math.min(chapters.length - 1, Math.floor(clamp(p) * chapters.length));
          if (next !== shown) setStep((shown = next));
        }
      }
      // Logo escuro quando a cena no topo da tela tem fundo claro.
      const top = lights.find((l) => l.getBoundingClientRect().top <= 40 && l.getBoundingClientRect().bottom > 40);
      page.dataset.ink = top && !(top.dataset.steps && shown === 1) ? "dark" : "light";
      const done = clamp(y / total);
      page.style.setProperty("--run", done.toFixed(4));
      const km = page.querySelector("[data-km]");
      if (km) km.textContent = (done * 5).toFixed(1).replace(".", ",");
      frame = y === scrollY ? 0 : requestAnimationFrame(draw);
    }
    function wake() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    const resize = new ResizeObserver(measure);
    resize.observe(page);
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", measure);

    paused.current = calm.matches;
    freeze(calm.matches);
    const watch = new IntersectionObserver(
      (list) => {
        for (const e of list) {
          const clip = e.target as HTMLVideoElement;
          clip.dataset.near = e.isIntersecting ? "1" : "";
          if (clip.dataset.flat && page.dataset.gl) continue;
          if (e.isIntersecting && !paused.current) clip.play().catch(() => {});
          else clip.pause();
        }
      },
      { rootMargin: "20% 0px" },
    );
    page.querySelectorAll("[data-clip]").forEach((v) => watch.observe(v));
    const reveal = new IntersectionObserver(
      (list) => list.forEach((e) => e.isIntersecting && e.target.classList.add("in")),
      { threshold: 0.25 },
    );
    page.querySelectorAll("[data-in]").forEach((v) => reveal.observe(v));

    // O telefone acompanha o cursor. Só onde existe cursor.
    const phone = page.querySelector<HTMLElement>("[data-phone]");
    function tilt(e: PointerEvent) {
      if (e.pointerType !== "mouse" || calm.matches) return;
      phone?.style.setProperty("--mx", (e.clientX / innerWidth - 0.5).toFixed(3));
      phone?.style.setProperty("--my", (e.clientY / innerHeight - 0.5).toFixed(3));
    }
    addEventListener("pointermove", tilt, { passive: true });
    page.dataset.live = "1";
    measure();
    return () => {
      alive = false;
      stage.current?.dispose();
      stage.current = null;
      cancelAnimationFrame(frame);
      resize.disconnect();
      watch.disconnect();
      reveal.disconnect();
      removeEventListener("scroll", wake);
      removeEventListener("resize", measure);
      removeEventListener("pointermove", tilt);
    };
  }, []);

  function toggle() {
    paused.current = !still;
    freeze(!still);
    stage.current?.pause(paused.current);
    root.current!.querySelectorAll<HTMLVideoElement>("[data-clip]").forEach((v) => {
      if (paused.current) v.pause();
      else if (v.dataset.flat && root.current!.dataset.gl) return;
      else if (v.dataset.near) v.play().catch(() => {});
    });
  }

  return (
    <div
      className="lp"
      ref={root}
      data-places={coast.map((c) => c[0]).join(";")}
      data-spots={coast.map((c) => c[1] + "," + c[2]).join(";")}
    >
      <video className="lpFilm" data-film muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />
      <div className="lpTop">
        <a href="/" aria-label="MOVVA, página inicial">
          <img src="/movva.svg?v=5" alt="" width={116} />
        </a>
        <a className="lpPill" href={join}>
          Criar conta
        </a>
      </div>
      <div className="lpRun" aria-hidden="true">
        <i>
          <b />
        </i>
        <span>
          <em data-km>0,0</em> km
        </span>
      </div>

      <main>
        <section className="lpHero" data-scene="pin">
          <div className="lpStick">
            <div className="lpFrame">
              <Clip name="ponte" flat />
            </div>
            <canvas className="lpView" data-view="hero" aria-hidden="true" />
            <h1>
              <span className="lpLine">
                <span>SEU RITMO.</span>
              </span>
              <span className="lpLine two">
                <span>SUA REGIÃO.</span>
              </span>
            </h1>
            <div className="lpLead">
              <p>O app de corrida e caminhada da MOVVA chega em janeiro de 2027.</p>
              <a className="lpCta" href={join}>
                Criar minha conta <ArrowRight size={20} />
              </a>
            </div>
            <button type="button" className="lpStill" onClick={toggle}>
              {still ? <Play size={16} /> : <Pause size={16} />}
              {still ? "Tocar vídeos" : "Pausar vídeos"}
            </button>
          </div>
        </section>

        <section className="lpWords" data-scene="pin">
          <div className="lpStick">
            <canvas className="lpView" data-view="runner" aria-hidden="true" />
            <svg viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
              <path
                pathLength={1}
                d="M-40 760C180 700 190 420 400 470s190 330 420 250 90-420 330-470 210 190 340 90"
              />
            </svg>
            <h2 aria-label={manifesto.join(" ")}>
              {manifesto.map((w, i) => (
                <span key={i} aria-hidden="true" style={{ "--i": i / manifesto.length } as CSSProperties}>
                  {w}{" "}
                </span>
              ))}
            </h2>
            <div className="lpShoe">
              <Clip name="pista" flat />
            </div>
          </div>
        </section>

        <section
          className="lpPhone"
          data-scene="pin"
          data-steps="1"
          data-light
          data-step={step}
          style={{ "--count": chapters.length } as CSSProperties}
          aria-label="O que você faz no app"
        >
          <div className="lpStick">
            {chapters.map((c, i) => (
              <div key={c.word} className="lpGiant" style={{ "--i": i } as CSSProperties} aria-hidden="true" data-on={i === step || undefined}>
                {c.word}
              </div>
            ))}
            <canvas className="lpView" data-view="phone" aria-hidden="true" />
            <div className="lpDevice" data-phone>
              <div className="lpBody">
                <div className="lpGlass">
                  {chapters.map((c, i) => (
                    <img
                      key={c.screen}
                      src={`/app/${c.screen}.webp`}
                      alt=""
                      width={603}
                      height={1311}
                      decoding="async"
                      data-at={i === step ? "on" : i < step ? "past" : "next"}
                    />
                  ))}
                </div>
              </div>
            </div>
            <div className="lpSay">
              {chapters.map((c, i) => (
                <article key={c.word} data-on={i === step || undefined}>
                  <h2>{c.title}</h2>
                  <p>{c.text}</p>
                </article>
              ))}
            </div>
            <div className="lpDots" aria-hidden="true">
              {chapters.map((c, i) => (
                <i key={c.word} data-on={i <= step || undefined} />
              ))}
            </div>
          </div>
        </section>

        <section className="lpWatch" data-scene="pin">
          <div className="lpStick lpWatchIn">
          <canvas className="lpView" data-view="watch" aria-hidden="true" />
          <div className="lpWrist" aria-hidden="true">
            <div className="lpBand" />
            <div className="lpCase">
              <span>Correr · 2/3</span>
              <b>12:48</b>
              <i>
                <u />
              </i>
              <div>
                <span>
                  <strong>2,27</strong>km
                </span>
                <span>
                  <strong>142</strong>bpm
                </span>
              </div>
            </div>
            <div className="lpBand low" />
          </div>
          <div className="lpWatchSay" data-in>
            <h2>
              DEIXE O
              <br />
              CELULAR
              <br />
              EM CASA.
            </h2>
            <p>Envie o treino ao Apple Watch e siga cada etapa no pulso. Na volta, ele se junta ao seu histórico.</p>
          </div>
          </div>
        </section>

        <section className="lpGrow" data-scene="pin">
          <div className="lpStick">
            <div className="lpWindow">
              <Clip name="juntos" />
            </div>
            <h2>
              <span>NINGUÉM</span>
              <span>CORRE SÓ.</span>
            </h2>
          </div>
        </section>

        <section className="lpCities" data-scene="pin" aria-label="Cidades onde a MOVVA começa">
          <div className="lpLand">
            <canvas className="lpView" data-view="land" aria-hidden="true" />
            <p>Começamos em casa, na Região dos Lagos.</p>
            <div className="lpPlace" aria-hidden="true">
              <span>
                <b data-index>01</b> / {String(coast.length).padStart(2, "0")}
              </span>
              <strong data-place>{coast[0][0]}</strong>
            </div>
          </div>
          <div className="lpBelt" data-still={still || undefined}>
            {[0, 1].map((n) => (
              <ul key={n} aria-hidden={n === 1 || undefined}>
                {cities.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            ))}
          </div>
        </section>

        <section className="lpEnd" data-scene="through">
          <div className="lpSea">
            <Clip name="mar" />
          </div>
          <div className="lpEndSay" data-in>
            <h2>
              VOCÊ ROLOU 5 KM.
              <br />
              AGORA CORRA UM.
            </h2>
            <a className="lpCta" href={join}>
              Criar minha conta <ArrowRight size={20} />
            </a>
            <p>É a mesma conta do app. Janeiro de 2027, para iPhone e Apple Watch.</p>
          </div>
        </section>
      </main>
      <div className="lpFoot" role="contentinfo">
        <span>
          <a href="/termos">Termos</a>
          <a href="/privacidade">Privacidade</a>
          <a href="/contato">Contato</a>
        </span>
        <span>Telas com dados de demonstração. Vídeos: Mixkit. Relevo: Mapzen, com dados SRTM (NASA/USGS) e ETOPO1 (NOAA).</span>
      </div>
    </div>
  );
}
