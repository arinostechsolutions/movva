"use client";
import type { WeatherData } from "../lib/weather";
import Loader from "./Loader";
import NavIcon from "./NavIcon";
import { useInstall } from "./Install";
import { Events, RaceDetails } from "./Events";
import { LegalLinks } from "./LegalLinks";
import Challenges from "./Challenges";
import Account from "./Account";
import Feedback from "./Feedback";
import RaceInfo from "./RaceInfo";
import { useState, useEffect, useRef } from "react";
import { UsersRound } from "lucide-react";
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
  sports,
  fmt,
  Data,
  EventItem,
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
      fetch("/api/weather?city=" + encodeURIComponent(city))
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
    return () => {
      live = false;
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
function Modal({
  close,
  children,
}: {
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => e.target === ref.current && close()}
    >
      <div className="popup">
        <button className="close" aria-label="Fechar" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
export default function Home() {
  const install = useInstall();
  const [tab, select] = useState(0),
    [city, locate] = useState(cities[0]),
    [filter, filterBy] = useState("Todas as cidades"),
    [sport, choose] = useState("Modalidades");
  const [data, set] = useState<Data>(),
    [modal, show] = useState<EventItem | "join" | "profile" | null>(null),
    [message, say] = useState("");
  const [pendingSlot, requestSlot] = useState<string | null>(null);
  const [returnRace, remember] = useState<EventItem | null>(null);
  const load = async () => set(await api("load"));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  function notify(m: string) {
    say(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => say(""), 5000);
  }
  useEffect(() => {
    locate(localStorage.getItem("city") || cities[0]);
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
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);
  function go(i: number) {
    select(i);
    show(null);
    window.scrollTo(0, 0);
  }
  const master = data?.partners.find((p) => p.master);
  const clubs =
    data?.clubs?.filter(
      (c) =>
        (filter === "Todas as cidades" || filter === c.city) &&
        (sport === "Modalidades" ||
          sport === "Corrida" ||
          (sport === "Minhas modalidades" &&
            data.profile?.activities.includes("Corrida"))),
    ) ?? [];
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
              items={cities}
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
              onClick={() => show(data?.name ? "profile" : "join")}
            >
              {data?.name ? data.name[0].toUpperCase() : "Entrar"}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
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
                            ...(data.clubs ?? []).map((c) => c.city),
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
                            className="event"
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
                {clubs.length > 0 && (
                  <section className="runClubs">
                    <div className="agenda">
                      <h2>Grupos de corrida</h2>
                    </div>
                    <div className="clubGrid">
                      {clubs.map((c) => (
                        <a
                          href={c.url}
                          key={c.city + c.name}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <UsersRound />
                          <div>
                            <span>{c.city}</span>
                            <b>{c.name}</b>
                            <p>{c.note}</p>
                          </div>
                          <ArrowUpRight aria-label="Abrir fonte" />
                        </a>
                      ))}
                    </div>
                  </section>
                )}
              </>
            ) : (
              <Challenges
                club={tab === 2}
                data={data}
                refresh={load}
                login={(s) => {
                  requestSlot(s.id);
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
      {modal ? (
        <Modal
          close={() => {
            requestSlot(null);
            show(returnRace);
            remember(null);
          }}
        >
          {modal === "join" || modal === "profile" ? (
            <Account
              profile={data?.profile}
              training={() => go(1)}
              done={async (message) => {
                if (pendingSlot) {
                  try {
                    const entry = await api("participate", { id: pendingSlot });
                    message = entry.code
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
