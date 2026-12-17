import { useState, useEffect } from "react";
import { BadgeCheck, ArrowUpRight, ThumbsUp, Check } from "lucide-react";
import { api } from "../lib/shared";
import "./recommendations.css";
type Result = {
  recommended:boolean;
  canRecommend: boolean;
  people: {
    name: string;
    code: string;
    photo: string;
    sponsored: boolean;
    mine: boolean;
  }[];
};
export default function Recommendations({
  event,
  ambassador,
}: {
  event: string;
  ambassador: boolean;
}) {
  const [data, set] = useState<Result>(),
    [error, say] = useState(""),
    [confirm, ask] = useState(false),
    [busy, wait] = useState(false),
    [all, expand] = useState(false);
  useEffect(() => {
    let live = true;
    api("ambRecommendations", { event })
      .then((d) => {
        if (live) set(d);
      })
      .catch(() => {
        if (live) say("Não foi possível consultar as recomendações.");
      });
    return () => {
      live = false;
    };
  }, [event]);
  useEffect(()=>{
    if(data) window.dispatchEvent(new CustomEvent("movva:picks",{detail:{id:event,value:data.recommended}}))
  },[data,event])
  const mine = data?.people.some((p) => p.mine);
  async function change(sponsored = false) {
    wait(true);
    say("");
    try {
      set(
        await api("ambRecommendations", { event, recommend: !mine, sponsored }),
      );
      ask(false);
    } catch (e: any) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  if (!data) return error ? <p role="alert">{error}</p> : null;
  if (!data.people.length && !ambassador) return null;
  return (
    <section className="racePicks">
      {!!data.people.length && (
        <>
          <strong>
            <BadgeCheck size={19} />
            Quem recomenda
          </strong>
          {data.people.slice(0, all ? undefined : 3).map((p) => (
            <a
              key={p.code}
              href={"/embaixadores?perfil=" + p.code + "&origem=evento"}
            >
              {p.photo ? <img alt="" src={p.photo} /> : <i>{p.name[0]}</i>}
              <span>
                <b>{p.name}</b>
                <small>
                  Embaixador MOVVA{p.sponsored ? " · Parceria comercial" : ""}
                </small>
              </span>
              <ArrowUpRight size={17} />
            </a>
          ))}
          {data.people.length > 3 && (
            <button onClick={() => expand(!all)}>
              {all ? "Mostrar menos" : "Ver todos (" + data.people.length + ")"}
            </button>
          )}
        </>
      )}
      {data.canRecommend ? (
        confirm ? (
          <div>
            <p>
              Sua indicação aparecerá com seu perfil nesta página e na sua lista
              de eventos recomendados.
            </p>
            <button disabled={busy} onClick={() => change()}>
              Recomendar sem parceria
            </button>
            <button disabled={busy} onClick={() => change(true)}>
              Recomendar com parceria comercial
            </button>
            <button disabled={busy} onClick={() => ask(false)}>
              Cancelar
            </button>
          </div>
        ) : (
          <button disabled={busy} onClick={() => (mine ? change() : ask(true))}>
            {mine ? (
              <>
                <Check size={17} /> Remover minha recomendação
              </>
            ) : (
              <>
                <ThumbsUp size={17} /> Recomendar evento
              </>
            )}
          </button>
        )
      ) : (
        ambassador && (
          <a href="/embaixadores">Publique seu perfil para recomendar →</a>
        )
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
