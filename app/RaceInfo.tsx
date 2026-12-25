import { Sparkles } from "lucide-react";
import { fmt, type EventItem } from "../lib/shared";
const money = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export default function RaceInfo({ event: e }: { event: EventItem }) {
  const info = e.info,
    profile = info?.profile;
  return (
    <>
      {info?.highlight && (
        <div className="highlight raceHighlight">
          <Sparkles />
          <div>
            <b>{info.highlightType || "Diferencial"}</b>
            <p>{info.highlight}</p>
            {info.highlightAi && (
              <small>Selecionado por IA a partir da divulgação.</small>
            )}
          </div>
        </div>
      )}
      {info?.circuit && (
        <div className="raceSeries">
          <b>{info.circuit.name}</b>
          {info.circuit.stage && <p>Etapa · {info.circuit.stage}</p>}
          {info.circuit.context && info.circuit.context !== info.highlight && <p>{info.circuit.context}</p>}
        </div>
      )}
      {info?.insightSource && (info.circuit || info.highlightAi) && (
        <a className="insightLink" href={info.insightSource} target="_blank" rel="noopener noreferrer">Ver divulgação da prova ↗</a>
      )}
      {info?.distance && <b className="distance">{info.distance}</b>}
      {info?.deadline && (
        <p>
          Prazo informado para inscrição ·{" "}
          {fmt(info.deadline, { dateStyle: "short" })}
        </p>
      )}
      {!!info?.kits?.length && (
        <details className="raceKits">
          <summary data-metric="kits">Kits e preços ({info.kits.length})</summary>
          <p className="fine">
            {e.checked ? `Valores consultados em ${e.checked.split("-").reverse().join("/")}. ` : ""}Confirme o lote e as taxas no
            site de inscrição.
          </p>
          {info.kits.map((k, i) => (
            <article key={i}>
              <b>{k.name}</b>
              <p>
                {[k.audience, k.lot].filter(Boolean).join(" · ")}
              </p>
              {k.value != null && (
                <b>
                  {money(k.value)}
                  {k.fee != null && k.fee > 0
                    ? " + " + money(k.fee) + " de taxa"
                    : k.fee == null
                      ? " (taxa não informada)"
                      : ""}
                  {k.total != null && k.total !== k.value
                    ? " = " + money(k.total)
                    : ""}
                </b>
              )}
              {k.items && <p>{k.items}</p>}
            </article>
          ))}
        </details>
      )}
      {(e.details || info?.source || info?.lot || info?.pickup || profile) && (
        <details>
          <summary data-metric="details">Detalhes da prova</summary>
          {e.details && <p>{e.details}</p>}
          {info?.lot && <p>Lote · {info.lot}</p>}
          {info?.pickup && <p>Retirada do kit · {info.pickup}</p>}
          {profile && (
            <>
              <b>{profile.name}</b>
              <p>{profile.about}</p>
              {profile.url && (
                <a href={profile.url} target="_blank" rel="noopener noreferrer">
                  Canal da organização ↗
                </a>
              )}
            </>
          )}
          {info?.source && (
            <p>
              {info.proof} · {info.source}
            </p>
          )}
          {info?.unconfirmed && (
            <p>A realização desta prova não foi confirmada.</p>
          )}
          {info?.distance && <p className="fine">Levantamento de 15/12/2026</p>}
        </details>
      )}
    </>
  );
}
