import { useEffect, useRef, useState } from "react";

type Reply<T> = { status: string; step?: number; filled?: string[]; day?: string; item?: T };
type Props<T> = {
  call: (action: string, fields?: any) => Promise<any>;
  event: string;
  update: (item: T) => void;
};
const steps = ["Buscando na internet", "Conferindo a página da prova", "Organizando as informações"];
const list = (l: string[]) => (l.length > 1 ? l.slice(0, -1).join(", ") + " e " + l.at(-1) : l[0]);

// Todos na página da prova veem a mesma busca. Só quem chega sem busca em andamento vê o botão.
export function LiveInfo<T>({ call, event, update }: Props<T>) {
  const [reply, set] = useState<Reply<T> | null>(null),
    [mine, own] = useState(false),
    [error, fail] = useState("");
  const latest = useRef(update);
  latest.current = update;
  const running = reply?.status === "running";
  useEffect(() => {
    let live = true;
    call("raceLiveStatus", { event }).then((r) => live && set(r), () => {});
    return () => void (live = false);
  }, [event]);
  useEffect(() => {
    if (!running) return;
    let live = true, misses = 0;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      try {
        const r: Reply<T> = await call("raceLiveStatus", { event });
        misses = 0;
        if (!live) return;
        set(r);
        if (r.status === "done" && r.item) latest.current(r.item);
      } catch {
        if (live && ++misses > 4) set({ status: "error" });
      }
    }, 2500);
    return () => { live = false; clearInterval(timer); };
  }, [running, event]);
  async function start() {
    fail("");
    own(true);
    set({ status: "running", step: 0 });
    try {
      set(await call("raceLive", { event, consent: true }));
    } catch (e) {
      const login = /Entre (na sua conta|novamente)/.test((e as Error)?.message);
      set({ status: "idle" });
      fail(login ? "Entre na sua conta para buscar. É grátis." : "A busca falhou, desculpa. Tente de novo em instantes.");
    }
  }
  if (!reply || reply.status === "off") return null;
  const step = Math.min(3, Math.max(1, reply.step ?? 1));
  if (running)
    return (
      <section className="liveInfo busy" role="status">
        <svg viewBox="0 0 300 64" aria-hidden="true">
          <path className="liRoad" d="M14 46C48 46 50 18 86 18S124 48 160 46 204 16 286 18" />
          <path className="liRun" pathLength={1} style={{ strokeDashoffset: 1 - [0.3, 0.62, 0.92][step - 1] }} d="M14 46C48 46 50 18 86 18S124 48 160 46 204 16 286 18" />
          <circle className="liDot" r="6"><animateMotion dur="3.2s" repeatCount="indefinite" path="M14 46C48 46 50 18 86 18S124 48 160 46 204 16 286 18" /></circle>
        </svg>
        <b>Buscando mais informações deste evento</b>
        <small>{steps[step - 1]}. {mine ? "Leva até um minuto." : "Outra pessoa já pediu. Os dados aparecem aqui assim que chegarem."}</small>
      </section>
    );
  if (reply.status === "done")
    return <p className="liveDone" role="status">Atualizado pela IA em {reply.day}{reply.filled?.length ? ": " + list(reply.filled) : ""}. {(reply.item as { price?: number | null } | undefined)?.price == null ? "Não achamos o preço, veja no site de inscrição." : "Confirme com a organização."}</p>;
  if (reply.status === "none")
    return <p className="liveDone" role="status">{mine ? "Desculpa, não achamos mudanças nesta prova. Uma nova busca libera em alguns dias." : `Busca feita em ${reply.day}, sem mudanças nesta prova.`}</p>;
  if (reply.status === "error")
    return <p className="liveDone" role="alert">A busca falhou, desculpa. Tente de novo em 10 minutos.</p>;
  if (reply.status === "limit")
    return <p className="liveDone" role="status">As buscas de hoje acabaram. Tente de novo amanhã.</p>;
  return (
    <section className="liveInfo">
      <button type="button" onClick={start}>Buscar mais informações em tempo real</button>
      <small>A IA confere preço, lotes, inscrições e se a prova mudou.</small>
      {error && <small role="alert">{error}</small>}
    </section>
  );
}
