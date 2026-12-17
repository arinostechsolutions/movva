"use client";
import CancelledBadge from "./CancelledBadge";
import AmbassadorStrip from "./AmbassadorStrip";
import MemberBadge from "./MemberBadge";
import "./radar-pitch.css";
import "./welcome.css";
import type { WeatherData } from "../lib/weather";
import Recommended from "./Recommended";
import Loader from "./Loader";
import PullRefresh, { onPullRefresh } from "./PullRefresh";
import UpdateCheck from "./UpdateCheck";
import {useScreen} from "./CountActions";
import NavIcon from "./NavIcon";
import { useInstall } from "./Install";
import { Events, RaceDetails } from "./Events";
import { LegalLinks } from "./LegalLinks";
import Challenges from "./Challenges";
import Account, { CompleteProfile } from "./Account";
import Feedback from "./Feedback";
import Recommendations from "./Recommendations";
import RaceInfo from "./RaceInfo";
import { useState, useEffect, useRef } from "react";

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
const tabs = ["Radar", "Desafios", "Clube", "Eventos"] as const;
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
    [sport, choose] = useState("Modalidades");
  const [data, set] = useState<Data>(),
    [modal, show] = useState<EventItem | "join" | "register" | "profile" | null>(null),
    [message, say] = useState("");
  const [pendingSlot, requestSlot] = useState<string | null>(null);
  const [returnRace, remember] = useState<EventItem | null>(null);
  const [welcome, invite] = useState(false);
  const checked = useRef(false);
  useEffect(() => {
    if (!data || checked.current) return;
    checked.current = true;
    if (data.profile || data.name || tab !== 0 || modal) return;
    if(new URLSearchParams(location.search).has("equipe")) {show("join");return}
    if(new URLSearchParams(location.search).has("convite")) {show("register");return}
    try {
      if (sessionStorage.getItem("movva:welcome")) return;
      sessionStorage.setItem("movva:welcome", "1");
    } catch {
      // Storage may be disabled. The ref still prevents repeated prompts.
    }
    invite(true);
  }, [data, tab, modal]);
  const load = async () => set(await api("load"));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  function notify(m: string) {
    say(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => say(""), 5000);
  }
  useEffect(() => {
    if (
      new URLSearchParams(location.search).has("agenda") ||
      new URLSearchParams(location.search).has("equipes") ||
      new URLSearchParams(location.search).has("organizadoras") ||
      new URLSearchParams(location.search).has("prova")
    )
      select(3);
    if (new URLSearchParams(location.search).has("desafio")) select(1);
    if (new URLSearchParams(location.search).has("clube")) select(2);
    try {
      const saved = localStorage.getItem("city") || "";
      locate(isCity(saved) ? saved : cities[0]);
    } catch {
      locate(cities[0]);
    }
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
  function go(i: number) {
    if (location.search.includes("organizadoras"))
      history.replaceState(null, "", "/");
    select(i);
    show(null);
    window.scrollTo(0, 0);
  }
  const master = data?.partners.find((p) => p.master);
  const events = data?.events.filter(
    (e) =>
      (filter === "Todas as cidades" || e.city === filter) &&
      (sport === "Modalidades" ||
        (sport === "Minhas modalidades" &&
          data?.profile?.activities.includes(e.sport)) ||
        e.sport === sport),
  );
  if (!data && !message) return <Loader />;
  const toast = data && message && <aside role="status">{message}</aside>;
  return (
    <>
      <header>
        <div className="wrap bar">
          <button aria-label="Início" onClick={() => go(0)}>
            <img className="brand" src="/movva.svg?v=5" alt="MOVVA" />
          </button>
          <nav aria-label="Principal">
            {[0, 3, 1, 2].map((i) => {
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
              label="Cidade do clima"
              location
              items={[...cities]}
              value={city}
              set={(x) => {
                locate(x);
                localStorage.setItem("city", x);
                go(0);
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
          <>
            {tab === 3 ? (
              <Events open={show} />
            ) : tab === 0 ? (
              <>
                <div className="spread intro">
                  <div className="row">
                    <h1>Radar</h1>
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
                <Weather city={city} />
                <a href="/patrocinar" className="radarPitch" data-metric="sponsorRadar">
                <div><strong>Patrocine um desafio</strong><span>Divulgue seu negócio com cupons e sorteios para atletas da região.</span></div>
                <b>Quero uma proposta <ArrowUpRight size={21}/></b></a>
                <AmbassadorStrip />
                {install.banner}
                <section>
                  <div className="spread agenda">
                    <h2>Agenda da semana</h2>
                    <div className="row">
                      <Filter
                        label="Cidade da agenda"
                        value={filter}
                        items={[
                          "Todas as cidades",
                          ...new Set([
                            ...cities,

                            ...data.events.map((e) => e.city),
                          ]),
                        ]}
                        set={filterBy}
                      />
                      <Filter
                        label="Modalidade"
                        value={sport}
                        items={[
                          "Modalidades",
                          ...(data.profile?.activities.length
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
                      events.map((e) => {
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
                      </div>
                    )}
                  </div>
                </section>
              </>
            ) : (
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
            )}
          </>
        )}
        {install.link}
        <LegalLinks />
      </main>
      {install.guide && <Modal close={install.close}>{install.guide}</Modal>}
      {welcome && !data?.profile && !data?.name && !modal && !install.guide && (
        <Modal label="Boas-vindas à MOVVA" close={() => invite(false)}>
          <div className="guestWelcome">
            <div className="guestCover">
              <img src="/movva.svg" alt="MOVVA" width="132" />
              <h2>Seu ritmo.<br/><em>Sua região.</em></h2>
            </div>
            <div className="guestOptions">
              {data?.founderEnrollment ? (
                <>
                  <MemberBadge />
                  <p>Todo movimento tem um começo. Crie sua conta grátis e ganhe o selo permanente de <b>Membro Fundador</b> da MOVVA na Região dos Lagos.</p>
                </>
              ) : <p>Crie sua conta grátis para participar de desafios, avaliar provas e aproveitar cupons na Região dos Lagos.</p>}
              <button className="cta" data-metric="welcomeRegister" onClick={() => {invite(false);show("register")}}>
                Criar conta grátis <ChevronRight size={21}/>
              </button>
              <button className="guestLogin" data-metric="welcomeLogin" onClick={() => {invite(false);show("join")}}>
                Já tenho conta · Entrar
              </button>
              <button className="guestSkip" data-metric="welcomeSkip" onClick={() => invite(false)}>Continuar sem conta</button>
            </div>
          </div>
        </Modal>
      )}
      {!modal && data?.profile && needsDetails(data.profile) && (
        <Modal>
          <CompleteProfile
            profile={data.profile}
            done={async () => {
              await load();
              notify("Perfil completo. Obrigado!");
            }}
          />
        </Modal>
      )}
      {modal ? (
        <Modal
          close={() => {
            requestSlot(null);
            show(returnRace);
            remember(null);
          }}
        >
          {modal === "join" || modal === "register" || modal === "profile" ? (
            <Account
              founderEnrollment={data?.founderEnrollment}
              registerFirst={modal === "register"}
              profile={data?.profile}
              training={() => go(1)}
              done={async (message) => {
                const team = new URLSearchParams(location.search).get("equipe");
                if(team && /^[a-f0-9-]{36}$/.test(team)){location.assign("/equipes?id="+team); return}
                if (pendingSlot) {
                  try {
                    const personal = pendingSlot.startsWith("goal:");
                    const entry = await api(
                      personal ? "joinGoal" : "participate",
                      { id: personal ? pendingSlot.slice(5) : pendingSlot },
                    );
                    message = entry.personal
                      ? "Você entrou no desafio. Registre seu primeiro dia quando quiser."
                      : entry.code
                        ? "Você já está participando. Cupom liberado!"
                        : "Inscrição confirmada. Veja seu número no Clube.";
                  } catch (e: any) {
                    message = e.message;
                  }
                  requestSlot(null);
                }
                await load();
                choose("Modalidades");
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
              {modal.kind === "Prova" ? (
                <RaceInfo event={modal} />
              ) : (
                <p>{modal.details}</p>
              )}
              {modal.kind === "Prova" ? (
                <RaceDetails
                  event={modal}
                  name={data?.name || ""}
                  join={() => {
                    remember(modal);
                    show("join");
                  }}
                />
              ) : (
                <>
                  <Feedback event={modal} />
                  {modal.price != null && <b>{cost(modal.price)}</b>}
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
