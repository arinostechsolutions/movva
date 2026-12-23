import { track } from "./CountActions";
import { afterChallenge } from "../lib/navigation";
import FounderBadge from "./FounderBadge";
import { goals } from "../lib/goals";
import Loader from "./Loader";
import { useEffect, useState } from "react";
import ShareChallenge from "./ShareChallenge";
import { clockRJ } from "../lib/races";
import {
  Trophy,
  Ticket,
  Gift,
  Check,
  ChevronRight,
  ChevronDown,
  Store,
  MapPin,
} from "lucide-react";
import { api, Data, fmt, Slot } from "../lib/shared";

import { DrawInfo } from "./DrawInfo";
function Benefits({id, entered, children}: {
  id: string;
  entered: boolean;
  children: React.ReactNode;
}) {
  const [open, toggle] = useState(entered);
  return (
    <div className="campaignBenefits">
      <button type="button" aria-expanded={open} aria-controls={"benefits-" + id}
        onClick={() => toggle(!open)}>
        <Gift size={18} />
        {entered ? "Meus benefícios" : open ? "Ocultar benefícios" : "Ver benefícios"}
        <ChevronDown size={18} />
      </button>
      <div className="benefitBody" id={"benefits-" + id} inert={!open}>
        <div>{children}</div>
      </div>
    </div>
  );
}

type Props = {
  club: boolean;
  data: Data;
  refresh: () => Promise<void>;
  login: (s: Slot | string) => void;
  go: (n: number) => void;
};
export default function Challenges({ club, data, refresh, login, go }: Props) {
  const [busy, setBusy] = useState(""),
    [message, say] = useState("");
  const joined = data.slots.filter((s) => s.code || s.ticket != null);
  // Opened from a shared link (/?desafio=id): scroll to that card and highlight it.
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("desafio");
    if(club && /^#(beneficios|desafio-[a-f0-9-]+)$/.test(location.hash)){
      document.getElementById(location.hash.slice(1))?.scrollIntoView({block:"center"});
    }
    if (!id || club) return;
    history.replaceState(null, "", afterChallenge(location.href));
    const card = document.getElementById("desafio-" + id);
    if (!card) return say("Este desafio não está mais disponível.");
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.add("focused");
  }, [club]);
  async function act(s: Slot, action: string) {
    if (
      action === "use" &&
      !confirm(
        "Confirmar uso no estabelecimento? Este cupom só pode ser usado uma vez.",
      )
    )
      return;
    if (!data.name) {
      login(s);
      return;
    }
    setBusy(s.id);
    say("");
    try {
      await api(action, { id: s.id });
      track(action === "use" ? "redeemedOk" : "joinedOk");
      await refresh();
    } catch (err: any) {
      say(err.message);
    } finally {
      setBusy("");
    }
  }
  const mine = goals.filter((g) => data.personal?.some((p) => p.slug === g.id));
  async function record(id: string, action: string) {
    if (!data.name) return login("goal:" + id);
    setBusy(id);
    say("");
    try {
      await api(action, { id });
      if (action === "joinGoal") track("joinedOk");
      await refresh();
    } catch (e: any) {
      say(e.message);
    } finally {
      setBusy("");
    }
  }
  const list = club ? joined : data.slots;
  const until = new Date(
    Date.UTC(+data.day.slice(0, 4), +data.day.slice(5, 7), 0),
  )
    .toISOString()
    .slice(0, 10);
  return (
    <section className="campaigns">
      <div className="spread intro">
        {club ? <h2 id="beneficios">Meus benefícios</h2> : <h1>Desafios</h1>}
        <button onClick={() => go(club ? 1 : 2)} className="counter">
          {club
            ? "Ver desafios"
            : "Minhas participações · " + (joined.length + mine.length)}
          <ChevronRight />
        </button>
      </div>
      <p>
        {club
          ? "Seus desafios e conquistas."
          : list.length
            ? "Confira os desafios dos parceiros e escolha sua próxima meta."
            : "No seu ritmo, sem prazo. Registre um dia por desafio sempre que treinar."}
      </p>
      {message && <p role="alert">{message}</p>}
      {club && !list.length && !mine.length && (
        <div className="panel">
          <Gift />
          <h2>
            {club ? "Escolha seu primeiro desafio" : "Novos desafios em breve"}
          </h2>
          {club && (
            <button className="cta" onClick={() => go(1)}>
              Explorar desafios
            </button>
          )}
        </div>
      )}
      <div className="campaignGrid">
        {list.map((s, i) => {
          const partner = data.partners.find((p) => p.id === s.sponsor);
          if (!partner) return null;
          const entered = !!s.code || s.ticket != null;
          const closed =
            !s.benefit &&
            (!!s.outcome ||
              (!!s.giveaway?.deadline && clockRJ() >= s.giveaway.deadline));
          return (
            <article className="campaign sponsored" key={s.id} id={"desafio-" + s.id}>
              {!club && (
                <div className={"cover cover" + (i % 4)}>
                  {s.banner ? (
                    <img src={s.banner} alt={"Banner de " + partner.name} />
                  ) : (
                    <div
                      className={
                        "art " +
                        (/pedal|cicl/i.test(s.title)
                          ? "pedal"
                          : /pausa/i.test(s.title)
                            ? "passos"
                            : i % 3 === 0
                              ? "orla"
                              : "grupo")
                      }
                    />
                  )}
                </div>
              )}
              <div className="inner">
                <div className="campaignHeader">
                  <div className="campaignBadges">
                    {s.giveaway && (
                      <span>
                        <Trophy size={15} />
                        Sorteio
                      </span>
                    )}
                    {s.benefit && (
                      <span>
                        <Ticket size={15} />
                        Cupom
                      </span>
                    )}
                  </div>
                  {partner.founder && <FounderBadge />}
                </div>
                <h2>{s.title}</h2>
                <div className="brandLine">
                  Patrocinado por <b>{partner.name}</b>
                </div>
                {!club && <p>{s.proposal}</p>}
                <Benefits id={s.id} key={String(entered)} entered={entered}>
                  {s.benefit && (
                    <div className="voucher">
                      <div className="row">
                        <b>{s.benefit}</b>
                      </div>
                      {s.extras?.founder && <p><b>Membro Fundador</b> · {s.extras.founder}</p>}
                      {s.extras?.ambassador && <p><b>Embaixador</b> · {s.extras.ambassador}</p>}
                      <span>Válido até {fmt(s.finish || until, { dateStyle: "short" })}</span>
                      {s.code && (
                        <div aria-live="polite" className="ticketCode">
                          {s.used ? (
                            <b>
                              <Check /> Resgate registrado
                            </b>
                          ) : (
                            <>
                              <span>{data.name}, seu cupom está liberado</span>
                              <strong>{s.code}</strong>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  <DrawInfo slot={s} personal />
                  {partner.address && (
                    <p className="row">
                      <MapPin />
                      {partner.address}
                    </p>
                  )}
                  {partner.bio && <p>{partner.bio}</p>}
                </Benefits>
                {!entered && !closed && (
                  <small>
                    Ao participar, você compartilha seu apelido e número de inscrição com o parceiro.
                  </small>
                )}
                {s.walk_goal && !entered && <p>Caminhe 5 min em 5 dias diferentes no app para liberar o cupom. Ao participar, você envia os horários das caminhadas. {s.walk_days??0}/5 dias.</p>}
                {!entered ? (
                  closed || (s.walk_goal && s.walk_days==null && !s.walk_open) ? (
                    <b>Inscrições encerradas</b>
                  ) : (
                    <button
                      className="cta"
                      disabled={!!busy || (s.walk_days!=null && s.walk_days<5)}
                      data-metric="campaign" onClick={() => act(s, "participate")}
                    >
                      {busy === s.id ? (
                        <Loader
                          size="inline"
                          label="Confirmando participação"
                        />
                      ) : data.name ? (
                        s.walk_days==null?"Participar":s.walk_days<5?"Em andamento":"Liberar cupom"
                      ) : (
                        "Entrar e participar"
                      )}
                      <ChevronRight />
                    </button>
                  )
                ) : !club ? (
                  <div className="spread joined">
                    <span>
                      <Check /> Participando
                    </span>
                    <button onClick={() => go(2)}>Ver em Perfil</button>
                  </div>
                ) : (
                  s.code &&
                  !s.used && (
                    <button
                      disabled={!!busy}
                      className="cta"
                      data-metric="redeem" onClick={() => act(s, "use")}
                    >
                      Registrar uso
                    </button>
                  )
                )}
                {!club && <ShareChallenge id={s.id} title={s.title} />}
              </div>
            </article>
          );
        })}
        {(club ? mine : goals).map((g) => {
          const row = data.personal?.find((p) => p.slug === g.id);
          const count = row?.count ?? 0,
            complete = count >= g.goal;
          return (
            <article
              className="campaign personal"
              key={g.id}
              id={"desafio-" + g.id}
            >
              {!club && (
                <div className="cover">
                  <div className={"art " + g.art} />
                </div>
              )}
              <div className="inner">
                <div className="campaignBadges">
                  <span>{g.sport}</span>
                  <span>
                    {g.goal} {g.goal === 1 ? "dia" : "dias"}
                  </span>
                </div>
                <h2>{g.title}</h2>
                <p>{g.proposal}</p>
                {row ? (
                  <div className="goalProgress">
                    <div className="spread">
                      <b>
                        {complete
                          ? "Conquista desbloqueada"
                          : row.marked
                            ? "Hoje já conta!"
                            : "Em andamento"}
                      </b>
                      <span>
                        {count}/{g.goal}
                      </span>
                    </div>
                    <progress max={g.goal} value={count} aria-label={g.title} />
                    {complete && (
                      <strong>
                        <Trophy size={20} /> {g.title}
                      </strong>
                    )}
                    {row.marked ? (
                      <button
                        className="counter"
                        disabled={!!busy}
                        onClick={() => record(g.id, "undoGoal")}
                      >
                        Desfazer registro de hoje
                      </button>
                    ) : (
                      !complete && (
                        <button
                          className="cta"
                          disabled={!!busy}
                          data-metric="mark" onClick={() => record(g.id, "markGoal")}
                        >
                          <Check />
                          Registrar hoje
                        </button>
                      )
                    )}
                  </div>
                ) : (
                  <button
                    className="cta"
                    disabled={!!busy}
                    data-metric="join" onClick={() => record(g.id, "joinGoal")}
                  >
                    {data.name ? "Participar" : "Entrar e participar"}
                    <ChevronRight />
                  </button>
                )}
                {!club && <ShareChallenge id={g.id} title={g.title} />}
              </div>
            </article>
          );
        })}
      </div>
      {club && !!data.pastDraws?.length && (
        <>
          <h2>Sorteios anteriores</h2>
          {data.pastDraws.map((s) => (
            <article key={s.id} className="panel">
              <b>
                {s.title} · {fmt(s.month, { month: "long", year: "numeric" })}
              </b>
              <DrawInfo slot={s} personal />
            </article>
          ))}
        </>
      )}
      {club && <a className="sponsorLink" href="/embaixadores">Embaixadores MOVVA <ChevronRight /></a>}
      <a data-metric="sponsor" className="sponsorLink" href="/patrocinar">
        <Store />
        Quero patrocinar um desafio
        <ChevronRight />
      </a>
    </section>
  );
}
