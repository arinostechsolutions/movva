import {hasKm,thisWeekend,type Plan} from "../lib/planner";
import CancelledBadge from "./CancelledBadge";
import Recommended from "./Recommended";
import { eventCity, priority } from "../lib/event-priority";
import Loader from "./Loader";
import { FindRace } from "./FindRace";
import { onPullRefresh } from "./PullRefresh";
import { useEffect, useRef, useState } from "react";
import { afterRace } from "../lib/navigation";
import {
  ArrowUpRight,
  ChevronRight,
  Clock3,
  MapPin,
  Star,
  Search,
  Sparkles,
  SlidersHorizontal,
  Flame,
  Megaphone,
} from "lucide-react";
import { api, cities, fmt, EventItem } from "../lib/shared";
import { eventUf, stateName, stateOptions, BRASIL } from "../lib/event-place";
import { clockRJ, cost, finished, stage, Opinion, Race } from "../lib/races";
import Feedback, { type Evidence } from "./Feedback";

const orgLink = (name: string) =>
  "/organizadora?nome=" + encodeURIComponent(name.trim());
function useClock() {
  const [now, tick] = useState(clockRJ());
  useEffect(() => {
    const t = setInterval(() => tick(clockRJ()), 30000);
    return () => clearInterval(t);
  }, []);
  return now;
}
function Score({ votes, score }: { votes: number; score: number | null }) {
  return (
    <span className="score">
      <Star size={16} fill={votes ? "currentColor" : "none"} />
      {votes
        ? score?.toFixed(1).replace(".", ",") +
          " de 5 · " +
          votes +
          (votes === 1 ? " avaliação" : " avaliações")
        : "Sem avaliações"}
    </span>
  );
}
const EVENTS = "/api/events",
  UPCOMING = EVENTS + "?scope=upcoming",
  PAGE = 20,
  MAX_AGE = 5 * 60_000;
// Last copy of a public list saved on the device, so reopening the app needs no request.
function cached(url: string): { at: number; body: {items: Race[]} } | null {
  try {
    const value = JSON.parse(localStorage.getItem("movva:" + url) || "null");
    return Number.isFinite(value?.at) && value.at <= Date.now() && Array.isArray(value.body?.items)
      ? value : null;
  } catch {
    return null;
  }
}
async function getJSON<T>(
  url: string,
  save = false,
  reload = false,
  signal?: AbortSignal,
): Promise<T> {
  // reload skips the browser HTTP cache (pull to refresh); the server cache still applies.
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, 15_000);
  signal?.addEventListener("abort", abort);
  try {
    const res = await fetch(url, {
      cache: reload ? "no-cache" : "default",
      signal: controller.signal,
    });
    const body = await res.json();
    if (!res.ok || (save && !Array.isArray(body?.items))) throw Error("Consulta indisponível");
    if (save && !controller.signal.aborted)
      try {
        localStorage.setItem(
          "movva:" + url,
          JSON.stringify({ at: Date.now(), body }),
        );
      } catch {}
    return body;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}
// Price filter in reais; only events with a listed price match a price option.
const CAPS = [30, 50, 80, 100, 150, 200];
function priceMatch(option: string, cents: number | null) {
  if (!option) return true;
  if (cents == null) return false;
  if (option === "free") return cents === 0;
  const [kind, reais] = option.split(":");
  return kind === "max" ? cents <= +reais * 100 : cents > +reais * 100;
}
const priceOptions = [
  ["free", "Gratuitos"],
  ...CAPS.map((v) => ["max:" + v, "Até R$ " + v]),
  ["over:" + CAPS.at(-1), "Acima de R$ " + CAPS.at(-1)],
];
const sponsored = (e: Race, now: string) =>
  e.registration !== "Cancelado" && !!e.info?.sponsoredUntil && e.info.sponsoredUntil >= now.slice(0, 10);
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export function Events({
  uf, setUf, city, locate, open, preferredCity, interests = [], plan, firstRace=false,
}: {
  uf: string; setUf: (uf: string) => void;
  city: string; locate: (city: string) => void;
  firstRace?:boolean; plan?:Plan; preferredCity?: string; interests?: string[];
  open: (e: Race) => void;
}) {
  const [km,distance]=useState(""),[weekend,week]=useState(false),[saved,favorites]=useState(false);
  const [runningOnly,filterRunning]=useState(firstRace);
  const [byDate, chronological] = useState(false);
  const [upcoming, set] = useState<Race[]>([]),
    [past, setPast] = useState<{ items: Race[]; next: string | null }>(),
    [orgs, setOrgs] = useState<{ name: string; races: number }[]>(),
    [shown, show] = useState(PAGE),
    [period, choose] = useState("Próximas"),
    [advanced, toggleAdvanced] = useState(false),
    [price, pick] = useState(""),
    [special, highlight] = useState(false),
    [series, filterSeries] = useState(false),
    [term, search] = useState(""),
    [msg, say] = useState<string>();
  const now = useClock();
  const [view, change] = useState("Eventos"),
    [query, find] = useState("");
  const [orgError, failOrgs] = useState(false);
  const [pastError, failPast] = useState(false);
  const [loadingPast, loading] = useState(false);
  const [linkError, failLink] = useState("");
  const [retry, reload] = useState(0);
  const pastRequest = useRef<AbortController | null>(null);
  const retryUpcoming = useRef<() => void>(() => {});
  const [linkAttempt, retryLink] = useState(0);
  useEffect(() => {
    let live = true;
    let current: AbortController | undefined;
    const params = new URLSearchParams(location.search);
    if (params.has("organizadoras")) change("Organizadoras");
    // Shows the copy saved on the phone and only asks the server when it is older than MAX_AGE.
    function refresh(force = false) {
      const saved = cached(UPCOMING);
      if (!force && saved && Date.now() - saved.at < MAX_AGE)
        return Promise.resolve();
      current?.abort();
      const request = current = new AbortController();
      return getJSON<{ items: Race[] }>(UPCOMING, true, force, request.signal)
        .then((data) => {
          if (live && !request.signal.aborted) {
            set(data.items);
            say("");
          }
        })
        .catch(() => {
          if (live && !request.signal.aborted) say("Não foi possível atualizar a agenda.");
        });
    }
    const saved = cached(UPCOMING);
    if (saved) {
      set(saved.body.items);
      say("");
    }
    retryUpcoming.current = () => {
      say(cached(UPCOMING) ? "" : undefined);
      void refresh(true);
    };
    refresh();
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    const off = onPullRefresh(() => {
      resetLists();
      return refresh(true);
    });
    return () => {
      live = false;
      current?.abort();
      off();
      window.removeEventListener("focus", onFocus);
    };
  }, [now.slice(0, 10)]);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("prova");
    if (!id) return;
    const request = new AbortController();
    failLink("");
    getJSON<{ item: Race | null }>(
      EVENTS + "?scope=item&id=" + encodeURIComponent(id), false, linkAttempt > 0, request.signal,
    ).then(({ item }) => {
      if (request.signal.aborted) return;
      const destination = afterRace(location.href, id);
      if (!destination) return;
      history.replaceState(null, "", destination.url);
      if (!destination.agenda) change("Organizadoras");
      if (item) open(item);
      else failLink("Esta prova não está mais disponível.");
    }).catch(() => {
      if (!request.signal.aborted && afterRace(location.href, id))
        failLink("Não foi possível abrir a prova. Confira o link ou tente novamente.");
    });
    return () => request.abort();
  }, [linkAttempt, open]);
  useEffect(() => () => {
    pastRequest.current?.abort();
    pastRequest.current = null;
  }, []);
  function resetLists() {
    pastRequest.current?.abort();
    pastRequest.current = null;
    loading(false);
    failPast(false);
    failOrgs(false);
    setPast(undefined);
    setOrgs(undefined);
    reload(n => n + 1);
  }
  useEffect(() => {
    if (view !== "Organizadoras" || orgs) return;
    const request = new AbortController();
    failOrgs(false);
    getJSON<{ items: { name: string; races: number }[] }>(
      EVENTS + "?scope=organizers", false, retry > 0, request.signal,
    )
      .then((d) => { if (!request.signal.aborted) setOrgs(d.items); })
      .catch(() => { if (!request.signal.aborted) failOrgs(true); });
    return () => request.abort();
  }, [view, orgs, retry]);
  function loadPast() {
    if (pastRequest.current) return;
    const request = pastRequest.current = new AbortController();
    loading(true);
    failPast(false);
    getJSON<{ items: Race[]; next: string | null }>(
      EVENTS +
        "?scope=past" +
        (past?.next ? "&cursor=" + encodeURIComponent(past.next) : ""),
      false, retry > 0 || pastError, request.signal,
    )
      .then((d) => {
        if (!request.signal.aborted)
          setPast({ items: [...(past?.items ?? []), ...d.items], next: d.next });
      })
      .catch(() => { if (!request.signal.aborted) failPast(true); })
      .finally(() => {
        if (pastRequest.current === request) {
          pastRequest.current = null;
          loading(false);
        }
      });
  }
  useEffect(() => show(PAGE), [period, uf, city, price, term, special, series, km, weekend, saved]);
  useEffect(() => {
    if (period === "Histórico" && !past) loadPast();
  }, [period, past, retry, now.slice(0, 10)]);
  // Events that finished after the upcoming list was saved show up in the history too.
  const races =
    period === "Histórico"
      ? [
          ...upcoming.filter((e) => !past?.items.some((p) => p.id === e.id)),
          ...(past?.items ?? []),
        ]
      : upcoming;
  const matches = (orgs ?? [])
    .filter((o) => normalize(o.name).includes(normalize(query.trim())))
    .map((o) => [o.name.toLowerCase(), o] as const);
  const inState = (e: Race) => uf === BRASIL || eventUf(e.city) === uf;
  const inPeriod = races.filter((e) => {
    const status = stage(e, now);
    return (
      (period === "Histórico"
        ? finished(e, now)
        : period === "Inscrições abertas"
          ? status === "Inscrições abertas"
          : !finished(e, now)) &&
      inState(e) &&
      (!city || eventCity(e.city) === city) &&
      normalize(
        [e.title, e.city, e.place, e.organizer, e.sport, e.info?.highlight, e.info?.highlightType, e.info?.circuit?.name, e.info?.circuit?.stage].join(" "),
      ).includes(normalize(term.trim()))
    );
  });
  const savedIds = new Set(plan?.favorites.map(e=>e.id));
  const similar = new Set(plan?.favorites.filter(e=>e.registration!=="Cancelado"&&!finished(e,now)).map(e=>e.city+"|"+e.sport));
  const useSaved = !preferredCity && !interests.length && similar.size>0;
  const relevance = (e: EventItem) => useSaved ? Number(similar.has(e.city+"|"+e.sport)) : priority(e,preferredCity,interests);
  const activeFilters = [price, km, special, series, weekend && period !== "Histórico", saved && plan].filter(Boolean).length;
  const results = inPeriod.filter(
    (e) => (!weekend||period==="Histórico"||thisWeekend(e.starts,now.slice(0,10))) &&
      (!runningOnly||(e.kind==="Prova"&&e.sport==="Corrida"&&e.registration!=="Cancelado")) &&
      (!saved||!plan||savedIds.has(e.id)) &&
      (!km||hasKm(e.info,Number(km))) && priceMatch(price, e.price) && (!special || !!e.info?.highlight) && (!series || !!e.info?.circuit),
  );
  if (period === "Histórico")
    results.sort((a, b) => b.starts.localeCompare(a.starts));
  // Paid placement: active sponsored events go first, then the usual date order.
  else
    results.sort(
      (a, b) => Number(sponsored(b, now)) - Number(sponsored(a, now)) ||
        (byDate ? 0 : relevance(b) - relevance(a)),
    );
  return (
    <section className="catalog">
      <h1 className="intro">Eventos</h1>
      {linkError && <div role="alert">{linkError}
        {new URLSearchParams(location.search).has("prova") &&
          <button className="more" onClick={() => retryLink(n => n+1)}>Tentar novamente</button>}
      </div>}
      <div className="directories" role="group" aria-label="Explorar eventos">
        {["Eventos", "Organizadoras"].map((x) => (
          <button key={x} aria-pressed={x === view} data-metric={x==="Organizadoras"?"orgs":undefined} onClick={() => change(x)}>
            {x === "Eventos" ? "Agenda" : x}
          </button>
        ))}
      </div>
      {view === "Eventos" && period !== "Histórico" && (preferredCity || interests.length > 0 || useSaved) && (
        <button className="adjustRadar" onClick={()=>chronological(!byDate)}>
          {byDate ? (useSaved ? "Priorizar cidades e esportes salvos" : "Ordenar por minhas preferências") : (useSaved ? "Com base nos salvos · Ver em ordem de data" : "Ver em ordem de data")}
        </button>
      )}
      {view === "Organizadoras" ? (
        <div className="orgList">
          <input
            type="search"
            aria-label="Buscar organizadora"
            placeholder="Organizadora ou assessoria"
            value={query}
            onChange={(e) => find(e.target.value)}
          />
          {orgError ? (
            <div role="alert">Não foi possível carregar as organizadoras.
              <button className="more" onClick={() => reload(n => n + 1)}>Tentar novamente</button>
            </div>
          ) : !orgs ? (
            <Loader size="section" label="Buscando organizadoras" />
          ) : (
            !matches.length && "Nenhuma organizadora encontrada."
          )}
          {matches.map(([key, o]) => (
            <a data-metric="org" className="orgRow" key={key} href={orgLink(o.name)}>
              <span>{o.name}</span>
              <em>
                {o.races} {o.races === 1 ? "prova" : "provas"}
              </em>
            </a>
          ))}
        </div>
      ) : (
        <>
          <p className="eventNotice">
            Agenda independente. A MOVVA não organiza provas nem vende
            inscrições.{" "}
            <a href="/termos#eventos" target="_blank" rel="noopener">
              Saiba mais
            </a>
          </p>
          <div className="tools">
            <label className="search">
              <Search />
              <input
                type="search"
                data-metric="search" aria-label="Buscar eventos"
                placeholder="Prova, circuito, local ou grupo"
                value={term}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <select aria-label="Estado dos eventos" value={uf} onChange={(e) => setUf(e.target.value)}>
              {stateOptions(races, uf).map(([value, count]) => (
                <option key={value} value={value}>{stateName(value)} ({count})</option>
              ))}
            </select>
            <select
              data-metric="city" aria-label="Cidade dos eventos"
              value={city}
              onChange={(e) => locate(e.target.value)}
            >
              <option value="">Todas as cidades</option>
              {[...new Set([...(uf === "RJ" || uf === BRASIL ? cities : []), city, ...races.filter(inState).map(r => eventCity(r.city))].filter(Boolean))].sort().map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <button type="button" className="specialToggle filterToggle"
              aria-expanded={advanced} aria-controls="eventFilters"
              onClick={() => toggleAdvanced(!advanced)}>
              <SlidersHorizontal />
              {advanced ? "Menos filtros" : "Mais filtros"}{activeFilters > 0 && " (" + activeFilters + ")"}
            </button>
          </div>
          <div id="eventFilters" inert={!advanced}>
            <div className="filterBody">
              <div className="tools">
                <select
                  data-metric="price" aria-label="Preço"
                  value={price}
                  onChange={(e) => pick(e.target.value)}
                >
                  <option value="">Todos os preços</option>
                  {priceOptions.map(([value, label]) => {
                    const n = inPeriod.filter((e) =>
                      priceMatch(value, e.price),
                    ).length;
                    return (
                      (n > 0 || value === price) && (
                        <option key={value} value={value}>
                          {label} ({n})
                        </option>
                      )
                    );
                  })}
                </select>
                <select data-metric="distance" aria-label="Distância da prova" value={km} onChange={e=>distance(e.target.value)}>
                  <option value="">Distância</option>
                  {[3,5,10,15,21,42].map(v=><option key={v} value={v}>{v} km</option>)}
                </select>
                <button
                  type="button"
                  data-metric="special" className="specialToggle"
                  aria-pressed={special}
                  onClick={() => highlight(!special)}
                >
                  <Sparkles />
                  Com diferencial
                </button>
                <button type="button" className="specialToggle" aria-pressed={series}
                  onClick={() => filterSeries(!series)}>
                  Circuitos
                </button>
              </div>
              <div className="agendaTools raceTools">
                {period!=="Histórico"&&<button data-metric="weekend" aria-pressed={weekend} onClick={()=>week(!weekend)}>Fim de semana</button>}
                {plan&&<button aria-pressed={saved} onClick={()=>favorites(!saved)}>Salvos</button>}
              </div>
              {km&&<p className="fine">Apenas provas com distância informada.</p>}
              {special && <p className="fine">Provas com algo além do básico, como percurso de terra, corrida infantil ou premiação especial. Confira a fonte ao abrir a prova.</p>}
              {series && <p className="fine">Etapas de circuitos identificadas na divulgação. Abra a prova para conhecer a série.</p>}
              {price && (
                <p className="fine">
                  Mostrando só eventos com preço informado. Confirme o valor e as
                  taxas no site de inscrição.
                </p>
              )}
            </div>
          </div>
          {runningOnly && <div className="radarExplain">
            <span>Abra uma corrida e toque em Salvar para guardar na agenda.</span>
            <button onClick={()=>filterRunning(false)}>Mostrar todos os eventos</button>
          </div>}
          <div className="periods">
            {["Próximas", "Inscrições abertas", "Histórico"].map((s) => (
              <button
                aria-pressed={period === s}
                key={s}
                data-metric={s==="Histórico"?"past":s==="Inscrições abertas"?"open":undefined} onClick={() => {if(s==="Histórico") filterRunning(false);choose(s)}}
              >
                {s}
              </button>
            ))}
          </div>
          {period !== "Histórico" && msg && <div role="alert">{msg}
            <button className="more" onClick={() => retryUpcoming.current()}>Tentar novamente</button>
          </div>}
          {period === "Histórico" && pastError && <div role="alert">Não foi possível carregar o histórico.
            <button className="more" onClick={loadPast}>Tentar novamente</button>
          </div>}
          {(period === "Histórico" ? !past && !pastError : msg === undefined) ? (
            <Loader size="section" label="Buscando provas" />
          ) : !results.length && (period === "Histórico" ? pastError : msg) ? null
          : !results.length ? (
            <div className="panel">Nenhum evento encontrado nesta seleção.
            {uf !== BRASIL && <button className="moreRadar" onClick={() => setUf(BRASIL)}>Buscar no Brasil todo</button>}
            <button className="moreRadar" onClick={()=>{filterRunning(false);week(false);favorites(false);distance("");pick("");locate("");filterSeries(false);highlight(false);search("");choose("Próximas")}}>Limpar filtros</button></div>
          ) : (
            <div className="raceGrid">
              {results.slice(0, shown).map((e) => {
                const status = stage(e, now);
                return (
                  <button
                    key={e.id}
                    data-metric="race" className="raceCard"
                    onClick={() => open(e)}
                  >
                    <span className="raceDate">
                      <strong>{e.starts.slice(8, 10)}</strong>
                      {fmt(e.starts, { month: "short" })}
                      <span>{e.starts.slice(0, 4)}</span>
                    </span>
                    <span className="raceInfo">
                      {status === "Cancelado" ? (
                        <>
                          <CancelledBadge kind={e.kind} />
                          <b>{e.title}</b>
                          <span className="meta"><MapPin />{e.city}</span>
                          <span className="venue">Ver aviso de cancelamento</span>
                        </>
                      ) : <>
                      <span className="badges">
                        {savedIds.has(e.id)&&<small>Salvo</small>}
                        <small
                          className={
                            status === "Inscrições abertas" ? "openBadge" : ""
                          }
                        >
                          {e.info?.unconfirmed
                            ? "Só divulgação"
                            : e.kind === "Treino" && status === "A confirmar"
                              ? "Treino"
                              : status}
                        </small>
                      </span>
                      <span className="badges">
                        {savedIds.has(e.id)&&<small>Salvo</small>}
                          <Recommended event={e}/>
                          {sponsored(e, now) && (
                            <small className="sponsoredBadge">
                              <Megaphone />
                              Patrocinado
                            </small>
                          )}
                          {e.hot && (
                            <small className="hotBadge">
                              <Flame />
                              Em alta
                            </small>
                          )}
                        </span>
                      <b>{e.title}</b>
                        {e.info?.circuit && <span className="meta">Circuito · {e.info.circuit.stage || e.info.circuit.name}</span>}
                      {e.info?.highlight && (
                        <span className="highlight">
                          <Sparkles />
                          {e.info.highlight}
                        </span>
                      )}
                      <span className="meta">
                        {!e.info?.proof && (
                          <>
                            <Clock3 />
                            {e.info?.unknown
                              ? "Hora a confirmar"
                              : e.starts.slice(11)}
                          </>
                        )}
                        <MapPin />
                        {e.city}
                      </span>
                      <span className="venue">
                        {e.info?.distance || e.place}
                      </span>
                      {!e.info?.proof && (
                        <span className="raceCost">{cost(e.price)}</span>
                      )}
                      {e.kind === "Prova" &&
                        status === "Realizado" &&
                        !e.info?.unconfirmed && (
                          <Score score={e.score} votes={e.votes} />
                        )}
                      </>}
                    </span>
                    <ChevronRight />
                  </button>
                );
              })}
            </div>
          )}
          {period !== "Histórico" && msg !== undefined && (
            <FindRace<Race> call={api} query={term} empty={!results.length} open={open} link={(url) => window.open(url, "_blank", "noopener")} />
          )}
          {results.length > shown ? (
            <button className="more" onClick={() => show(shown + PAGE)}>
              Mostrar mais ({results.length - shown})
            </button>
          ) : (
            period === "Histórico" &&
            past?.next && !pastError && (
              <button className="more" disabled={loadingPast} onClick={loadPast}>
                {loadingPast ? "Buscando provas…" : "Carregar provas anteriores"}
              </button>
            )
          )}
        </>
      )}{" "}
    </section>
  );
}

type Stats = {
  votes: number;
  score: number | null;
  average: number | null;
  total: number;
  races: number;
};
type Detail = {
  evidence?: Evidence;
  history: Opinion[];
  reviews: Opinion[];
  feedback: EventItem["feedback"];
  stats: Stats;
};
export function RaceDetails({
  event: e,
  name,
  join,
  children,
}: {
  children?: React.ReactNode;
  event: EventItem;
  name: string;
  join: () => void;
}) {
  const [detail, set] = useState<Detail>(),
    [stars, rate] = useState(0),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const status = stage(e, useClock()),
    done = status === "Realizado";
  const canReview = e.kind === "Prova" && done && !e.info?.unconfirmed;
  const load = () => api("opinions", { event: e.id }).then(set);
  useEffect(() => {
    load().catch((err) => say(err.message));
    // One view per event per device per day feeds the "Em alta" tag.
    const key = "movva:view:" + e.id + ":" + clockRJ().slice(0, 10);
    try {
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, "1");
        api("view", { event: e.id }).catch(() => {});
      }
    } catch {}
  }, [e.id]);
  const own = detail?.reviews.find((r) => r.mine);
  const until =
    status === "Em breve"
      ? e.opens
      : status === "Inscrições abertas"
        ? e.closes
        : null;
  return (
    <>
      {canReview && (
        <section
          className="community raceReview"
          aria-label="Avaliações da prova"
        >
          <h3>
            {own && own.status !== "rejected"
              ? "Sua avaliação"
              : "Como foi a prova?"}
          </h3>
          {detail && (detail.stats.votes > 0 ? <Score {...detail.stats} /> : !own && <p>Ainda sem notas. Seja quem começa.</p>)}
          {!name ? (
            <button className="cta" onClick={join}>
              Entrar para avaliar
            </button>
          ) : !detail ? (
            !msg && <Loader size="inline" label="Buscando avaliação" />
          ) : own?.status === "pending" ? (
            <p role="status">Sua avaliação aguarda revisão.</p>
          ) : own?.status === "approved" ? (
            <p role="status">Você deu {own.stars} de 5 estrelas.</p>
          ) : (
            <form
              onSubmit={async (ev) => {
                ev.preventDefault();
                const fields = new FormData(ev.currentTarget);
                wait(true);
                say("");
                try {
                  await api("rate", {
                    event: e.id,
                    stars,
                    comment: fields.get("comment"),
                    participated: fields.has("participated"),
                  });
                  await load();
                } catch (err: any) {
                  say(err.message);
                } finally {
                  wait(false);
                }
              }}
            >
              {own && (
                <p>
                  Sua avaliação não foi publicada. Revise o texto e envie
                  novamente.
                </p>
              )}
              <div className="stars" role="group" aria-label="Nota da prova">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={stars === n}
                    aria-label={n + (n === 1 ? " estrela" : " estrelas")}
                    data-metric="rate"
                    onClick={() => rate(n)}
                  >
                    <Star fill={n <= stars ? "currentColor" : "none"} />
                  </button>
                ))}
              </div>
              {stars > 0 && (
                <>
                  <label>
                    Seu comentário
                    <textarea
                      name="comment"
                      required
                      minLength={10}
                      maxLength={1000}
                      defaultValue={own?.comment}
                      rows={4}
                      placeholder="O que funcionou? O que poderia melhorar?"
                    />
                  </label>
                  <p className="fine">
                    Descreva sua experiência sem ataques ou dados pessoais.
                    Seu apelido, nota e comentário serão públicos após
                    revisão.
                  </p>
                  <label>
                    <input type="checkbox" name="participated" required />{" "}
                    Participei desta edição.
                  </label>
                  <button className="cta" disabled={busy || !stars}>
                    {busy ? (
                      <Loader size="inline" label="Enviando avaliação" />
                    ) : (
                      "Enviar avaliação"
                    )}
                  </button>
                </>
              )}
            </form>
          )}
          {msg && <p role="alert">{msg}</p>}
        </section>
      )}
      {children}
      <div className="badges">
        <small>
          {e.info?.unconfirmed ? "Realização não confirmada" : status}
        </small>
        {!e.info?.proof && <b>{cost(e.price)}</b>}
      </div>
      {until && (
        <p>
          {status === "Em breve"
            ? "Inscrições a partir de "
            : "Inscrições até "}
          {fmt(until, { dateStyle: "short" })} às {until.slice(11)}
        </p>
      )}
      {e.info?.whatsapp && (status==="Inscrições abertas"||status==="A confirmar") &&
        <a className="cta official" data-metric="official" target="_blank" rel="noopener noreferrer" href={e.info.whatsapp}>Inscrição pelo WhatsApp <ArrowUpRight/></a>}
      {!e.website && !e.info?.whatsapp && e.kind === "Prova" && e.registration !== "Cancelado" && e.starts >= clockRJ() && (
        <small>Link de inscrição não confirmado</small>
      )}
      {e.website && (
        <a
          data-metric="official" className="cta official"
          target="_blank"
          rel="noopener noreferrer"
          href={e.website}
        >
          {!e.info?.unconfirmed && ["Inscrições abertas", "A confirmar"].includes(status)
            ? e.price === 0 ? "Ver inscrição" : "Ver ingressos e preços"
            : "Página da prova"}
          <ArrowUpRight />
        </a>
      )}
      {e.organizer && (
        <p className="fine">
          Organização:{" "}
          <a data-metric="org" className="orgLink" href={orgLink(e.organizer)}>
            {e.organizer}
          </a>
        </p>
      )}
      {detail && !e.info?.unconfirmed && (
        <Feedback
          event={{ ...e, feedback: detail.feedback }}
          evidence={detail.evidence}
        />
      )}
      <section className="community">
        {detail && (
          <>
            {e.organizer && detail.stats.total > 0 && (
              <div className="orgScore">
                <b>Nota da organizadora</b>
                <Score
                  votes={detail.stats.total}
                  score={detail.stats.average}
                />
                <span>
                  Histórico de {detail.stats.races}{" "}
                  {detail.stats.races === 1 ? "prova" : "provas"}
                </span>
              </div>
            )}
            {detail.history.length > 0 && (
              <details>
                <summary>Outras provas da organizadora</summary>
                {detail.history.map((r) => (
                  <article key={r.id}>
                    <b>
                      {r.title} · {r.posted}
                    </b>
                    <div className="score">
                      {r.name} · {r.stars}/5
                    </div>
                    <p>{r.comment}</p>
                  </article>
                ))}
              </details>
            )}
            {detail.reviews.some((r) => r.status === "approved") && (
              <details>
                <summary>Comentários dos atletas</summary>
                {detail.reviews
                  .filter((r) => r.status === "approved")
                  .map((r) => (
                    <article key={r.id}>
                      <b>
                        {r.name}
                        {r.mine ? " (você)" : ""}
                      </b>{" "}
                      · {r.posted}
                      <div
                        className="score"
                        aria-label={r.stars + " de 5 estrelas"}
                      >
                        {"★".repeat(r.stars) + "☆".repeat(5 - r.stars)}
                      </div>
                      <p>{r.comment}</p>
                    </article>
                  ))}
              </details>
            )}{" "}
          </>
        )}
        {!canReview && msg && <p role="alert">{msg}</p>}
        {!done && e.registration !== "Cancelado" && (
          <a
            className="promoteLink"
            href={
              "/contato?assunto=destaque&prova=" +
              encodeURIComponent(e.title)
            }
          >
            É da organização? Quero minha prova no topo da lista →
          </a>
        )}
      </section>
    </>
  );
}
