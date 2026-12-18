import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { api } from "../lib/shared";
import "./ambassador-strip.css";

type Highlight = { code: string; name: string; photo: string };

export default function AmbassadorStrip() {
  const [people, setPeople] = useState<Highlight[]>();
  useEffect(() => {
    let active = true;
    api("ambSpotlight")
      .then(result => { if (active) setPeople(result.people); })
      .catch(() => {}); // A agenda continua disponível sem os destaques.
    return () => { active = false; };
  }, []);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!strip.current || !people || people.length < 2) return;
    const row = strip.current;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, last = 0, position = 0, cycle = 0, resume = 0;
    let visible = false, held = false, touching = false, hovering = false;

    function tick(now: number) {
      frame = 0;
      if (now >= resume) {
        position = (position + Math.min(now - last, 50) * 0.021) % cycle;
        row.scrollLeft = position;
      } else {
        position = row.scrollLeft;
      }
      last = now;
      frame = requestAnimationFrame(tick);
    }
    const update = () => {
      cancelAnimationFrame(frame);
      if (!cycle || !visible || held || touching || hovering || row.matches(":focus-within")) return;
      position = row.scrollLeft;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const measure = () => {
      const first = row.children[0] as HTMLElement;
      const end = row.children[people.length - 1] as HTMLElement;
      const width = end.offsetLeft + end.offsetWidth - first.offsetLeft;
      cycle = !motion.matches && width + 4 > row.clientWidth
        ? width + parseFloat(getComputedStyle(row).columnGap) : 0;
      row.classList.toggle("ambLoop", !!cycle);
      update();
    };
    const pause = () => { resume = performance.now() + 2400; };
    const start = () => { held = true; update(); };
    const release = () => { if (held) { held = false; pause(); update(); } };
    const enter = (e: PointerEvent) => { hovering = e.pointerType === "mouse"; update(); };
    const leave = () => { hovering = false; update(); };
    const focusOut = () => queueMicrotask(update);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    const size = new ResizeObserver(measure);
    const events = new AbortController();
    const options = { signal: events.signal, passive: true };
    row.addEventListener("pointerenter", enter, options);
    row.addEventListener("pointerleave", leave, options);
    row.addEventListener("pointerdown", start, options);
    window.addEventListener("pointerup", release, options);
    window.addEventListener("pointercancel", release, options);
    const touch = (e: TouchEvent) => {
      touching = e.touches.length > 0;
      pause();
      update();
    };
    row.addEventListener("touchstart", touch, options);
    row.addEventListener("touchend", touch, options);
    row.addEventListener("touchcancel", touch, options);
    row.addEventListener("wheel", pause, options);
    row.addEventListener("focusin", update, options);
    row.addEventListener("focusout", focusOut, options);
    motion.addEventListener("change", measure, options);
    size.observe(row);
    observer.observe(row);
    return () => {
      visible = false;
      events.abort();
      size.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [people]);
  if (!people) return null;
  if (!people.length) return (
    <section className="ambStrip">
      <a className="ambInvite" href="/embaixadores">
        <img src="/embaixador.svg" alt="" />
        <div>Quer representar a MOVVA?<span>Conheça o programa <ArrowUpRight size={16} /></span></div>
      </a>
    </section>
  );
  return (
    <section className="ambStrip" aria-label="Embaixadores MOVVA">
      <a href="/embaixadores">
        <h2>Quem movimenta a região</h2>
        <span>Ver todos <ArrowUpRight size={16} /></span>
      </a>
      <div ref={strip}>
        {[...people, ...people].map((p, i) => (
          <a key={i + p.code}
            aria-hidden={i >= people.length || undefined}
            tabIndex={i >= people.length ? -1 : undefined}
            href={"/embaixadores?perfil=" + p.code + "&origem=radar"} aria-label={"Ver perfil de " + p.name}>
            <span>{p.photo ? <img loading="lazy" src={p.photo} alt="" /> : p.name[0]}</span>
            <strong>{p.name.split(" ")[0]}</strong>
          </a>
        ))}
      </div>
    </section>
  );
}
