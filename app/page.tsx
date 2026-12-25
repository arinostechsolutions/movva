"use client";
import {Battles} from "./Battles";
import "./battles.css";
import { LiveInfo } from "./LiveInfo";
import { FindRace } from "./FindRace";
import {Bell,CalendarCheck} from "lucide-react";
import { tabUrl } from "../lib/navigation";
import {CommunityOffers} from "./CommunityOffers";
import Movva1000 from "./Movva1000";
import {Inbox,NextUp,Progress,Regional,SaveRace,Schedule,changeFavorite,notices} from "./Agenda";
import {clockRJ,stage as raceStage} from "../lib/races";
import CancelledBadge from "./CancelledBadge";
import AmbassadorStrip from "./AmbassadorStrip";
import { states, eventUf, stateName, BRASIL } from "../lib/event-place";
import { eventCity, priority } from "../lib/event-priority";
import Discovery, { readPreferences, rememberPreferences, type Preferences } from "./Discovery";
import Directory from "./equipes/Directory";
import { ArrowRight, SlidersHorizontal, Ticket, Flag, UsersRound } from "lucide-react";
import "./discovery.css";
import "./radar-pitch.css";
import "./welcome.css";
import type { WeatherData } from "../lib/weather";
import Recommended from "./Recommended";
import Loader from "./Loader";
import PullRefresh, { onPullRefresh } from "./PullRefresh";
import UpdateCheck from "./UpdateCheck";
import {firstPaths,type FirstChoice} from "../lib/metrics";
import {useScreen, track, step, optedOut} from "./CountActions";
import NavIcon from "./NavIcon";
import { useInstall } from "./Install";
import { Events, RaceDetails } from "./Events";
import { LegalLinks } from "./LegalLinks";
import Challenges from "./Challenges";
import Account, { CompleteProfile } from "./Account";
import Feedback from "./Feedback";
import Recommendations from "./Recommendations";
import RaceInfo from "./RaceInfo";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import "./motion.css";

import { cost } from "../lib/races";
import {
  MapPin,
  ChevronDown,
  ArrowUpRight,
  Footprints,
  Bike,
  Waves,
  Mountain,
  PersonStanding,
  CalendarDays,
  Clock3,
  ChevronRight,
  X,
  Sun,
} from "lucide-react";
import {
  api,
  upload,
  cities,
  isCity,
  sports,
  fmt,
  Data,
  EventItem,
  needsDetails,
} from "../lib/shared";
const tabs = ["Início", "Desafios", "Perfil", "Eventos", "Comunidade"] as const;
const tabOrder = [0, 3, 1, 4, 2];
const sportIcons = [Footprints, PersonStanding, Bike, Waves, Mountain, Sun];
function Filter({
  value,
  items,
  set,
  label,
  location = false,
}: {
  value: string;
  items: string[];
  set: (x: string) => void;
  label: string;
  location?: boolean;
}) {
  return (
    <label className="filter">
      {location && <MapPin size={17} />}
      {value}
      <ChevronDown size={16} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {items.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
function Weather({ city }: { city: string }) {
  const [w, set] = useState<WeatherData | null>();
  useEffect(() => {
    let live = true;
    function refresh() {
      return fetch("/api/weather?city=" + encodeURIComponent(city))
        .then((r) => r.json())
        .then((v) => {
          if (live) set(v);
        })
        .catch(() => {
          if (live) set(null);
        });
    }
    set(undefined);
    refresh();
    const t = setInterval(refresh, 900000);
    const off = onPullRefresh(refresh);
    return () => {
      live = false;
      off();
      clearInterval(t);
    };
  }, [city]);
  return (
    <section className="scene">
      <div className="illustration" />
      <div className="weather">
        <div className="over">
          <span className="dot" />
          {w?.stale ? "Última leitura em" : "Agora em"} {city}
        </div>
        {w ? (
          <>
            <div className="temp">
              <div className="reading">
                <strong>{w.temp}°</strong>
                <img
                  className="skyIcon"
                  src={"/clima/" + w.icon + ".svg"}
                  alt=""
                  width="84"
                  height="84"
                />
              </div>
              <span>
                <b>{w.weather}</b>
                <span className="row">
                  <img
                    src="/clima/vento.svg"
                    alt="Vento"
                    width="24"
                    height="24"
                  />
                  {w.wind} km/h{" "}
                  <img
                    src="/clima/umidade.svg"
                    alt="Umidade"
                    width="22"
                    height="22"
                  />
                  {w.humidity}%
                </span>
              </span>
            </div>
            <small>
              {w.stale ? "Dados desatualizados" : "Atualizado"} às {w.updated}
            </small>
            {w.window && (
              <div className="window">
                <img src="/clima/amanhecer.svg" alt="" width="44" height="44" />
                <div>
                  Melhor horário para treinar<b>{w.window}</b>
                </div>
              </div>
            )}
          </>
        ) : w === null ? (
          <h2>Clima indisponível</h2>
        ) : (
          <Loader size="section" label="Consultando previsão" />
        )}
      </div>
    </section>
  );
}
// Without close the modal is required: no X, Esc or backdrop dismissal.
function Modal({
  close,
  children,
  label,
}: {
  close?: () => void;
  children: React.ReactNode;
  label?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      className="movvaDialog"
      ref={ref}
      aria-label={label}
      onCancel={(e) => (close ? close() : e.preventDefault())}
      onClick={(e) => close && e.target === ref.current && close()}
    >
      <div className="popup">
        {close && (
          <button className="close" aria-label="Fechar" onClick={close}>
            <X />
          </button>
        )}
        {children}
      </div>
    </dialog>
  );
}
export default function Home() {
  const install = useInstall();
  const [tab, select] = useState(0),
    [city, locate] = useState<string>(cities[0]),
    [filter, filterBy] = useState("Todas as cidades"),
    [uf, setUf] = useState("RJ"),
    [sport, choose] = useState("Modalidades");
  const [data, set] = useState<Data>(),
    [modal, show] = useState<EventItem | "join" | "register" | "profile" | null>(null),
    [message, say] = useState("");
  const [pendingSlot, requestSlot] = useState<string | null>(null);
  const [returnRace, remember] = useState<EventItem | null>(null);
  const [panel,viewPanel]=useState<"agenda"|"alerts"|null>(null);
  const [saveAfterLogin,queueSave]=useState(false);
  const [complete, setComplete] = useState(false);
  const [expanded, expand] = useState(false);
  const [prefs, personalize] = useState<Preferences>();
  const [first,begin]=useState<string|null>(null);
  const [picking,pick]=useState(false);
  const [destination,prioritize]=useState<FirstChoice>();
  useEffect(()=>{
    if(first!==null && !optedOut()) void api("firstStep",{choice:"shown"}).catch(()=>{});
  },[first]);
  async function startPath(choice:FirstChoice){
    if(picking)return;
    pick(true);
    if(!optedOut()){
      // A delayed metrics request must not trap the user in the dialog.
      await Promise.race([api("firstStep",{choice}).catch(()=>{}),new Promise(r=>setTimeout(r,2000))]);
    }
    begin(null);
    pick(false);
    if(choice==="skip"){show(returnRace);remember(null);return}
    remember(null);
    const tab=choice==="race"?3:choice==="challenge"?1:4;
    go(tab);
    prioritize(choice);
  }
  const [welcome, invite] = useState(false);
  const checked = useRef(false);
  useEffect(() => {
    if (!data || checked.current) return;
    checked.current = true;
    if (new URLSearchParams(location.search).has("ativarPerfil")) {
      if (data.profile) location.replace("/embaixadores?configurar=1");
      else show("join");
      return;
    }
    if (new URLSearchParams(location.search).get("conta") === "excluir") {
      show(data.profile?.email ? "profile" : "join");
      return;
    }
    if (data.profile || data.name || tab !== 0 || modal) return;
    if (new URLSearchParams(location.search).has("criar")) {show("register");return}
    if (new URLSearchParams(location.search).has("entrar")) {show("join");return}
    if(new URLSearchParams(location.search).has("equipe")) {show("join");return}
    if(new URLSearchParams(location.search).has("amigo") || new URLSearchParams(location.search).has("convite")) {show("register");return}
  }, [data, tab, modal]);
  const version=useRef(0);
  async function load(){
    const request=++version.current;
    const fresh=await api("load", { invite: new URLSearchParams(location.search).get("convite") });
    if(request===version.current){
      if (fresh.profile?.email) {
        const url = new URL(location.href);
        if (url.searchParams.has("amigo") || url.searchParams.has("convite")) {
          url.searchParams.delete("amigo");
          url.searchParams.delete("convite");
          history.replaceState(null, "", url);
        }
      }
      set(fresh);
    }
  }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  function notify(m: string) {
    say(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => say(""), 5000);
  }
  useEffect(() => {
    if (
      new URLSearchParams(location.search).has("agenda") ||
      new URLSearchParams(location.search).has("organizadoras") ||
      new URLSearchParams(location.search).has("prova")
    )
      select(3);
    if (new URLSearchParams(location.search).has("desafio") || new URLSearchParams(location.search).has("desafios")) select(1);
    if (new URLSearchParams(location.search).has("clube")) select(2);
    if (new URLSearchParams(location.search).has("equipes")) select(4);
    const stored = readPreferences();
    personalize(stored);
    try {
      const saved = stored?.city || localStorage.getItem("city") || "";
      const selected = localStorage.getItem("eventCity") || saved;
      if (isCity(saved)) locate(saved);
      const place = localStorage.getItem("eventUf") || "RJ";
      if (place === BRASIL || place in states) setUf(place);
      if (isCity(selected)) {
        locate(selected);
        if (place === BRASIL || place === "RJ") filterBy(selected);
      }
    } catch {
      locate(cities[0]);
    }
    // Guarda o convite de amigo por 7 dias, caso a pessoa se cadastre depois.
    const friend = new URLSearchParams(location.search).get("amigo");
    if (friend) api("invited", { amigo: friend }).catch(() => {});
    load().catch((e) => say(e.message));
    if ("serviceWorker" in navigator) {
      if (process.env.NODE_ENV === "production")
        navigator.serviceWorker.register("/sw.js");
      else
        navigator.serviceWorker.getRegistration().then((r) => r?.unregister());
    }
    const refresh = () => {
      if (document.visibilityState === "visible") load().catch(() => {});
    };
    const off = onPullRefresh(load);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      off();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useScreen(tab);
  const screen = useRef<HTMLDivElement>(null);
  const previousTab = useRef(tab);
  useLayoutEffect(() => {
    const direction = Math.sign(tabOrder.indexOf(tab) - tabOrder.indexOf(previousTab.current));
    previousTab.current = tab;
    if (!direction || !screen.current?.animate ||
        !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    const entry = screen.current.animate(
      [{ opacity: 0.55, transform: `translateX(${direction * 12}px)` },
       { opacity: 1, transform: "translateX(0)" }],
      { duration: 230, easing: "cubic-bezier(.2,.8,.2,1)" },
    );
    return () => entry.cancel();
  }, [tab]);
  useEffect(()=>{
    if(!data || data.profile || data.name) return;
    function visit(){if(!document.hidden) step("funnelVisit")}
    visit();
    document.addEventListener("visibilitychange",visit);
    return ()=>document.removeEventListener("visibilitychange",visit);
  },[data,tab]);
  function go(i: number) {
    prioritize(undefined);
    const url = tabUrl(location.href, i, !!(data?.name || data?.profile));
    history.replaceState(null, "", url);
    expand(false);
    select(i);
    show(null);
    window.scrollTo(0, 0);
  }
  const master = data?.partners.find((p) => p.master);
  const interests = prefs?.activities ?? data?.profile?.activities ?? [];
  function savePreferences(value: Preferences) {
    personalize(value);
    selectCity(value.city);
    choose("Modalidades");
    if (!rememberPreferences(value)) notify("Preferências válidas só nesta visita.");
  }
  function selectCity(value: string) {
    filterBy(value);
    expand(false);
    if (isCity(value)) locate(value);
    try {
      localStorage.setItem("eventCity", value);
    } catch { /* Session only */ }
  }
  function selectState(value: string) {
    setUf(value);
    selectCity("Todas as cidades");
    try {
      localStorage.setItem("eventUf", value);
    } catch { /* Session only */ }
  }
  const inState = (e: { city: string }) => uf === BRASIL || eventUf(e.city) === uf;
  const cityOptions = [...new Set(["Todas as cidades", ...(uf === "RJ" || uf === BRASIL ? cities : []), filter,
    ...(data?.events.filter(inState).map(e => eventCity(e.city)) ?? [])])];
  const highlight = data?.slots[0];
  const sponsor = data?.partners.find(p => p.id === highlight?.sponsor);
  const events = data?.events.filter(
    (e) =>
      inState(e) &&
      (filter === "Todas as cidades" || eventCity(e.city) === filter) &&
      (sport === "Modalidades" ||
        (sport === "Minhas modalidades" &&
          interests.includes(e.sport)) ||
        e.sport === sport),
  ).sort((a,b) => priority(b, prefs?.city, interests) - priority(a, prefs?.city, interests));
  if (!data && !message) return <Loader />;
  const alerts=data?notices(data,clockRJ()):[];
  const eventMeta = modal && typeof modal === "object" && (
    <>
      <SaveRace key={modal.id} event={modal} plan={data?.plan} reload={load} login={()=>{remember(modal);queueSave(true);show("join")}}/>
      <p className="row">
        <CalendarDays />
        {fmt(modal.starts, { dateStyle: "full" })}
        {modal.info?.unknown
          ? modal.info.proof
            ? ""
            : " · Hora a confirmar"
          : " às " + modal.starts.slice(11, 16)}
      </p>
      <p className="row">
        <MapPin />
        {[modal.place, modal.city].filter(Boolean).join(", ")}
      </p>
      {!modal.info?.unconfirmed && (
        <Recommendations key={modal.id} event={modal.id} ambassador={!!data?.profile?.ambassadorBadge} />
      )}
    </>
  );
  const toast = data && message && <aside role="status">{message}</aside>;
  return (
    <>
      <header>
        <div className="wrap bar">
          <button aria-label="Início" onClick={() => go(0)}>
            <img className="brand" src="/movva.svg?v=5" alt="MOVVA" />
          </button>
          <nav className="mainTabs" aria-label="Principal">
            {tabOrder.map((i) => {
              const t = tabs[i];
              return (
                <button
                  key={t}
                  aria-current={tab === i ? "page" : undefined}
                  onClick={() => go(i)}
                >
                  <NavIcon name={t} />
                  {t}
                </button>
              );
            })}
          </nav>
          <div className="row">
            <Filter
              label="Cidade do Radar e dos eventos"
              location
              items={cityOptions}
              value={filter}
              set={(x) => {
                selectCity(x);
                if (!isCity(x)) return;
                if (prefs) {
                  const next = {...prefs, city:x};
                  personalize(next);
                  if (!rememberPreferences(next)) notify("Preferências válidas só nesta visita.");
                } else try { localStorage.setItem("city", x); } catch { /* Session only */ }
              }}
            />
            <button
              className={data?.name ? "avatar" : "entry"}
              aria-label={data?.name ? "Meu perfil" : "Entrar"}
              data-metric="account" onClick={() => show(data?.name ? "profile" : "join")}
            >
              {data?.profile?.photo ? <img src={data.profile.photo} style={{width:"100%",height:"100%",borderRadius:"50%",objectFit:"cover"}} alt=""/> : data?.name ? data.name[0].toUpperCase() : "Entrar"}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <PullRefresh />
        <UpdateCheck />
        {!data ? (
          <section className="panel" role="alert">
            <p>{message}</p>
            <button className="cta" onClick={() => location.reload()}>
              Tentar novamente
            </button>
          </section>
        ) : (
          <div ref={screen} className="movvaScreen">
            {tab === 3 ? (
              <Events uf={uf} setUf={selectState} city={filter === "Todas as cidades" ? "" : filter}
                locate={x => selectCity(x || "Todas as cidades")}
                key={destination} firstRace={destination==="race"} plan={data.plan} open={show} preferredCity={prefs?.city} interests={interests} />
            ) : tab === 4 ? (
              <section className="catalog">
                <h1 className="intro">Comunidade</h1>
                {destination==="community" && <Directory />}
                <AmbassadorStrip />
                <Regional plan={data.plan}/>
                {destination!=="community" && <Directory />}
              </section>
            ) : tab === 0 ? (
              <>
                <div className="spread intro">
                  <div className="row">
                    <h1>Radar</h1>
                    <button className="adjustRadar" data-metric="discovery" onClick={()=>invite(true)}>
                      <SlidersHorizontal size={15}/> {prefs ? "Ajustar" : "Personalizar"}
                    </button>
                  </div>
                  {master && (
                    <button className="support" onClick={() => go(2)}>
                      Apoio{" "}
                      {master.logo ? (
                        <img src={master.logo} alt={master.name} />
                      ) : (
                        <b>{master.name}</b>
                      )}
                      <ArrowUpRight size={14} />
                    </button>
                  )}
                </div>
                {data.plan&&<div className="agendaTools">
                  <button onClick={()=>viewPanel("agenda")}><CalendarCheck size={17}/>Minha agenda</button>
                  <button data-metric="alerts" onClick={()=>viewPanel("alerts")}><Bell size={17}/>Avisos{alerts.length>0&&<b>{alerts.length}</b>}</button>
                </div>}
                <Weather city={city} />
            <FindRace<EventItem> past call={api} query="" empty={false} open={show} link={(url) => window.open(url, "_blank", "noopener")} />
                <section>
                  <div className="spread agenda">
                    <h2>Agenda da semana</h2>
                    <div className="row">
                      <Filter
                        label="Estado da agenda"
                        value={stateName(uf)}
                        items={[stateName(BRASIL), ...Object.values(states)]}
                        set={(name) => selectState(Object.keys(states).find((k) => states[k] === name) ?? BRASIL)}
                      />
                      <Filter
                        label="Cidade da agenda"
                        value={filter}
                        items={cityOptions}
                        set={selectCity}
                      />
                      <Filter
                        label="Modalidade"
                        value={sport}
                        items={[
                          "Modalidades",
                          ...(interests.length
                            ? ["Minhas modalidades"]
                            : []),
                          ...sports,
                        ]}
                        set={choose}
                      />
                    </div>
                  </div>
                  <div className="list">
                    {events?.length ? (
                      events.slice(0, expanded ? undefined : 3).map((e) => {
                        const i = sports.indexOf(e.sport),
                          Icon = sportIcons[i] || Sun;
                        return (
                          <button
                            data-metric="race" className="event"
                            key={e.id}
                            onClick={() => show(e)}
                          >
                            <span className="date">
                              {fmt(e.starts, { weekday: "short" })}
                              <strong>{e.starts.slice(8, 10)}</strong>
                            </span>
                            <span className={"icon i" + i}>
                              <Icon size={24} />
                            </span>
                            <span className="eventText">
                              {e.registration === "Cancelado" ? <>
                                <CancelledBadge kind={e.kind} />
                                <b>{e.title}</b>
                                <span className="meta"><MapPin />{e.city}</span>
                              </> : <>
                              <Recommended event={e}/>
                              <b>{e.title}</b>
                              {e.feedback?.length > 0 && (
                                <span className="reviewsLabel">
                                  Ver opiniões
                                </span>
                              )}
                              {e.kind === "Prova" && (
                                <small className="race">Prova</small>
                              )}
                              <span className="meta">
                                <Clock3 />
                                {e.info?.unknown
                                  ? "Hora a confirmar"
                                  : e.starts.slice(11, 16)}{" "}
                                <MapPin />
                                {e.city}
                              </span>
                            </>}
                            </span>
                            <span className="type">
                              {e.kind} · {e.sport}
                            </span>
                            <ChevronRight size={20} />
                          </button>
                        );
                      })
                    ) : (
                      <div className="panel">
                        Nenhum evento nos próximos 7 dias com esses filtros.
                        {filter !== "Todas as cidades" && <button className="moreRadar" onClick={() => selectCity("Todas as cidades")}>Ver todas as cidades</button>}
                      </div>
                    )}
                  </div>
                  {events && events.length > 3 && <button className="moreRadar" aria-expanded={expanded} onClick={()=>expand(!expanded)}>
                    {expanded ? "Mostrar menos" : "Ver mais desta semana (" + events.length + ")"}
                  </button>}
                  <button className="moreRadar" data-metric="quickEvents" onClick={()=>go(3)}>Ver todos os eventos <ArrowRight size={18}/></button>
                </section>
                <NextUp data={data} open={()=>viewPanel("agenda")}/>
                <div className="quickLinks">
                  <button data-metric="quickChallenges" onClick={()=>go(1)}><Flag/>Desafios</button>
                  <button data-metric="quickClub" onClick={()=>go(2)}><Ticket/>Benefícios</button>
                </div>
                {highlight && sponsor && <button className="dailyPick" data-metric="quickChallenges" onClick={()=>go(1)}>
                  <span><span className="over">Desafio em destaque</span>
                  <strong>{highlight.title}</strong>Patrocinado por {sponsor.name}</span>
                  <ArrowRight/>
                </button>}
                {data.movvers!=null&&<Movva1000 total={data.movvers} plan={data.plan} founder={data.founderEnrollment} join={()=>show("register")}/>}
                {data.profile?.ambassadorPublished === false && (
                  <a className="ambResume" href="/embaixadores?configurar=1">
                    <img src="/embaixador.svg" alt="Embaixador MOVVA" width="134" />
                    <strong>Seu perfil ainda está privado</strong>
                    <span>Apareça na comunidade e libere seu link de convite.</span>
                    <b>Finalizar meu perfil <ArrowRight size={17}/></b>
                  </a>
                )}
                {!data.name && !data.profile && (
                  <div className="radarExplain">
                    <span>{data.radarCopy || "Salve suas provas e participe de desafios."}</span>
                    <button data-metric="radarRegister" onClick={()=>show("register")}>Criar conta grátis <ArrowRight size={15}/></button>
                  </div>
                )}
                <button className="moreRadar" onClick={()=>go(4)}><UsersRound size={18}/> Equipes e embaixadores <ArrowRight size={18}/></button>
                <a href="/patrocinar" className="radarPitch" data-metric="sponsorRadar">
                  <div><strong>Patrocine um desafio</strong><span>Divulgue seu negócio com cupons e sorteios para atletas da região.</span></div>
                  <b>Quero uma proposta <ArrowUpRight size={21}/></b>
                </a>
                {install.banner}
              </>
            ) : (
              <>
              {tab===2 && <section className="myRadar">
                <h1>Perfil</h1>
                {data.plan&&<>
                 <div className="agendaTools">
                  <button onClick={()=>viewPanel("agenda")}><CalendarCheck size={17}/>Minha agenda</button>
                  <button data-metric="alerts" onClick={()=>viewPanel("alerts")}><Bell size={17}/>Avisos · {alerts.length}</button>
                 </div>
                 {data.plan.connector&&<a className="discoverPath" href="/connect"><span><strong>MOVVA Connect</strong>Indicações, comissões e repasses</span><ArrowRight/></a>}
                 <Progress plan={data.plan}/>
                </>}
                {data.profile && needsDetails(data.profile) && <button className="moreRadar" onClick={()=>setComplete(true)}>Completar perfil <ArrowRight size={18}/></button>}
                <button className="discoverPath" data-metric="account" onClick={()=>show(data.name?"profile":"join")}>
                  <span><strong>{data.name || "Entrar ou criar conta"}</strong>{data.name?"Gerenciar minha conta":"Participe de desafios e acesse seus benefícios."}</span><ArrowRight/>
                </button>
                <button className="moreRadar" data-metric="discovery" onClick={()=>invite(true)}><SlidersHorizontal size={18}/> Personalizar Radar</button>
              </section>}
              {tab===2&&<CommunityOffers data={data} refresh={load} login={()=>show("join")}/>}
              {tab===1 && data.profile?.email && <Battles key={data.profile.email} call={api}/>}
              <Challenges
                club={tab === 2}
                data={data}
                refresh={load}
                login={(s) => {
                  requestSlot(typeof s === "string" ? s : s.id);
                  show("join");
                }}
                go={go}
              />
              </>
            )}
          </div>
        )}
        {install.link}
        <LegalLinks />
      </main>
      {panel&&data?.plan&&<Modal label={panel==="agenda"?"Minha agenda":"Avisos"} close={()=>viewPanel(null)}>
        {panel==="agenda"?<Schedule plan={data.plan} browse={()=>{viewPanel(null);go(3)}}/>:<Inbox items={alerts}/>}
      </Modal>}
      {install.guide && <Modal close={install.close}>{install.guide}</Modal>}
      {first!==null && <Modal key="first" label="Por onde você quer começar?" close={()=>void startPath("skip")}>
        <div className="discovery" aria-busy={picking}>
          <span className="over">Conta criada</span>
          <h2>Por onde você quer começar?</h2>
          {first && <p role="status">{first}</p>}
          {([
            ["race",CalendarDays,"Guarde a prova na sua agenda para acompanhar os detalhes."],
            ["challenge",Flag,"Escolha uma meta e toque em Participar."],
            ["community",UsersRound,"Encontre um grupo da região e peça para entrar."],
          ] as const).map(([key,Icon,copy])=>(
            <button className="discoverPath" key={key} disabled={picking} onClick={()=>void startPath(key)}>
              <Icon/><span><strong>{firstPaths[key]}</strong>{copy}</span><ArrowRight size={18}/>
            </button>
          ))}
          <button className="discoverSkip" disabled={picking} onClick={()=>void startPath("skip")}>Agora não</button>
        </div>
      </Modal>}
      {welcome && data && !modal && !install.guide && !complete && (
        <Modal label="Personalizar Radar" close={()=>invite(false)}>
          <Discovery initial={{city,activities:interests}} save={value=>{savePreferences(value);track("preferences")}}
            finish={i=>{invite(false);go(i)}}/>
        </Modal>
      )}
      {complete && !modal && data?.profile && needsDetails(data.profile) && (
        <Modal close={()=>setComplete(false)}>
          <CompleteProfile
            profile={data.profile}
            done={async () => {
              await load();
              setComplete(false);
              notify("Perfil completo. Obrigado!");
            }}
          />
        </Modal>
      )}
      {modal ? (
        <Modal
          close={() => {
            requestSlot(null);
            queueSave(false);
            show(returnRace);
            remember(null);
          }}
        >
          {modal === "join" || modal === "register" || modal === "profile" ? (
            <Account
              founderEnrollment={data?.founderEnrollment}
              registerFirst={modal === "register"}
              inviter={data?.inviter}
              profile={data?.profile}
              training={() => go(1)}
              done={async (message,signup) => {
                if (new URLSearchParams(location.search).has("ativarPerfil")) {
                  location.replace("/embaixadores?configurar=1");
                  return;
                }
                const team = new URLSearchParams(location.search).get("equipe");
                if(team && /^[a-f0-9-]{36}$/.test(team)){location.assign("/m?comunidade="+team); return}
                if(saveAfterLogin && returnRace){
                  queueSave(false);
                  try {await changeFavorite(returnRace.id,true);message="Evento salvo na sua agenda. Isso não confirma inscrição."}
                  catch(error){message=(error as Error).message}
                }
                if (pendingSlot) {
                  try {
                    const personal = pendingSlot.startsWith("goal:");
                    const entry = await api(
                      personal ? "joinGoal" : "participate",
                      { id: personal ? pendingSlot.slice(5) : pendingSlot },
                    );
                    track("joinedOk");
                    message = entry.enrolled ? 'Inscrição confirmada. Caminhe em cinco dias pelo app.' : entry.personal
                      ? "Você entrou no desafio. Registre seu primeiro dia quando quiser."
                      : entry.code
                        ? "Você já está participando. Cupom liberado!"
                        : "Inscrição confirmada. Veja seu número em Perfil.";
                  } catch (e: any) {
                    message = e.message;
                  }
                  requestSlot(null);
                }
                await load();
                choose("Modalidades");
                if (signup && (!returnRace || saveAfterLogin)) {
                  show(null);
                  begin(pendingSlot||saveAfterLogin?message:"");
                  return;
                }
                show(returnRace);
                remember(null);
                notify(message);
              }}
            />
          ) : (
            <>
              <div className="over">
                {modal.kind} · {modal.sport}
              </div>
              <h2>{modal.title}</h2>
              {modal.registration === "Cancelado" ? (
                <section className="cancellation">
                  <CancelledBadge kind={modal.kind} />
                  <p>Data original · {fmt(modal.starts, { dateStyle: "long" })} · {modal.city}</p>
                  <p>{modal.info?.cancellation?.notice || "O evento não acontecerá na data prevista. Consulte a organização para mais informações."}</p>
                  {modal.info?.cancellation?.url && (
                    <a href={modal.info.cancellation.url} target="_blank" rel="noopener noreferrer">
                      Ver comunicado oficial <ArrowUpRight size={17} />
                    </a>
                  )}
                </section>
              ) : <>
              {modal.kind === "Prova" ? (
                <RaceDetails
                  key={modal.id}
                  event={modal}
                  name={data?.name || ""}
                  join={() => {
                    remember(modal);
                    show("join");
                  }}
                >
                  {eventMeta}
                  <LiveInfo<EventItem> key={"live-"+modal.id} call={api} event={modal.id} update={(item) => show((now) => (now && typeof now === "object" && now.id === item.id ? { ...now, ...item } : now))} />
                  <RaceInfo event={modal} />
                </RaceDetails>
              ) : (
                <>
                  {eventMeta}
                  <p>{modal.details}</p>
                  <Feedback event={modal} />
                  {modal.price != null && <b>{cost(modal.price)}</b>}
                  {modal.info?.whatsapp && ["A confirmar","Inscrições abertas"].includes(raceStage(modal)) &&
                    <a className="cta" data-metric="official" target="_blank" rel="noopener noreferrer" href={modal.info.whatsapp}>Inscrição pelo WhatsApp <ArrowUpRight/></a>}
                  {modal.website && (
                    <a
                      className="cta"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={modal.website}
                    >
                      Ver divulgação <ArrowUpRight />
                    </a>
                  )}
                </>
              )}
              </>}
              <p className="fine">
                A MOVVA não organiza eventos nem vende inscrições.{" "}
                <a target="_blank" rel="noopener" href="/contato">
                  Sugerir correção
                </a>
              </p>
            </>
          )}
          {toast}
        </Modal>
      ) : (
        toast
      )}
    </>
  );
}
