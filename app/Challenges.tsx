import Loader from "./Loader";
import { useState } from "react";
import { clockRJ } from "../lib/races";
import {
  Trophy,
  Ticket,
  Gift,
  Check,
  ChevronRight,
  Store,
  MapPin,
} from "lucide-react";
import { api, Data, fmt, Slot } from "../lib/shared";

import { DrawInfo } from "./DrawInfo";
type Props = {
  club: boolean;
  data: Data;
  refresh: () => Promise<void>;
  login: (s: Slot) => void;
  go: (n: number) => void;
};
export default function Challenges({ club, data, refresh, login, go }: Props) {
  const [busy, setBusy] = useState(""),
    [message, say] = useState("");
  const joined = data.slots.filter((s) => s.code || s.ticket != null);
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
      await refresh();
    } catch (err: any) {
      say(err.message);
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
        <h1>{club ? "Clube" : "Desafios"}</h1>
        <button onClick={() => go(club ? 1 : 2)} className="counter">
          {club ? "Ver desafios" : "Meu Clube · " + joined.length}
          <ChevronRight />
        </button>
      </div>
      <p>
        {club
          ? "Acompanhe seus sorteios e apresente seus cupons no balcão."
          : "Participe no seu ritmo. Confira os benefícios de cada desafio antes de entrar."}
      </p>
      {message && <p role="alert">{message}</p>}
      {!list.length && (
        <div className="panel">
          <Gift />
          <h2>
            {club
              ? "Você ainda não entrou em desafios neste mês"
              : "Novos desafios em breve"}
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
            <article className="campaign" key={s.id}>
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
                <h2>{s.title}</h2>
                <div className="brandLine">
                  {partner.logo ? (
                    <img src={partner.logo} alt="" />
                  ) : (
                    <span>{partner.name[0]}</span>
                  )}
                  <div>
                    Patrocinado por <b>{partner.name}</b>
                    <div>{partner.category}</div>
                  </div>
                </div>
                {!club && <p>{s.proposal}</p>}
                {s.benefit && (
                  <div className="voucher">
                    <div className="row">
                      <Gift />
                      <b>{s.benefit}</b>
                    </div>
                    <span>Válido até {fmt(until, { dateStyle: "short" })}</span>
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
                {!entered && !closed && (
                  <small>
                    Ao participar, você compartilha seu apelido e número de
                    inscrição com {partner.name}.
                  </small>
                )}
                {partner.address && (
                  <p className="row">
                    <MapPin />
                    {partner.address}
                  </p>
                )}
                {partner.bio && <p>{partner.bio}</p>}
                {!entered ? (
                  closed ? (
                    <b>Inscrições encerradas</b>
                  ) : (
                    <button
                      className="cta"
                      disabled={!!busy}
                      onClick={() => act(s, "participate")}
                    >
                      {busy === s.id ? (
                        <Loader
                          size="inline"
                          label="Confirmando participação"
                        />
                      ) : data.name ? (
                        "Participar"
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
                    <button onClick={() => go(2)}>Ver no Clube</button>
                  </div>
                ) : (
                  s.code &&
                  !s.used && (
                    <button
                      disabled={!!busy}
                      className="cta"
                      onClick={() => act(s, "use")}
                    >
                      Registrar uso
                    </button>
                  )
                )}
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
      <a className="sponsorLink" href="/parceiros">
        <Store />
        Quero patrocinar um desafio
        <ChevronRight />
      </a>
    </section>
  );
}
