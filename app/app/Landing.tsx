"use client";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { cities } from "../../lib/shared";
import type { Stage } from "./stage";

const join = "/?criar=1";
const login = "/?entrar=1";
const menu = [
  ["recursos", "O app"],
  ["relogio", "Relógio"],
  ["comunidades", "Comunidades"],
  ["regiao", "Região"],
];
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
const crowd = [
  {
    tab: "Crie",
    screen: "g-inicio",
    title: "Crie a sua comunidade",
    text: "Dê nome, foto e cidade. Escolha se ela é aberta, com aprovação ou só por convite.",
  },
  {
    tab: "Engaje",
    screen: "g-mural",
    title: "Engaje seus amigos",
    text: "Treinos, conquistas e avisos no mural. Um toque em apoiar e a turma segue junto.",
  },
  {
    tab: "Dispute",
    screen: "g-ranking",
    title: "Entre no ranking",
    text: "Vale quem cumpre a própria meta da semana, e não só quem corre mais.",
  },
  {
    tab: "Marque",
    screen: "g-agenda",
    title: "Marque o próximo treino",
    text: "Dia, hora e lugar combinados. Quem vai confirma presença no app.",
  },
  {
    tab: "Convide",
    screen: "g-convite",
    title: "Chame todo mundo",
    text: "Mande o convite por link ou mostre o QR Code no fim do treino.",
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

// Telefone em HTML, usado quando não há 3D.
function Device({ screens, step }: { screens: string[]; step: number }) {
  return (
    <div className="lpDevice" data-phone>
      <div className="lpBody">
        <div className="lpGlass">
          {screens.map((name, i) => (
            <img
              key={name}
              src={`/app/${name}.webp`}
              alt=""
              width={603}
              height={1311}
              decoding="async"
              loading="lazy"
              data-at={i === step ? "on" : i < step ? "past" : "next"}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
function Soon({ store, path }: { store: string; path: string }) {
  return (
    <li>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={path} />
      </svg>
      <span>
        <em>Em breve na</em>
        {store}
      </span>
    </li>
  );
}

export default function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [group, setGroup] = useState(0);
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
          const made = await m.createStage(page, { phone: chapters.map((c) => c.screen), group: crowd.map((c) => c.screen) }, () => {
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
      frame = 0;
    const shown: Record<string, number> = {};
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
        const kind = b.el.dataset.steps;
        if (kind) {
          const n = kind === "phone" ? chapters.length : crowd.length;
          const next = Math.min(n - 1, Math.floor(clamp(p) * n));
          if (next !== shown[kind]) (kind === "phone" ? setStep : setGroup)((shown[kind] = next));
        }
      }
      // Logo escuro quando a cena no topo da tela tem fundo claro.
      const top = lights.find((l) => l.getBoundingClientRect().top <= 40 && l.getBoundingClientRect().bottom > 40);
      page.dataset.ink = top && !(top.dataset.steps === "phone" && shown.phone === 1) ? "dark" : "light";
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
    const phones = page.querySelectorAll<HTMLElement>("[data-phone]");
    function tilt(e: PointerEvent) {
      if (e.pointerType !== "mouse" || calm.matches) return;
      phones.forEach((phone) => {
        phone.style.setProperty("--mx", (e.clientX / innerWidth - 0.5).toFixed(3));
        phone.style.setProperty("--my", (e.clientY / innerHeight - 0.5).toFixed(3));
      });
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

  // Leva ao ponto da rolagem em que a aba está aberta.
  function open(i: number) {
    const el = root.current!.querySelector<HTMLElement>(".lpGroup")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollTo({
      top: el.getBoundingClientRect().top + scrollY + ((i + 0.5) / crowd.length) * (el.offsetHeight - innerHeight),
      behavior: calm ? "auto" : "smooth",
    });
  }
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
        <div className="lpNav">
          <div>
            {menu.map(([id, name]) => (
              <a key={id} href={"#" + id}>
                {name}
              </a>
            ))}
          </div>
          <a href={login}>Entrar</a>
          <a className="lpPill" href={join}>
            Criar conta
          </a>
        </div>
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
          id="recursos"
          data-steps="phone"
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
            <Device screens={chapters.map((c) => c.screen)} step={step} />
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

        <section className="lpWatch" id="relogio" data-scene="pin">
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

        <section
          className="lpGroup"
          id="comunidades"
          data-scene="pin"
          data-steps="group"
          data-light
          style={{ "--count": crowd.length } as CSSProperties}
        >
          <div className="lpStick">
            <canvas className="lpView" data-view="group" aria-hidden="true" />
            <Device screens={crowd.map((c) => c.screen)} step={group} />
            <div className="lpGroupSay">
              <h2>
                Crie comunidades.
                <br />
                Engaje seus amigos.
              </h2>
              <ul>
                {crowd.map((c, i) => (
                  <li key={c.tab} data-on={i === group || undefined}>
                    <button type="button" aria-current={i === group ? "step" : undefined} onClick={() => open(i)}>
                      <span>{c.tab}</span>
                      <b>{c.title}</b>
                    </button>
                    <div>
                      <p>{c.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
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

        <section className="lpCities" id="regiao" data-scene="pin" aria-label="Cidades onde a MOVVA começa">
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
            <p>
              Enquanto o app não chega às lojas, use a MOVVA pelo navegador. <a href={login}>Entrar na minha conta</a>
            </p>
            <ul className="lpStores">
              <Soon
                store="App Store"
                path="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"
              />
              <Soon
                store="Google Play"
                path="M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z"
              />
            </ul>
          </div>
        </section>
      </main>
      <div className="lpFoot" role="contentinfo">
        <span>
          <a href="/termos">Termos</a>
          <a href="/privacidade">Privacidade</a>
          <a href="/contato">Contato</a>
          <a href="/app/creditos.txt">Créditos</a>
        </span>
      </div>
    </div>
  );
}
