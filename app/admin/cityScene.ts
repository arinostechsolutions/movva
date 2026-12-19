import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import type { Territory } from "../../lib/territory";
type Place = Territory["places"][number];
type Coord = { lat: number; lng: number };
const V = T.Vector3;
const cache = new Map<string, ArrayBuffer>();
async function streets(p: Coord, signal: AbortSignal) {
  const x = Math.floor(((p.lng + 180) * 16384) / 360),
    y = Math.floor(
      8192 * (1 - Math.asinh(Math.tan((p.lat * Math.PI) / 180)) / Math.PI),
    );
  const id = x + "/" + y;
  let bytes = cache.get(id);
  if (!bytes) {
    const root = (
      await (
        await fetch("https://tiles.openfreemap.org/planet", { signal })
      ).json()
    ).tiles[0];
    if (!root.startsWith("https://tiles.openfreemap.org/planet/"))
      throw Error();
    const response = await fetch(
      root.replace("{z}", "14").replace("{x}/{y}", id),
      { signal },
    );
    if (!response.ok) throw Error();
    bytes = await response.arrayBuffer();
    if (cache.size >= 12) cache.clear();
    cache.set(id, bytes);
  }
  const layers = new VectorTile(new PbfReader(new Uint8Array(bytes))).layers;
  function features(layer: string) {
    const l = layers[layer];
    return Array.from({ length: l?.length || 0 }, (_, i) =>
      l.feature(i).toGeoJSON(x, y, 14),
    );
  }
  return { water: features("water"), roads: features("transportation") };
}
function route(lines: T.Vector3[][], start: T.Vector3, end: T.Vector3) {
  const nodes = new Map<string, T.Vector3>(),
    adj = new Map<T.Vector3, Set<T.Vector3>>();
  for (const l of lines) {
    let prev: T.Vector3 | undefined;
    for (const p of l) {
      const id = Math.round(p.x) + ":" + Math.round(p.z);
      const v = nodes.get(id) || p;
      nodes.set(id, v);
      if (!adj.has(v)) adj.set(v, new Set());
      if (prev) {
        adj.get(v)!.add(prev);
        adj.get(prev)!.add(v);
      }
      prev = v;
    }
  }
  const closest = (p: T.Vector3) =>
    [...nodes.values()].sort(
      (a, b) => a.distanceToSquared(p) - b.distanceToSquared(p),
    )[0];
  const a = closest(start),
    b = closest(end);
  if (!a || !b) return [start, end];
  const open = new Set([a]),
    cost = new Map([[a, 0]]),
    back = new Map<T.Vector3, T.Vector3>();
  while (open.size) {
    const u = [...open].sort((x, y) => cost.get(x)! - cost.get(y)!)[0];
    open.delete(u);
    if (u === b) break;
    for (const v of adj.get(u)!) {
      const score = cost.get(u)! + v.distanceTo(u);
      if (score < (cost.get(v) ?? Infinity)) {
        cost.set(v, score);
        back.set(v, u);
        open.add(v);
      }
    }
  }
  if (!cost.has(b)) return [start, end];
  const path = [b];
  while (back.has(path[0])) path.unshift(back.get(path[0])!);
  return [start, ...path, end];
}
export function buildCity(
  el: HTMLDivElement,
  data: Territory,
  target: Place,
  freeze: boolean,
  select: (id: string) => void,
  phase: (s: string) => void,
  advance: () => void,
) {
  const abort = new AbortController(),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(39, 1, 1, 8000);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  el.appendChild(renderer.domElement);
  const control = new OrbitControls(camera, renderer.domElement);
  control.maxPolarAngle = 1.34;
  control.minDistance = 80;
  control.maxDistance = 1900;
  const project = (p: Coord) =>
    new V((p.lng - target.lng) * 102500, 0, (target.lat - p.lat) * 111200);
  const start = project(data.headquarters),
    end = new V();
  const ground = 0xe8e4d6;
  scene.background = new T.Color(0xcfe6ec);
  scene.fog = new T.Fog(0xcfe6ec, 680, 2000);
  const sun = new T.DirectionalLight(0xfff3d6, 2.15);
  sun.position.set(-250, 400, 100);
  scene.add(sun, new T.HemisphereLight(0xf4fcff, 0xffedd2, 1.85));
  const cube = new T.BoxGeometry(),
    sphere = new T.SphereGeometry(1, 9, 7),
    dummy = new T.Object3D();
  const parts = new Map<T.BufferGeometry, { m: T.Matrix4; c: T.Color }[]>();
  function shape(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    angle = 0,
  ) {
    dummy.position.set(x, y, z);
    dummy.rotation.y = angle;
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    if (!parts.has(g)) parts.set(g, []);
    parts.get(g)!.push({ m: dummy.matrix.clone(), c: new T.Color(c) });
  }
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    angle = 0,
  ) {
    shape(cube, x, y, z, w, h, d, c, angle);
  }
  function ball(x: number, y: number, z: number, r: number, c: number) {
    shape(sphere, x, y, z, r, r * 1.22, r, c);
  }
  function flush() {
    for (const [g, list] of parts) {
      const mesh = new T.InstancedMesh(
        g,
        new T.MeshStandardMaterial({ roughness: 0.86 }),
        list.length,
      );
      list.forEach(({ m, c }, i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, c);
      });
      scene.add(mesh);
    }
    parts.clear();
  }
  const labels: { e: HTMLButtonElement; p: T.Vector3; priority: number }[] = [];
  function label(text: string, p: T.Vector3, id: string, priority: number) {
    const e = document.createElement("button");
    e.textContent = text;
    e.className = "cityTag level" + priority;
    e.onclick = () => {
      if (id) select(id);
      else focus(p);
    };
    el.appendChild(e);
    labels.push({ p, e, priority });
  }
  function focus(p: T.Vector3) {
    control.target.set(p.x, 0, p.z);
    camera.position.set(p.x + 113, 132, p.z + 184);
    control.update();
  }
  focus(end);
  const resize = new ResizeObserver(() => {
    const w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  });
  resize.observe(el);
  block(0, -3, 0, 9000, 5, 9000, ground);
  const stores = data.places
    .filter(
      (p) => !p.brand && p.stage !== "Arquivado" && project(p).length() < 780,
    )
    .sort((a, b) => Number(b.id === target.id) - Number(a.id === target.id));
  const used = [start];
  function store(p: T.Vector3, c: number, hq: boolean) {
    const { x, z } = p,
      h = hq ? 35 : 19;
    block(x + 4, 0.1, z - 4, 37, 0.6, 31, 0xb8b7ac);
    block(x, 1, z, 37, 2, 32, 0xfaf5e6);
    block(x, h / 2 + 1, z, 31, h, 23, hq ? 0x263444 : 0xfff3dc);
    block(x, h + 2, z, 33, 2, 25, c);
    block(x, h + 3.4, z, 28, 1, 20, 0xcad3ce);
    block(x - 7, h + 5, z - 4, 7, 3, 5, 0xfafafa);
    for (let i = 0; i < (hq ? 3 : 1); i++) {
      block(x, 8 + i * 10, z + 11.7, 28, 8, 1, 0x30607b);
      block(x + 15.7, 8 + i * 10, z, 1, 8, 20, 0x477b90);
      for (let j = -1; j <= 1; j++)
        block(x + j * 7, 8 + i * 10, z + 12.4, 0.7, 8, 0.5, 0xe8dfcc);
    }
    block(x, 7, z + 12.7, 6, 11, 1, 0x182937);
    if (!hq)
      for (let j = 0; j < 9; j++)
        block(x - 14 + j * 3.5, 13, z + 14, 3.5, 2, 6, j % 2 ? 0xfffaf2 : c);
    else block(x, 31, z + 12, 29, 3, 1, 0xdbff18);
  }
  store(start, 0xdfff1d, true);
  label("M  •  Sede", start.clone().setY(41), "", 2);
  for (const p of stores) {
    const v = project(p),
      active = p.id === target.id;
    if (!active && used.some((s) => s.distanceTo(v) < 36)) {
      label("• " + p.name, v.clone().setY(26), p.id, 0);
      continue;
    }
    used.push(v);
    store(v, active ? 0xf76b39 : p.visit ? 0x19bba0 : 0x397cc3, false);
    label(p.name, v.clone().setY(32), p.id, active ? 3 : 1);
  }
  flush();
  const lines: T.Vector3[][] = [];
  let stopped = false,
    paused = freeze || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const people = [0xdcff20, 0xff7944].map((c) => {
    const g = new T.Group();
    function part(
      x: number,
      y: number,
      w: number,
      h: number,
      d: number,
      color: number,
    ) {
      const o = new T.Mesh(cube, new T.MeshStandardMaterial({ color }));
      o.position.set(x, y, 0);
      o.scale.set(w, h, d);
      g.add(o);
      return o;
    }
    part(0, 7, 4.7, 5, 3, c);
    part(0, 11, 4, 4, 4, 0xaa694d);
    part(0, 13, 5, 1.5, 5, 0x24384b);
    const legs = [
      part(-1.3, 2.8, 1.7, 5, 2, 0x203246),
      part(1.3, 2.8, 1.7, 5, 2, 0x203246),
    ];
    scene.add(g);
    g.visible = false;
    return { g, legs };
  });
  let trail: T.CatmullRomCurve3 | undefined,
    time = 0,
    follow = false,
    last = performance.now(),
    status = "";
  const finish = () => {
    const path = route(
      lines,
      start.clone().setZ(start.z + 17),
      new V(0, 0, 18),
    ).map((v) => v.clone().setY(1.4));
    trail = new T.CatmullRomCurve3(path, false, "centripetal");
    const mat = new T.MeshBasicMaterial({ color: 0xf86928 });
    scene.add(new T.Mesh(new T.TubeGeometry(trail, 240, 1.25, 6, false), mat));
    time = follow ? 0 : paused ? 12 : 9;
    flush();
  };
  streets(target, abort.signal)
    .then(({ roads, water }) => {
      if (stopped) return;
      const vec = ([lng, lat]: number[]) => project({ lat, lng });
      for (const f of water) {
        const g = f.geometry;
        for (const poly of g.type === "Polygon"
          ? [g.coordinates]
          : g.type === "MultiPolygon"
            ? g.coordinates
            : []) {
          const points = poly[0].map(vec).map((v) => new T.Vector2(v.x, -v.z));
          const mesh = new T.Mesh(
            new T.ShapeGeometry(new T.Shape(points)),
            new T.MeshBasicMaterial({ color: 0x60c5cf, side: T.DoubleSide }),
          );
          mesh.rotation.x = -Math.PI / 2;
          scene.add(mesh);
        }
      }
      const lots: { lot: T.Vector3; angle: number; h: number }[] = [];
      for (const f of roads) {
        const g = f.geometry,
          k = f.properties?.class;
        if (
          ![
            "service",
            "minor",
            "primary",
            "secondary",
            "tertiary",
            "trunk",
            "path",
          ].includes(k)
        )
          continue;
        for (const l of g.type === "LineString"
          ? [g.coordinates]
          : g.type === "MultiLineString"
            ? g.coordinates
            : []) {
          const path = l.map(vec);
          lines.push(path);
          for (let i = 1; i < path.length; i++) {
            const a = path[i - 1],
              b = path[i],
              dist = a.distanceTo(b),
              c = a.clone().lerp(b, 0.5),
              angle = Math.atan2(a.z - b.z, b.x - a.x);
            if (c.length() > 940 || dist < 0.2) continue;
            const width = k === "minor" ? 9 : k === "path" ? 4 : 13;
            block(c.x, 0.16, c.z, dist + 3, 0.4, width, 0x778491, angle);
            if (width === 13)
              block(c.x, 0.45, c.z, dist, 0.1, 0.55, 0xfde7a5, angle);
            const normal = new V(a.z - b.z, 0, b.x - a.x).normalize();
            for (let j = 13; j < dist; j += 36) {
              const pt = a.clone().lerp(b, j / dist);
              const side = Math.floor(j + i) % 2 ? 1 : -1;
              const lot = pt.clone().addScaledVector(normal, side * 23);
              if (used.some((u) => u.distanceTo(lot) < 33)) continue;
              const h = 9 + (Math.abs(Math.round(lot.z * 31)) % 19);
              lots.push({ lot, angle, h });
              const t = pt.clone().addScaledVector(normal, side * 10);
              block(t.x, 4, t.z, 1.4, 8, 1.4, 0x896448);
              ball(t.x, 9, t.z, 4.8, i % 2 ? 0x58a079 : 0x85b966);
            }
          }
        }
      }
      const seg = new T.Line3(),
        closest = new V();
      const occupied: T.Vector3[] = [];
      for (const { lot, angle, h } of lots) {
        if (
          occupied.some((v) => v.distanceToSquared(lot) < 500) ||
          lines.some((l) =>
            l.some(
              (v, i) =>
                i > 0 &&
                seg
                  .set(l[i - 1], v)
                  .closestPointToPoint(lot, true, closest)
                  .distanceToSquared(lot) < 270,
            ),
          )
        )
          continue;
        occupied.push(lot);
        block(
          lot.x,
          h / 2,
          lot.z,
          19,
          h,
          15,
          [0xc5ced4, 0xe7b893, 0x9ec9ce, 0xe6d7b7][h % 4],
          angle,
        );
        block(lot.x, h, lot.z, 20, 1, 16, h % 3 ? 0xfaf6e9 : 0xd79070, angle);
        for (let j = 5; j < h - 1; j += 7)
          block(lot.x, j, lot.z, 19.1, 2, 15.1, 0x738895, angle);
      }
      finish();
    })
    .catch(() => {
      if (!stopped) {
        phase("Ruas indisponíveis · trajeto ilustrativo");
        finish();
      }
    });
  function draw(now: number) {
    if (stopped) return;
    // A first RAF timestamp can precede construction during a scene change.
    const dt = T.MathUtils.clamp((now - last) / 1000, 0, 0.08);
    last = now;
    if (!paused && trail) {
      time += dt;
      if (time >= 28) {
        time = 0;
        advance();
      }
    }
    if (trail) {
      const t =
        time < 12
          ? time / 12
          : time < 17
            ? 1
            : time < 27
              ? (27 - time) / 10
              : 0;
      const v = trail.getPointAt(t);
      people.forEach(({ g, legs }, i) => {
        g.visible = true;
        g.position.copy(v);
        g.position.x += i ? 3 : -3;

        g.rotation.y = Math.atan2(
          trail!.getTangentAt(t).x,
          trail!.getTangentAt(t).z,
        );
        legs.forEach(
          (leg, j) =>
            (leg.rotation.x =
              t > 0 && t < 1 ? Math.sin(time * 15 + j * Math.PI) * 0.65 : 0),
        );
      });
      if (follow) focus(v);
      const next =
        (lines.length ? "Simulação · " : "Trajeto direto ilustrativo · ") +
        (time < 12 ? "Ida à loja" : time < 17 ? "Na loja" : "Volta à sede");
      if (next !== status) {
        status = next;
        phase(next);
      }
    }
    const boxes: number[][] = [];
    for (const { e, p, priority } of labels) {
      const v = p.clone().project(camera),
        x = ((1 + v.x) * el.clientWidth) / 2,
        y = ((1 - v.y) * el.clientHeight) / 2;
      const show =
        v.z < 1 &&
        v.z > 0 &&
        x > 26 &&
        x < el.clientWidth - 26 &&
        y > 25 &&
        y < el.clientHeight - 5 &&
        (!boxes.some(
          ([a, b]) => Math.abs(a - x) < 145 && Math.abs(b - y) < 36,
        ) ||
          priority === 3);
      e.hidden = !show;
      if (show) {
        boxes.push([x, y]);
        e.style.transform =
          "translate(" + x + "px," + y + "px) translate(-50%,-100%)";
      }
    }
    renderer.render(scene, camera);
  }
  labels.sort((a, b) => b.priority - a.priority);
  renderer.setAnimationLoop(draw);
  control.addEventListener("start", () => {
    follow = false;
  });
  return {
    pause: (v: boolean) => {
      paused = v;
    },
    tour: () => {
      time = 0;
      follow = true;
    },
    center: () => {
      follow = false;
      focus(end);
    },
    destroy: () => {
      stopped = true;
      abort.abort();
      renderer.setAnimationLoop(null);
      resize.disconnect();
      control.dispose();
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
      renderer.dispose();
      el.replaceChildren();
    },
  };
}
