import { useEffect, useRef, useState } from "react";

type Item = { id: string; title: string; city: string; starts: string; unknown?: boolean };
type Reply = { status: string; id?: string; step?: number; items?: Item[]; title?: string; url?: string };
type Props<T> = {
  call: (action: string, fields?: any) => Promise<any>;
  query: string;
  empty: boolean;
  open: (item: T) => void;
  link: (url: string) => void;
  // Procura uma prova que a pessoa já correu, para avaliar.
  past?: boolean;
};
const steps = ["Olhando no Radar", "Buscando na internet", "Conferindo a página da prova", "Organizando as informações"];
const route = "M34 168C70 168 66 128 104 128S150 168 188 150 196 92 232 84 286 88 292 46";
const day = (s: string) => s.slice(0, 10).split("-").reverse().join("/");

function Scene({ step, end }: { step: number; end?: string }) {
  const progress = end ? (end === "found" || end === "known" ? 1 : 0.42) : [0.12, 0.42, 0.72, 0.94][step] ?? 0.12;
  return (
    <svg className={"frScene " + (end || "busy")} viewBox="0 0 326 206" aria-hidden="true">
      <g className="frGrid">
        {[46, 92, 138, 184, 230, 276].map((x) => <path key={x} d={`M${x} 14V192`} />)}
        {[44, 88, 132, 176].map((y) => <path key={y} d={`M14 ${y}H312`} />)}
      </g>
      <path className="frRoad" d={route} />
      <path className="frRun" d={route} pathLength={1} style={{ strokeDashoffset: 1 - progress }} />
      {[[104, 128], [188, 150], [232, 84]].map(([x, y], i) => (
        <circle key={x} className={"frStop" + (progress > [0.25, 0.55, 0.78][i] ? " on" : "")} cx={x} cy={y} r="6" />
      ))}
      <g className="frFlag" transform="translate(292 46)"><path d="M0 0V-32" /><path className="cloth" d="M0-32H26L19-23.500 26-15H0Z" /></g>
      <circle className="frStart" cx="34" cy="168" r="7" />
      {!end && <g className="frLens"><circle r="25" /><path d="M18 18 34 34" /></g>}
    </svg>
  );
}

export function FindRace<T>({ call, query, empty, open, link, past }: Props<T>) {
  const [shown, show] = useState(false),
    [name, type] = useState(""),
    [place, locate] = useState(""),
    [step, move] = useState(-1),
    [reply, set] = useState<Reply | null>(null),
    [old, list] = useState<Item[] | null>(null),
    [offline, lost] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    run = useRef(0);
  const busy = step >= 0;
  useEffect(() => {
    if (shown && !dialog.current?.open) dialog.current?.showModal();
  }, [shown]);
  useEffect(() => () => void run.current++, []);
  const term = name.trim(), local = place.trim();
  useEffect(() => {
    if (!past || !shown) return;
    let live = true;
    // O botão da IA só volta depois que a busca na MOVVA responder.
    list(null);
    lost(false);
    const timer = setTimeout(() => call("racePast", { search: (term + " " + local).trim() }).then((r) => live && list(r.items), () => { if (live) { lost(true); list([]); } }), term ? 300 : 0);
    return () => { live = false; clearTimeout(timer); };
  }, [past, shown, term, local]);
  function start() {
    type(query.trim());
    set(null);
    move(-1);
    show(true);
  }
  function close() {
    run.current++;
    move(-1);
    dialog.current?.close();
    show(false);
  }
  async function search(web: boolean) {
    const ticket = ++run.current,
      live = () => ticket === run.current,
      wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    set(null);
    move(web ? 1 : 0);
    try {
      let [r] = (await Promise.all([
        call("raceFind", { request: { name: name.trim(), place: place.trim(), web, consent: true, ...(past ? { past } : {}) } }),
        wait(web ? 0 : 900),
      ])) as [Reply, unknown];
      const id = r.id;
      let misses = 0;
      for (const until = Date.now() + 90_000; live() && r.status === "running"; ) {
        move(Math.min(3, r.step ?? 1));
        if (Date.now() > until) throw Error();
        await wait(1500);
        if (!live()) return;
        try {
          r = await call("raceFindStatus", { id });
          misses = 0;
        } catch (e) {
          if (++misses > 3) throw e;
        }
      }
      if (!live()) return;
      if (r.status === "found") {
        move(3);
        await wait(700);
      }
      if (!live()) return;
      set(r);
    } catch (e) {
      if (live()) set({ status: /Entre (na sua conta|novamente)/.test((e as Error)?.message) ? "login" : "error" });
    } finally {
      if (live()) move(-1);
    }
  }
  const text: Record<string, [string, string]> = {
    found: ["Achamos sua prova!", past ? "Ela já está na MOVVA. Toque para avaliar." : "Ela já está no Radar, para você e para todo mundo."],
    known: ["Já temos na MOVVA", "Veja se é uma destas."],
    maybe: ["Achamos uma pista", "Encontramos esta página, mas não deu para confirmar a data. Por isso, não incluímos na MOVVA."],
    none: ["Poxa, não encontramos", "Desculpa! Procuramos na internet e não achamos essa prova " + (past ? "já realizada" : "com data marcada") + ". Confira o nome ou diga a cidade."],
    error: ["A busca falhou", "O problema foi do nosso lado, desculpa. Tente de novo em instantes."],
    login: ["Entre para procurar", "A busca é grátis e precisa da sua conta MOVVA."],
    limit: ["Chega de busca por hoje", "Você usou as buscas de hoje ou já tem uma em andamento. Tente mais tarde."],
  };
  const [title, note] = text[reply?.status ?? ""] ?? text.error;
  return (
    <>
      <section className={"findRace" + (empty ? " main" : "")}>
        <div><b>{past ? "Participou de alguma prova?" : "Não achou sua prova?"}</b><small>{past ? "Sua avaliação ajuda outros corredores." : "A gente procura na internet e inclui no Radar."}</small></div>
        <button type="button" onClick={start}>{past ? "Avalie aqui" : "Procurar prova"}</button>
      </section>
      {shown && (
        <dialog ref={dialog} className="frDialog" aria-label={past ? "Avaliar prova" : "Procurar prova"} onCancel={(e) => { e.preventDefault(); close(); }}>
          <button type="button" className="frClose" aria-label="Fechar" onClick={close}>×</button>
          {busy ? (
            <div className="frBody">
              <Scene step={step} />
              <h2 role="status">{steps[step]}</h2>
              <ol className="frSteps">
                {steps.map((s, i) => <li key={s} className={i < step ? "done" : i === step ? "now" : ""}><i aria-hidden="true" />{s}</li>)}
              </ol>
              <small>Pode levar até um minuto.</small>
            </div>
          ) : reply ? (
            <div className="frBody">
              <Scene step={0} end={reply.status} />
              <h2 role="status">{title}</h2>
              <p>{note}</p>
              {reply.items?.map((e) => (
                <button type="button" key={e.id} className="frItem" onClick={() => { close(); open(e as T); }}>
                  <b>{e.title}</b><small>{day(e.starts)}{e.unknown ? "" : " · " + e.starts.slice(11, 16)} · {e.city}</small>
                </button>
              ))}
              {reply.status === "maybe" && reply.url && (
                <button type="button" className="frItem" onClick={() => link(reply.url!)}><b>{reply.title}</b><small>{new URL(reply.url).hostname.replace(/^www\./, "")} · Data não confirmada</small></button>
              )}
              {reply.status === "known" && reply.step === undefined && <button type="button" className="frMain" onClick={() => search(true)}>Não é essa, procurar na internet</button>}
              {["none", "maybe", "error"].includes(reply.status) && <button type="button" className="frMain" onClick={() => (reply.status === "error" ? search(!!past) : set(null))}>{reply.status === "error" ? "Tentar de novo" : "Procurar de outro jeito"}</button>}
              {reply.status === "login" && <button type="button" className="frMain" onClick={() => location.assign("/?entrar=1")}>Entrar</button>}
              <button type="button" className="frLink" onClick={close}>{past ? "Fechar" : "Voltar ao Radar"}</button>
            </div>
          ) : (
            <form className="frBody" onSubmit={(e) => { e.preventDefault(); if (term.length > 2) search(!!past); }}>
              <h2>{past ? "Qual prova você correu?" : "Qual prova você procura?"}</h2>
              <label>Nome da prova<input value={name} onChange={(e) => type(e.target.value)} maxLength={100} placeholder="Ex. Corrida de São Sebastião" enterKeyHint="search" /></label>
              {past && old?.map((e) => (
                <button type="button" key={e.id} className="frItem" onClick={() => { close(); open(e as T); }}>
                  <b>{e.title}</b><small>{day(e.starts)} · {e.city}</small>
                </button>
              ))}
              {(!past || term.length > 2) && <>
              {past && <b className="frAsk">{!old ? "Procurando na MOVVA…" : offline ? "Não deu para procurar agora. Confira a conexão e digite de novo." : old.length ? "Não é nenhuma destas?" : "Ainda não temos essa prova."}</b>}
              <label>Cidade ou estado (opcional)<input value={place} onChange={(e) => locate(e.target.value)} maxLength={60} placeholder="Ex. Niterói, RJ" enterKeyHint="search" /></label>
              <button className="frMain" disabled={term.length < 3 || (past && (!old || offline))}>{past ? "Procurar com a IA" : "Procurar"}</button>
              <small>O que você escrever aqui vai para a IA da Anthropic, que faz a busca.</small>
              </>}
            </form>
          )}
        </dialog>
      )}
    </>
  );
}
