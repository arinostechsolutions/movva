"use client";
// Pull-to-refresh for the installed PWA (standalone mode has no native gesture).
// Screens join in by listening to REFRESH and pushing their reload promise into event.detail.
import { useEffect, useRef, useState } from "react";
import Loader from "./Loader";

export const REFRESH = "movva:refresh";
export function onPullRefresh(fn: () => Promise<unknown>) {
  const listener = (e: Event) =>
    (e as CustomEvent<Promise<unknown>[]>).detail.push(fn());
  window.addEventListener(REFRESH, listener);
  return () => window.removeEventListener(REFRESH, listener);
}

const TRIGGER = 70,
  MAX = 110;
export default function PullRefresh() {
  const [pull, setPull] = useState(0),
    [busy, setBusy] = useState(false);
  const start = useRef<number | null>(null),
    distance = useRef(0),
    running = useRef(false);
  useEffect(() => {
    // Ignore gestures inside open dialogs or scrollable panels that are not at their top.
    const blocked = (t: EventTarget | null) => {
      for (
        let el = t as HTMLElement | null;
        el && el !== document.body;
        el = el.parentElement
      )
        if (el.matches("dialog,[role=dialog],.modal") || el.scrollTop > 0)
          return true;
      return false;
    };
    const down = (e: TouchEvent) => {
      start.current =
        !running.current &&
        window.scrollY <= 0 &&
        e.touches.length === 1 &&
        !blocked(e.target)
          ? e.touches[0].clientY
          : null;
    };
    const move = (e: TouchEvent) => {
      if (start.current === null) return;
      const dy = e.touches[0].clientY - start.current;
      if (dy <= 0 || window.scrollY > 0) {
        distance.current = 0;
        return setPull(0);
      }
      if (e.cancelable) e.preventDefault();
      distance.current = Math.min(MAX, dy * 0.5);
      setPull(distance.current);
    };
    const up = async () => {
      if (start.current === null) return;
      start.current = null;
      if (distance.current < TRIGGER) {
        distance.current = 0;
        return setPull(0);
      }
      running.current = true;
      setBusy(true);
      setPull(TRIGGER);
      const tasks: Promise<unknown>[] = [];
      window.dispatchEvent(new CustomEvent(REFRESH, { detail: tasks }));
      await Promise.allSettled([
        ...tasks,
        new Promise((r) => setTimeout(r, 600)),
      ]);
      running.current = false;
      distance.current = 0;
      setBusy(false);
      setPull(0);
    };
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", up);
    document.addEventListener("touchcancel", up);
    return () => {
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", up);
    };
  }, []);
  if (!pull && !busy) return null;
  return (
    <div
      className="pullRefresh"
      style={{
        height: pull,
        opacity: busy ? 1 : pull / TRIGGER,
        transition: start.current === null ? "height .2s, opacity .2s" : "none",
      }}
      aria-live="polite"
    >
      {busy ? (
        <Loader size="inline" label="Atualizando" />
      ) : (
        <span
          className="pullArrow"
          style={{ transform: `rotate(${pull >= TRIGGER ? 180 : 0}deg)` }}
        >
          ↓
        </span>
      )}
    </div>
  );
}
