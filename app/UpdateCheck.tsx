"use client";
// Reloads an open PWA when a new deploy is live, so users never keep old screens.
import { useEffect, useState } from "react";
import { onPullRefresh } from "./PullRefresh";

const current = process.env.APP_VERSION;
const KEY = "movva:reloaded-for";
async function latest(): Promise<string | undefined> {
  try {
    const r = await fetch("/api/version", { cache: "no-store" });
    return (await r.json()).version;
  } catch {
    return undefined;
  }
}
// Not while the person is typing or inside an open dialog.
function idle() {
  const el = document.activeElement;
  return (
    !document.querySelector("dialog[open]") &&
    !(
      el instanceof HTMLInputElement ||
      el instanceof HTMLTextAreaElement ||
      el instanceof HTMLSelectElement
    )
  );
}
export default function UpdateCheck() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    async function check(force = false) {
      const v = await latest();
      if (!v || !current || v === current) return;
      let tried: string | null = null;
      try {
        tried = sessionStorage.getItem(KEY);
      } catch {}
      // A reload that still shows the old build (cached HTML) must not loop.
      if (tried !== v && (force || idle())) {
        try {
          sessionStorage.setItem(KEY, v);
        } catch {}
        location.reload();
      } else setReady(true);
    }
    const onShow = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    const timer = setInterval(() => check(), 5 * 60_000);
    const off = onPullRefresh(() => check(true));
    return () => {
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
      clearInterval(timer);
      off();
    };
  }, []);
  if (!ready) return null;
  return (
    <button className="updateReady" onClick={() => location.reload()}>
      Nova versão disponível · Atualizar
    </button>
  );
}
