import * as T from "three";
import atlas from "./layers.json";
import { heroShader, layerShader, runnerShader, terrainShader } from "./shaders";

// Um renderizador para todas as cenas. Cada cena copia o quadro para o próprio canvas 2D,
// assim o 3D pode ficar entre o fundo e o texto de qualquer seção.
export type Stage = { pause(on: boolean): void; dispose(): void };
type View = {
  canvas: HTMLCanvasElement;
  section: HTMLElement;
  scene: T.Scene;
  camera: T.Camera;
  near: boolean;
  resize(w: number, h: number): void;
  update(p: number, time: number, dt: number): void;
};
export const progress = new WeakMap<Element, number>();

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const LIME = "#e3ff00";
const small = () => innerWidth <= 760 || (innerWidth <= 1000 && innerHeight > innerWidth);

export async function createStage(page: HTMLElement, screens: string[], onReady: () => void): Promise<Stage> {
  const gl = document.createElement("canvas");
  const renderer = new T.WebGLRenderer({ canvas: gl, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.setClearColor(0, 0);
  let ratio = Math.min(devicePixelRatio || 1, small() ? 1.75 : 1.6);
  const loader = new T.TextureLoader();
  const picture = async (url: string) => {
    const t = await loader.loadAsync(url);
    t.colorSpace = T.NoColorSpace;
    t.anisotropy = Math.min(small() ? 4 : 16, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const pointer = new T.Vector2(),
    aim = new T.Vector2();
  const move = (e: PointerEvent) => {
    if (e.pointerType === "mouse") aim.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  };
  addEventListener("pointermove", move, { passive: true });
  let speed = 0;
  const views: View[] = [];
  const slot = (name: string) => {
    const canvas = page.querySelector<HTMLCanvasElement>(`[data-view=${name}]`)!;
    return { canvas, section: canvas.closest("section") as HTMLElement, near: false };
  };

  // Estúdio: caixas de luz que viram reflexo no metal e no vidro.
  const studio = new T.Scene();
  studio.background = new T.Color("#0b0c0e");
  const softbox = (x: number, y: number, z: number, w: number, h: number, power: number, tint = "#ffffff") => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(tint).multiplyScalar(power), side: T.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    studio.add(m);
  };
  softbox(-5, 2, 3, 1.6, 7, 9);
  softbox(5, 1, 2, 0.7, 8, 14);
  softbox(0, 6, 0, 8, 2, 5);
  softbox(0, -5, 3, 7, 1, 1.6, LIME);
  softbox(2, 1, -6, 6, 4, 2.5);
  const pmrem = new T.PMREMGenerator(renderer);
  const reflections = pmrem.fromScene(studio, 0.03).texture;
  pmrem.dispose();

  // ---------- Vídeo com a máscara da corredora na metade de baixo ----------
  const film = page.querySelector<HTMLVideoElement>("[data-film]")!;
  const runnerMap = new T.VideoTexture(film);
  runnerMap.colorSpace = T.NoColorSpace;
  runnerMap.generateMipmaps = false;
  runnerMap.minFilter = T.LinearFilter;

  // ---------- 1. Abertura: fundo, título e corredora em planos separados ----------
  {
    const { canvas, section, near } = slot("hero");
    const words = document.createElement("canvas");
    const text = new T.CanvasTexture(words);
    text.colorSpace = T.NoColorSpace;
    text.generateMipmaps = false;
    text.minFilter = T.LinearFilter;
    const u = {
      uFilm: { value: runnerMap },
      uText: { value: text },
      uRes: { value: new T.Vector2(1, 1) },
      uP: { value: 0 },
      uTime: { value: 0 },
      uMouse: { value: pointer },
      uSpeed: { value: 0 },
      uSmall: { value: 0 },
    };
    const scene = new T.Scene();
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ ...heroShader, uniforms: u, transparent: true, depthTest: false }));
    quad.frustumCulled = false;
    scene.add(quad);
    const title = section.querySelector("h1")!;
    views.push({
      canvas, section, near, scene, camera: new T.Camera(),
      resize(w, h) {
        const d = Math.min(2, devicePixelRatio || 1);
        words.width = w * d;
        words.height = h * d;
        const c = words.getContext("2d")!;
        // Fundo opaco: cada canal guarda a cobertura das letras, com borda suave.
        c.fillStyle = "#000";
        c.fillRect(0, 0, words.width, words.height);
        c.scale(d, d);
        // Mesma posição do título em HTML: a troca não se percebe.
        title.querySelectorAll<HTMLElement>(".lpLine").forEach((line, i) => {
          const style = getComputedStyle(line),
            size = parseFloat(style.fontSize);
          c.font = `italic 400 ${size}px Anton`;
          const m = c.measureText("H"),
            rise = m.fontBoundingBoxAscent,
            fall = m.fontBoundingBoxDescent;
          const y = title.offsetTop + line.offsetTop + parseFloat(style.paddingTop) + (parseFloat(style.lineHeight) - rise - fall) / 2 + rise;
          c.globalCompositeOperation = "lighter";
          c.fillStyle = i ? "#0f0" : "#f00";
          c.fillText(line.textContent!, title.offsetLeft + line.offsetLeft, y);
          if (i) return;
          c.strokeStyle = "#00f";
          c.lineWidth = 2;
          c.strokeText(line.textContent!, title.offsetLeft + line.offsetLeft, y);
        });
        text.dispose();
        text.needsUpdate = true;
        u.uRes.value.set(w, h);
        u.uSmall.value = small() ? 1 : 0;
      },
      update(p, time) {
        u.uP.value = p;
        u.uTime.value = time;
        u.uSpeed.value = speed;
      },
    });
  }

  // ---------- 2. Manifesto: a corredora vira pontos e os pontos viram a rota ----------
  {
    const { canvas, section, near } = slot("runner");
    const cols = small() ? 130 : 200,
      rows = small() ? 300 : 460,
      count = cols * rows;
    const cell = new Float32Array(count * 2),
      seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      cell[i * 2] = ((i % cols) + 0.5) / cols;
      cell[i * 2 + 1] = (Math.floor(i / cols) + 0.5) / rows;
      for (let k = 0; k < 3; k++) seed[i * 3 + k] = Math.random();
    }
    const dots = new T.BufferGeometry();
    dots.setAttribute("position", new T.BufferAttribute(seed, 3));
    dots.setAttribute("cell", new T.BufferAttribute(cell, 2));
    const u = {
      uFilm: { value: runnerMap },
      uIn: { value: 0 },
      uRoute: { value: 0 },
      uTime: { value: 0 },
      uDot: { value: 1 },
      uPlace: { value: new T.Vector3(1.2, 0, 1) },
      uFade: { value: 1 },
      uSpan: { value: 3 },
    };
    const points = new T.Points(dots, new T.ShaderMaterial({ ...runnerShader, uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    points.frustumCulled = false;
    const scene = new T.Scene();
    scene.add(points);
    const camera = new T.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.z = 6;
    views.push({
      canvas, section, near, scene, camera,
      resize(w, h) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        const half = Math.tan((16 * Math.PI) / 180) * 6;
        u.uSpan.value = half * camera.aspect;
        u.uPlace.value.set(small() ? half * camera.aspect * 0.3 : half * camera.aspect * 0.56, small() ? -0.35 : -0.05, small() ? 0.95 : 1.1);
        u.uDot.value = (h / 860) * (small() ? 10 : 8.4);
        u.uFade.value = small() ? 0.75 : 1;
      },
      update(p, time) {
        u.uIn.value = ease(0, 0.2, p);
        u.uRoute.value = ease(0.62, 0.95, p);
        u.uTime.value = time;
        points.rotation.y = pointer.x * 0.35 + Math.sin(time * 0.3) * 0.12;
        points.rotation.x = -pointer.y * 0.08;
      },
    });
  }

  // ---------- 3. Telefone: a interface sai do vidro em camadas ----------
  {
    const { canvas, section, near } = slot("phone");
    const scene = new T.Scene();
    scene.environment = reflections;
    const camera = new T.PerspectiveCamera(26, 1, 0.1, 60);
    const W = 402 / 400,
      H = 874 / 400,
      R = 0.135;
    const outline = (w: number, h: number, r: number) => {
      const s = new T.Shape(),
        x = -w / 2,
        y = -h / 2;
      s.moveTo(x + r, y).lineTo(x + w - r, y).absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
      s.lineTo(x + w, y + h - r).absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
      s.lineTo(x + r, y + h).absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
      s.lineTo(x, y + r).absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
      return s;
    };
    const metal = new T.MeshPhysicalMaterial({ color: "#8d9196", metalness: 1, roughness: 0.24, clearcoat: 0.4 });
    const ink = new T.MeshPhysicalMaterial({ color: "#050506", metalness: 0.2, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });
    const phone = new T.Group();
    const add = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, parent: T.Object3D = phone) => {
      const mesh = new T.Mesh(g, m);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    const rim = 0.05;
    const slab = (w: number, h: number, r: number, depth: number, bevel: number) =>
      new T.ExtrudeGeometry(outline(w, h, r), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 20 });
    add(slab(W + rim, H + rim, R + rim / 2, 0.075, 0.016), metal, 0, 0, -0.105);
    add(new T.ShapeGeometry(outline(W + rim + 0.012, H + rim + 0.012, R + rim / 2), 20), ink, 0, 0, -0.012);
    const back = add(new T.ShapeGeometry(outline(W + rim, H + rim, R + rim / 2), 20), new T.MeshPhysicalMaterial({ color: "#121315", roughness: 0.42, metalness: 0.3, clearcoat: 0.5 }), 0, 0, -0.123);
    back.rotation.y = Math.PI;
    for (const [x, y, h] of [[1, 0.35, 0.2], [-1, 0.42, 0.13], [-1, 0.22, 0.13], [-1, 0.62, 0.07]] as const)
      add(new T.BoxGeometry(0.016, h, 0.036), metal, x * (W / 2 + rim / 2 + 0.02), y, -0.066);
    // Câmeras e marca nas costas.
    const lens = new T.CylinderGeometry(0.088, 0.088, 0.05, 40);
    lens.rotateX(Math.PI / 2);
    for (const y of [0.86, 0.6]) {
      add(lens, metal, 0.31, y, -0.145);
      add(new T.CircleGeometry(0.068, 40), ink, 0.31, y, -0.1712).rotation.y = Math.PI;
    }
    const mark = await picture("/app/marca.webp");
    const logo = add(new T.PlaneGeometry(0.62, 0.62 * (mark.image.height / mark.image.width)), new T.MeshBasicMaterial({ map: mark, transparent: true, toneMapped: false }), 0, -0.02, -0.1245);
    logo.rotation.y = Math.PI;
    add(new T.ShapeGeometry(outline(W, H, R), 20), new T.MeshBasicMaterial({ color: new T.Color().setRGB(0.965, 0.965, 0.969, T.SRGBColorSpace), toneMapped: false }), 0, 0, -0.008);
    const glass = add(new T.ShapeGeometry(outline(W, H, R), 20), new T.MeshPhysicalMaterial({ color: "#000", roughness: 0.03, metalness: 0, transparent: true, opacity: 0.09, envMapIntensity: 2.2, depthWrite: false }), 0, 0, 0.001);
    glass.renderOrder = 1;
    scene.add(phone);

    const plane = new T.PlaneGeometry(1, 1);
    const sheets = screens.map((name, chapter) => {
      const map = { value: null as T.Texture | null };
      picture(`/app/${name}-camadas.webp`).then((t) => {
        // Sobe para a placa já, e não no quadro em que a tela aparece.
        renderer.initTexture(t);
        map.value = t;
      });
      return (atlas as unknown as Record<string, number[][]>)[name].map(([x, y, w, h, ax, ay, aw, ah], i, all) => {
        const u = {
          uMap: map,
          uCrop: { value: new T.Vector4(ax, 1 - ay - ah, aw, ah) },
          uSize: { value: new T.Vector2(w, h) },
          uLift: { value: 0 },
          uAlpha: { value: 0 },
          uShade: { value: 0 },
        };
        const shade = new T.Mesh(plane, new T.ShaderMaterial({ ...layerShader, uniforms: { ...u, uShade: { value: 1 } }, transparent: true, depthWrite: false }));
        const sheet = new T.Mesh(plane, new T.ShaderMaterial({ ...layerShader, uniforms: u, transparent: true, depthWrite: false }));
        const px = (x + w / 2 - 201) / 400,
          py = (437 - y - h / 2) / 400;
        // 24 px de folga para a sombra e a borda do cartão.
        sheet.scale.set((w + 48) / 400, (h + 48) / 400, 1);
        shade.scale.copy(sheet.scale);
        shade.renderOrder = 2 + chapter * 2;
        sheet.renderOrder = 3 + chapter * 2 + i * 0.01;
        phone.add(shade, sheet);
        return { u, sheet, shade, px, py, order: i / Math.max(1, all.length - 1), chapter, wave: 0.5 + 0.5 * Math.sin(i * 0.85 + chapter * 1.7) };
      });
    });
    // giro x, y, z | posição x, y | escala
    const poses = small()
      ? [[0.1, -0.5, 0.05, 0, 0.1, 1], [0.24, 0.55, -0.06, 0, 0.1, 1], [0.06, -0.42, 0.04, 0, 0.1, 1], [0.28, 0.5, -0.05, 0, 0.1, 1], [0.16, -0.46, 0.05, 0, 0.1, 1]]
      : [[0.14, -0.62, 0.07, 0.1, 0, 1.02], [0.34, 0.68, -0.12, 0.15, 0, 1.08], [0.08, -0.55, 0.05, 0.1, 0, 1.02], [0.38, 0.6, -0.1, 0.12, 0, 1.06], [0.2, -0.64, 0.08, 0.1, 0, 1.04]];
    views.push({
      canvas, section, near, scene, camera,
      resize(w, h) {
        camera.aspect = w / h;
        camera.position.z = small() ? 9.6 : 6.7;
        camera.updateProjectionMatrix();
      },
      update(p, time) {
        const n = screens.length,
          at = clamp(p) * n;
        const i = Math.min(n - 1, Math.floor(at)),
          local = at - i;
        const next = Math.min(n - 1, i + 1),
          turn = ease(0.72, 1, local);
        const pose = poses[i].map((v, k) => mix(v, poses[next][k], turn));
        const flip = 1 - ease(0, 0.42, at);
        phone.rotation.set(pose[0] + pointer.y * -0.1, pose[1] + pointer.x * 0.22 - flip * Math.PI * 1.15, pose[2] + Math.sin(time * 0.7) * 0.012);
        phone.position.set(pose[3], pose[4] + (small() ? 0.22 : 0.02) - flip * 0.5 + Math.sin(time * 0.9) * 0.018, 0);
        phone.scale.setScalar(pose[5] * (1 - flip * 0.12));
        for (const list of sheets)
          for (const s of list) {
            const l = at - s.chapter,
              lag = s.order * 0.12;
            const first = s.chapter === 0,
              last = s.chapter === n - 1;
            const enter = first ? 1 : ease(-0.1 + lag, 0.16 + lag, l),
              leave = last ? 0 : ease(0.88 + lag * 0.4, 1.0 + lag * 0.4, l);
            const show = enter * (1 - leave),
              on = show > 0.002 && !!s.u.uMap.value;
            s.sheet.visible = on;
            s.shade.visible = false;
            if (!on) continue;
            const open = ease(first ? 0.42 : 0.24, 0.56, l) * (1 - (last ? 0 : ease(0.7, 0.9, l)));
            const lift = open * (0.2 + s.wave * 0.2) + (1 - enter) * 0.7;
            s.u.uLift.value = clamp(open * 1.2);
            s.shade.visible = open > 0.01;
            s.u.uAlpha.value = show;
            s.sheet.position.set(s.px * (1 + open * 0.12), s.py * (1 + open * (small() ? 0.06 : 0.1)) - leave * 0.12, 0.004 + lift);
            s.sheet.renderOrder = 3 + s.chapter * 2 + lift;
            s.shade.position.set(s.px + open * 0.05, s.py - open * 0.05, 0.003);
          }
      },
    });
  }

  // ---------- 4. Relógio ----------
  {
    const { canvas, section, near } = slot("watch");
    const scene = new T.Scene();
    scene.environment = reflections;
    const camera = new T.PerspectiveCamera(28, 1, 0.1, 60);
    const watch = new T.Group();
    const box = (w: number, h: number, r: number) => {
      const s = new T.Shape(),
        n = 72;
      // Superelipse: cantos contínuos, sem a quebra de um arco comum.
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2,
          c = Math.cos(a),
          q = Math.sin(a);
        const x = (Math.sign(c) * Math.abs(c) ** (2 / r) * w) / 2,
          y = (Math.sign(q) * Math.abs(q) ** (2 / r) * h) / 2;
        if (i) s.lineTo(x, y);
        else s.moveTo(x, y);
      }
      return s;
    };
    const steel = new T.MeshPhysicalMaterial({ color: "#2a2c2f", metalness: 1, roughness: 0.3 });
    const body = new T.Mesh(new T.ExtrudeGeometry(box(0.94, 1.12, 4.6), { depth: 0.16, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.06, bevelSegments: 8 }), steel);
    body.position.z = -0.12;
    const dome = new T.Mesh(new T.ShapeGeometry(box(0.98, 1.16, 4.6)), new T.MeshPhysicalMaterial({ color: "#000", roughness: 0.05, clearcoat: 1 }));
    dome.position.z = 0.1012;
    const crown = new T.Mesh(new T.CylinderGeometry(0.085, 0.085, 0.07, 36), steel);
    crown.rotation.z = Math.PI / 2;
    crown.position.set(0.55, 0.2, -0.03);
    const face = document.createElement("canvas");
    face.width = 512;
    face.height = 608;
    const dial = new T.CanvasTexture(face);
    dial.colorSpace = T.SRGBColorSpace;
    dial.anisotropy = 8;
    const screen = new T.Mesh(new T.PlaneGeometry(0.8, 0.95), new T.MeshBasicMaterial({ map: dial, toneMapped: false, transparent: true }));
    screen.position.z = 0.103;
    const loop = new T.CatmullRomCurve3(
      Array.from({ length: 60 }, (_, i) => {
        const a = 0.42 + (i / 59) * (Math.PI * 2 - 0.84);
        return new T.Vector3(0, Math.sin(a) * 1.02, Math.cos(a) * 0.98 - 0.98);
      }),
    );
    const strap = new T.Shape();
    strap.absellipse(0, 0, 0.035, 0.36, 0, Math.PI * 2, false, 0);
    const band = new T.Mesh(new T.ExtrudeGeometry(strap, { steps: 90, extrudePath: loop }), new T.MeshPhysicalMaterial({ color: LIME, roughness: 0.55, sheen: 1, sheenColor: new T.Color("#fff"), sheenRoughness: 0.5 }));
    watch.add(body, dome, crown, screen, band);
    scene.add(watch, new T.HemisphereLight("#fff", "#222", 1.4));
    const key = new T.DirectionalLight("#fff", 2.2);
    key.position.set(-2, 3, 4);
    scene.add(key);
    let second = -1;
    function paint(s: number, done: number) {
      const c = face.getContext("2d")!;
      const say = (t: string, x: number, y: number, size: number, color: string, weight = 700, align: CanvasTextAlign = "left") => {
        c.font = `${weight} ${size}px "Manrope Variable",sans-serif`;
        c.fillStyle = color;
        c.textAlign = align;
        c.fillText(t, x, y);
      };
      c.fillStyle = "#000";
      c.fillRect(0, 0, 512, 608);
      say("Corrida leve · 2/3", 40, 128, 38, "#fff");
      say(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, 34, 278, 146, LIME, 800);
      c.fillStyle = "#2a2c2e";
      c.beginPath();
      c.roundRect(40, 322, 432, 14, 7);
      c.fill();
      c.fillStyle = LIME;
      c.beginPath();
      c.roundRect(40, 322, 432 * done, 14, 7);
      c.fill();
      say((2.27 + (s - 768) * 0.0031).toFixed(2).replace(".", ","), 40, 432, 62, "#fff", 800);
      say("km", 40, 474, 32, "#b9bcc0");
      say(String(142 + (s % 5)), 472, 432, 62, "#fff", 800, "right");
      say("bpm", 472, 474, 32, "#b9bcc0", 700, "right");
      dial.needsUpdate = true;
    }
    views.push({
      canvas, section, near, scene, camera,
      resize(w, h) {
        camera.aspect = w / h;
        const m = small();
        const z = m ? 9.4 : 7.2;
        camera.position.set(0, 0, z);
        camera.updateProjectionMatrix();
        const half = Math.tan((14 * Math.PI) / 180) * z;
        watch.position.set(m ? 0 : -half * camera.aspect * 0.46, m ? half * 0.36 : 0, 0);
        watch.userData.y = watch.position.y;
        watch.scale.setScalar(m ? 1.12 : 1.45);
      },
      update(p, time) {
        watch.rotation.set(mix(0.5, -0.32, p) - pointer.y * 0.12, mix(-1.5, 0.75, ease(0, 1, p)) + pointer.x * 0.25, mix(0.32, -0.12, p));
        watch.position.y = watch.userData.y + mix(-0.5, 0.4, p);
        const now = 768 + Math.floor(time) % 120;
        if (now !== second) paint((second = now), clamp(0.2 + ((now - 768) / 120) * 0.7));
      },
    });
  }

  // ---------- 5. A região em relevo ----------
  {
    const { canvas, section, near } = slot("land");
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(36, 1, 0.05, 40);
    const relief = await picture("/app/relevo.webp");
    relief.generateMipmaps = false;
    relief.minFilter = T.LinearFilter;
    // Leitura na CPU para apoiar a rota e os marcos no terreno.
    const map = document.createElement("canvas");
    map.width = relief.image.width;
    map.height = relief.image.height;
    const c = map.getContext("2d", { willReadFrequently: true })!;
    c.drawImage(relief.image, 0, 0);
    const data = c.getImageData(0, 0, map.width, map.height).data;
    const wide = 10,
      deep = (10 * map.height) / map.width;
    const tall = 0.95;
    const height = (u: number, v: number) => {
      const x = clamp(Math.round(u * map.width), 0, map.width - 1),
        y = clamp(Math.round(v * map.height), 0, map.height - 1);
      return (data[(y * map.width + x) * 4] / 255) ** 2 * tall;
    };
    const north = (lat: number) => Math.asinh(Math.tan((lat * Math.PI) / 180));
    const spots = page.dataset.spots!.split(";").map((s) => {
      const [lat, lon] = s.split(",").map(Number);
      const u = (lon + 43.05) / 1.4,
        v = (north(-22.2) - north(lat)) / (north(-22.2) - north(-23.12));
      return new T.Vector3((u - 0.5) * wide, height(u, v), (v - 0.5) * deep);
    });
    const u = { uMap: { value: relief }, uTall: { value: tall }, uTime: { value: 0 }, uFocus: { value: new T.Vector2() }, uWide: { value: new T.Vector2(wide, deep) } };
    const grid = new T.PlaneGeometry(wide, deep, small() ? 220 : 380, small() ? 156 : 270);
    grid.rotateX(-Math.PI / 2);
    const ground = new T.Mesh(grid, new T.ShaderMaterial({ ...terrainShader, uniforms: u, transparent: true }));
    ground.frustumCulled = false;
    scene.add(ground);
    const path = new T.CatmullRomCurve3(spots.map((s) => new T.Vector3(s.x, 0, s.z)), false, "centripetal");
    const over = path.getSpacedPoints(420).map((q) => new T.Vector3(q.x, height(q.x / wide + 0.5, q.z / deep + 0.5) + 0.05, q.z));
    const smooth = over.map((q, i) => {
      let y = 0,
        n = 0;
      for (let k = -7; k <= 7; k++) if (over[i + k]) (y = Math.max(y, over[i + k].y)), n++;
      return new T.Vector3(q.x, y + 0.02, q.z);
    });
    const trail = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(smooth), 900, 0.009, 8), new T.MeshBasicMaterial({ color: "#fff", toneMapped: false }));
    scene.add(trail);
    const total = trail.geometry.index!.count;
    const head = new T.Mesh(new T.SphereGeometry(0.036, 24, 16), new T.MeshBasicMaterial({ color: "#fff", toneMapped: false }));
    scene.add(head);
    const pins = spots.map((s) => {
      const pin = new T.Group();
      const stem = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.5, 6), new T.MeshBasicMaterial({ color: LIME, toneMapped: false }));
      stem.position.y = 0.25;
      const top = new T.Mesh(new T.SphereGeometry(0.036, 20, 14), stem.material);
      top.position.y = 0.5;
      pin.add(stem, top);
      pin.position.copy(s);
      scene.add(pin);
      return pin;
    });
    // Fração do caminho em que cada cidade aparece.
    const marks = spots.map((s) => {
      let best = 0,
        d = 1e9;
      smooth.forEach((q, i) => {
        const e = (q.x - s.x) ** 2 + (q.z - s.z) ** 2;
        if (e < d) (d = e), (best = i);
      });
      return best / (smooth.length - 1);
    });
    const track = new T.CatmullRomCurve3(smooth.filter((_, i) => i % 12 === 0));
    const look = new T.Vector3(),
      eye = new T.Vector3();
    let current = -1;
    const label = section.querySelector<HTMLElement>("[data-place]")!,
      index = section.querySelector<HTMLElement>("[data-index]")!;
    const names = page.dataset.places!.split(";");
    views.push({
      canvas, section, near, scene, camera,
      resize(w, h) {
        camera.aspect = w / h;
        camera.fov = small() ? 50 : 36;
        camera.updateProjectionMatrix();
      },
      update(p, time) {
        const n = spots.length;
        // Pausa curta em cada cidade: a câmera desacelera na chegada.
        const at = clamp((p - 0.06) / 0.8) * (n - 1),
          i = Math.min(n - 2, Math.floor(at)),
          f = ease(0.12, 0.88, at - i);
        const s = mix(marks[i], marks[i + 1], f);
        const q = track.getPoint(clamp(s));
        const far = Math.max(1 - ease(0, 0.09, p), ease(0.88, 1, p));
        const angle = -0.5 + p * 1.15 + pointer.x * 0.12;
        const reach = mix(small() ? 3.4 : 2.7, small() ? 12.5 : 8.6, far);
        look.set(mix(q.x, 0.3, far), mix(q.y + 0.12, 0, far), mix(q.z, 0.35, far));
        eye.set(look.x + Math.sin(angle) * reach, look.y + mix(1.45, 7.2, far), look.z + Math.cos(angle) * reach);
        camera.position.copy(eye);
        camera.lookAt(look);
        // Desloca o assunto para longe do nome da cidade.
        camera.translateX(small() ? 0 : -0.34 * (1 - far));
        camera.translateY(small() ? -0.35 * (1 - far) : 0);
        u.uTime.value = time;
        u.uFocus.value.set(q.x, q.z);
        trail.geometry.setDrawRange(0, Math.floor((total * s) / 3) * 3);
        head.position.copy(q);
        const beat = 1 + Math.sin(time * 5) * 0.14;
        head.scale.setScalar(beat);
        const here = Math.round(i + f);
        pins.forEach((pin, k) => {
          const goal = k <= here && p > 0.05 ? 1 : 0.001;
          pin.scale.y += (goal - pin.scale.y) * 0.14;
        });
        if (here !== current) {
          current = here;
          label.textContent = names[here];
          index.textContent = String(here + 1).padStart(2, "0");
          label.classList.remove("in");
          void label.offsetWidth;
          label.classList.add("in");
        }
      },
    });
  }

  // ---------- Laço ----------
  let frame = 0,
    last = 0,
    time = 0,
    held = false,
    lastY = scrollY,
    slow = 0,
    ready = false,
    alive = true;
  function fit(v: View) {
    const w = v.canvas.clientWidth,
      h = v.canvas.clientHeight;
    if (!w || !h) return;
    v.canvas.width = Math.round(w * ratio);
    v.canvas.height = Math.round(h * ratio);
    v.resize(w, h);
  }
  function draw(v: View) {
    const w = v.canvas.width,
      h = v.canvas.height;
    if (gl.width !== w || gl.height !== h) renderer.setSize(w, h, false);
    renderer.render(v.scene, v.camera);
    const c = v.canvas.getContext("2d")!;
    c.globalCompositeOperation = "copy";
    c.drawImage(gl, 0, 0);
  }
  function tick(now: number) {
    frame = 0;
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    // Máquina lenta: menos resolução antes de menos quadros.
    if (now - last < 200) slow = now - last > 25 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45 && ratio > 1) {
      ratio = Math.max(1, ratio * 0.8);
      slow = 0;
      views.forEach(fit);
    }
    last = now;
    if (!held) time += dt;
    speed += (clamp((scrollY - lastY) / innerHeight / dt / 4, -1, 1) - speed) * 0.12;
    lastY = scrollY;
    pointer.lerp(aim, 0.06);
    let any = false;
    for (const v of views) {
      if (!v.near) continue;
      any = true;
      v.update(progress.get(v.section) ?? 0, time, dt);
      draw(v);
    }
    if (!ready && film.readyState >= 2) {
      ready = true;
      onReady();
    }
    if (any && !document.hidden) frame = requestAnimationFrame(tick);
  }
  const wake = () => {
    if (!frame && alive) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };
  await document.fonts.load("italic 400 80px Anton").catch(() => {});
  views.forEach(fit);
  // Compila antes de aparecer, sem travar a rolagem.
  await Promise.all(views.map((v) => renderer.compileAsync(v.scene, v.camera).catch(() => {})));
  // Um quadro de cada cena fora da vista: geometria e texturas sobem de uma vez.
  for (const v of views) {
    v.update(0.3, 0, 0);
    draw(v);
    await new Promise((r) => setTimeout(r));
  }
  const watchView = new IntersectionObserver((list) => {
    for (const e of list) {
      const v = views.find((x) => x.canvas === e.target);
      if (v) v.near = e.isIntersecting;
    }
    // O filme só roda enquanto alguma cena usa.
    if (views[0].near || views[1].near) {
      if (!held) film.play().catch(() => {});
    } else film.pause();
    wake();
  });
  views.forEach((v) => watchView.observe(v.canvas));
  let size = innerWidth + "x" + innerHeight;
  const resize = () => {
    // No celular a barra do navegador muda a altura a cada rolagem. Só a largura importa.
    const now = small() && matchMedia("(pointer: coarse)").matches ? innerWidth + "x" : innerWidth + "x" + innerHeight;
    if (now === size) return;
    size = now;
    views.forEach(fit);
    wake();
  };
  addEventListener("resize", resize);
  document.addEventListener("visibilitychange", wake);
  gl.addEventListener("webglcontextlost", () => page.removeAttribute("data-gl"));
  return {
    pause(on) {
      held = on;
      if (on) film.pause();
      else if (views[0].near || views[1].near) film.play().catch(() => {});
      wake();
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(frame);
      watchView.disconnect();
      removeEventListener("resize", resize);
      removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", wake);
      for (const v of views)
        v.scene.traverse((o) => {
          const m = o as T.Mesh;
          m.geometry?.dispose();
          for (const x of [m.material].flat()) x?.dispose();
        });
      reflections.dispose();
      runnerMap.dispose();
      renderer.dispose();
    },
  };
}
