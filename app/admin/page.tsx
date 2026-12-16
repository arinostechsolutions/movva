"use client";
import { MonthField, DateField } from "../Calendar";
import Loader from "../Loader";
import { stages, stage, clockRJ } from "../../lib/races";
import SlotAdmin from "./SlotAdmin";
import FeedbackEditor from "./FeedbackEditor";
import { tiers } from "../../lib/pricing";
import { useState, useEffect, FormEvent } from "react";
import {
  Data,
  api,
  upload,
  sports,
  EventItem,
  Partner,
} from "../../lib/shared";
export default function Admin() {
  const [data, set] = useState<Data>(),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [ev, event] = useState<Partial<EventItem> & { draft?: string }>({}),
    [part, partner] = useState<Partial<Partner>>({}),
    [rev, reset] = useState(0);
  const [month, choose] = useState("");
  const load = async (period = month) =>
    set(await api("load", { panel: true, month: period }));
  const [starting, setStarting] = useState(true);
  useEffect(() => {
    load()
      .catch((e) => say(e.message))
      .finally(() => setStarting(false));
  }, []);
  function submit(action: string, extra: object = {}) {
    return async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      const file = form.get("file") as File;
      form.delete("file");
      wait(true);
      try {
        const image = file?.size ? await upload(file, true) : undefined;
        const result = await api(action, {
          ...Object.fromEntries(form),
          ...extra,
          image,
        });
        if (action === "parse") {
          event({
            ...ev,
            ...result,
            organizer: result.organizer || ev.organizer,
            website: result.website || ev.website,
            price: result.price ?? ev.price,
          });
          reset((r) => r + 1);
          say("Revise antes de salvar.");
          return;
        }
        await load();
        if (action === "event") event({});
        if (action === "partner") partner({});
        reset((r) => r + 1);
        say(
          action === "login" || action === "logout" ? "" : "Alteração salva.",
        );
      } catch (err: any) {
        say(err.message);
      } finally {
        wait(false);
      }
    };
  }
  return starting ? (
    <Loader />
  ) : (
    <main className="wrap admin">
      <a href="/">
        <img className="brand" src="/movva.svg?v=5" alt="MOVVA" />
      </a>
      <h1>Painel</h1>
      {msg && <aside onClick={() => say("")}>{msg} ×</aside>}
      {!data?.admin ? (
        <form className="panel" onSubmit={submit("login")}>
          <label>
            Senha
            <input name="password" type="password" required />
          </label>
          <button className="cta" disabled={busy}>
            Entrar
          </button>
        </form>
      ) : (
        <>
          <form onSubmit={submit("logout")}>
            <button>Sair</button>
          </form>
          <p>
            WeatherAPI · {data.weatherCalls ?? 0} de 100.000 consultas estimadas
            neste mês (UTC)
          </p>
          <details className="panel">
            <summary>
              Atendimento e privacidade ({data.requests?.length || 0})
            </summary>
            <p>
              Confirme a identidade antes de compartilhar ou alterar dados.
              Responda por e-mail e só então marque como atendido.
            </p>
            {data.requests?.map((r) => (
              <form
                key={r.id}
                className="panel"
                onSubmit={submit("resolveRequest", { id: r.id })}
              >
                <b>{r.subject}</b>
                <p>
                  {r.received} · {r.id}
                </p>
                <p style={{ whiteSpace: "pre-wrap" }}>{r.message}</p>
                {r.details && (
                  <p>
                    {r.details.store} · {r.details.category} · {r.details.city}{" "}
                    · {r.details.age} · {r.details.units}
                    {r.details.link && " · " + r.details.link}
                  </p>
                )}
                {r.quote && (
                  <p className="quote">
                    <b>
                      Sugestão da IA: R$ {r.quote.value}/mês · faixa{" "}
                      {r.quote.tier} ({tiers[r.quote.tier].label})
                    </b>
                    <br />
                    {r.quote.reasons}
                  </p>
                )}
                {r.details && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      wait(true);
                      try {
                        await api("quoteRequest", { id: r.id });
                        await load();
                        say("Preço sugerido.");
                      } catch (err: any) {
                        say(err.message);
                      } finally {
                        wait(false);
                      }
                    }}
                  >
                    {r.quote
                      ? "Recalcular preço com IA"
                      : "Sugerir preço com IA"}
                  </button>
                )}
                <a
                  href={
                    "mailto:" +
                    r.email +
                    "?subject=" +
                    encodeURIComponent("MOVVA · " + r.id)
                  }
                >
                  {r.email}
                </a>
                {r.whatsapp && (
                  <a
                    href={
                      "https://wa.me/55" +
                      r.whatsapp +
                      (r.quote && r.details
                        ? "?text=" +
                          encodeURIComponent(
                            "Olá! Aqui é da MOVVA. Recebemos o pedido de patrocínio de " +
                              r.details.store +
                              ". O valor para um desafio no app é R$ " +
                              r.quote.value +
                              " por mês.",
                          )
                        : "")
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp ({r.whatsapp.slice(0, 2)}) {r.whatsapp.slice(2)}
                  </a>
                )}
                <button disabled={busy}>Marcar como atendido</button>
              </form>
            ))}
          </details>
          <SlotAdmin data={data} reload={load} />
          <h2>Avaliações MOVVA</h2>
          <p>
            Publique críticas e elogios pelos mesmos critérios. Retenha dados
            pessoais, ataques e acusações sem comprovação.
          </p>
          {(["pending", "approved"] as const).map((status) => {
            const list =
              data.moderation?.filter((r) => r.status === status) || [];
            return (
              <details
                key={status}
                open={status === "pending" && !!list.length}
              >
                <summary>
                  {status === "pending" ? "Aguardando revisão" : "Publicadas"} (
                  {list.length})
                </summary>
                {list.map((r) => (
                  <article className="panel" key={r.id}>
                    <b>
                      {r.title} · {r.posted}
                    </b>
                    <p>
                      {r.name} · {r.stars}/5
                    </p>
                    <p>{r.comment}</p>
                    {status === "pending" && (
                      <form
                        onSubmit={submit("moderateOpinion", {
                          id: r.id,
                          status: "approved",
                        })}
                      >
                        <button disabled={busy}>Publicar</button>
                      </form>
                    )}
                    <form
                      onSubmit={submit("moderateOpinion", {
                        id: r.id,
                        status: "rejected",
                      })}
                    >
                      <button disabled={busy}>
                        {status === "pending"
                          ? "Pedir revisão"
                          : "Retirar da publicação"}
                      </button>
                    </form>
                  </article>
                ))}
              </details>
            );
          })}
          <h2>Agenda</h2>
          <details>
            <summary>Sugestões do Claude ({data.drafts?.length || 0})</summary>
            {data.drafts?.map(({ id, category, payload: p }) => (
              <article key={id} className="panel">
                <b>
                  {category} · {p.title}
                </b>
                <p>{p.note}</p>
                {p.positive && <p>Elogios · {p.positive}</p>}
                {p.negative && <p>Pontos de atenção · {p.negative}</p>}
                {category === "Relato a verificar" && (
                  <p>
                    Confira o relato na publicação original antes de usar o
                    editor de opiniões.
                  </p>
                )}
                {(p.urls || [p.url]).map((url, i) => (
                  <p key={url}>
                    <a href={url} target="_blank" rel="noreferrer">
                      Conferir fonte {i + 1} ↗
                    </a>
                  </p>
                ))}
                {category === "Grupo de corrida" && p.city && (
                  <form onSubmit={submit("publishClub", { id })}>
                    <label>
                      Grupo em {p.city}
                      <input
                        name="name"
                        required
                        maxLength={100}
                        defaultValue={p.title}
                      />
                    </label>
                    <label>
                      Informações verificadas
                      <textarea
                        name="note"
                        required
                        maxLength={320}
                        defaultValue={p.note}
                      />
                    </label>
                    <button disabled={busy}>Publicar grupo no Radar</button>
                  </form>
                )}
                {category === "Síntese" && (
                  <form onSubmit={submit("draft", { id, publish: true })}>
                    <label>
                      Resumo revisado
                      <textarea
                        name="note"
                        defaultValue={p.note}
                        required
                        minLength={8}
                        maxLength={460}
                      />
                    </label>
                    <button disabled={busy}>Publicar síntese revisada</button>
                  </form>
                )}
                {p.event && (
                  <button
                    type="button"
                    onClick={() => {
                      const known = data.events.find((e) => e.id === p.target);
                      event({ ...known, ...p.event, id: known?.id, draft: id });
                      reset((n) => n + 1);
                      requestAnimationFrame(() =>
                        document.getElementById("edit-event")?.scrollIntoView(),
                      );
                    }}
                  >
                    Revisar no formulário
                  </button>
                )}
                <form onSubmit={submit("draft", { id })}>
                  <button disabled={busy}>Descartar</button>
                </form>
              </article>
            ))}
          </details>
          <details>
            <summary>Links para conferir ({data.sources?.length || 0})</summary>
            <p>
              Sugestões da busca diária. Verifique a fonte e procure edições
              duplicadas antes de publicar.
            </p>
            {data.sources?.map((s) => (
              <article key={s.id} className="panel">
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.title} · {new URL(s.url).hostname} ↗
                </a>
                <button
                  onClick={() => {
                    event({
                      title: s.title.slice(0, 100),
                      website: s.url,
                      kind: "Prova",
                    });
                    reset((r) => r + 1);
                  }}
                >
                  Preparar cadastro
                </button>
                <form onSubmit={submit("dismissSource", { id: s.id })}>
                  <button disabled={busy}>Descartar link</button>
                </form>
              </article>
            ))}
          </details>
          <details>
            <summary>Revisão diária das próximas provas</summary>
            <p>
              Confira lotes e inscrições nas páginas oficiais. Salve o evento
              para marcar a conferência de hoje.
            </p>
            {data.events
              .filter(
                (e) =>
                  e.kind === "Prova" &&
                  e.starts > clockRJ() &&
                  e.checked !== data.day &&
                  stage(e) !== "Cancelado",
              )
              .map((e) => (
                <div key={e.id}>
                  <button onClick={() => event(e)}>
                    {e.title} · {stage(e)}
                  </button>
                  {e.website && (
                    <a target="_blank" rel="noreferrer" href={e.website}>
                      Fonte ↗
                    </a>
                  )}
                </div>
              ))}
          </details>
          <select
            aria-label="Editar evento"
            value={ev.id || ""}
            onChange={(e) =>
              event(data.events.find((i) => i.id === e.target.value) || {})
            }
          >
            <option value="">Novo evento</option>
            {data.events.map((i) => (
              <option key={i.id} value={i.id}>
                {i.title} · {i.starts}
              </option>
            ))}
          </select>
          <form className="panel" onSubmit={submit("parse")}>
            <label>
              Texto de divulgação
              <textarea name="text" maxLength={4000} required />
            </label>
            <button disabled={busy}>Preencher com Claude</button>
          </form>
          <div className="panel">
            <p>
              O diferencial aparece no card da prova. A IA lê a divulgação das
              próximas provas sem diferencial, até 12 por vez. Revise e edite no
              formulário abaixo.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                wait(true);
                try {
                  const r = await api("highlights");
                  await load();
                  say(
                    r.found +
                      " diferenciais sugeridos em " +
                      r.checked +
                      " provas. Revise antes de divulgar.",
                  );
                } catch (err: any) {
                  say(err.message);
                } finally {
                  wait(false);
                }
              }}
            >
              Sugerir diferenciais com IA
            </button>
          </div>
          <form
            key={"event" + ev.id + rev}
            id="edit-event"
            className="panel"
            onSubmit={submit("event", { id: ev.id, draft: ev.draft })}
          >
            {Object.entries({
              title: "Título",
              city: "Cidade",
              place: "Local",
              starts: "Data e hora local",
              details: "Descrição",
            }).map(([key, label]) =>
              key === "starts" ? (
                <DateField
                  key={key}
                  time
                  required
                  label={label}
                  name="starts"
                  defaultValue={ev.starts}
                />
              ) : (
                <label key={key}>
                  {label}
                  <input
                    required={key !== "details"}
                    name={key}
                    type="text"
                    defaultValue={String(ev[key as keyof EventItem] ?? "")}
                  />
                </label>
              ),
            )}
            <DateField
              label="Destaque patrocinado até (vazio sem destaque)"
              name="sponsoredUntil"
              defaultValue={ev.info?.sponsoredUntil}
            />
            <label>
              Diferencial · até 160 caracteres, vazio para não exibir
              <input
                name="highlight"
                maxLength={160}
                defaultValue={ev.info?.highlight ?? ""}
                placeholder="Ex.: percurso pela orla com largada ao nascer do sol"
              />
              {ev.info?.highlightAi && (
                <small>Sugerido pela IA. Confira com a divulgação.</small>
              )}
            </label>
            <label>
              Organizadora
              <input
                name="organizer"
                list="organizers"
                defaultValue={ev.organizer}
                maxLength={100}
                placeholder="Use o mesmo nome para reunir as edições"
              />
              <datalist id="organizers">
                {[
                  ...new Set(
                    [...data.events, ...(data.feedback || [])]
                      .map((e) => e.organizer)
                      .filter(Boolean),
                  ),
                ].map((s) => (
                  <option value={s} key={s} />
                ))}
              </datalist>
            </label>
            <label>
              Modalidade
              <select name="sport" defaultValue={ev.sport}>
                {sports.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Tipo
              <select name="kind" defaultValue={ev.kind}>
                <option>Treino</option>
                <option>Prova</option>
              </select>
            </label>
            <label>
              Preço inicial em reais · 0 para gratuito, vazio se desconhecido
              <input
                name="price"
                inputMode="decimal"
                pattern="[0-9]{1,6}([.,][0-9]{1,2})?"
                defaultValue={
                  ev.price == null ? "" : (ev.price / 100).toFixed(2)
                }
              />
            </label>
            <label>
              Página oficial ou inscrição externa
              <input
                name="website"
                type="url"
                pattern="https://.+"
                defaultValue={ev.website}
              />
            </label>
            <label>
              Situação das inscrições
              <select name="registration" defaultValue={ev.registration}>
                {stages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <p>
              Com abertura programada, a situação muda automaticamente.
              Encerramento manual, esgotamento e cancelamento têm prioridade.
            </p>
            <DateField
              time
              label="Abertura"
              name="opens"
              defaultValue={ev.opens}
            />
            <DateField
              time
              label="Fim das inscrições"
              name="closes"
              defaultValue={ev.closes}
            />
            <DateField
              time
              label="Fim da prova · sem horário, as avaliações abrem no dia seguinte"
              name="ends"
              defaultValue={ev.ends}
            />
            <button disabled={busy} className="cta">
              Salvar evento
            </button>
          </form>
          <FeedbackEditor data={data} reload={load} />
          <h2>Parceiros</h2>
          <MonthField
            label="Mês do relatório"
            value={month || data.day.slice(0, 7)}
            onChange={(v) => {
              choose(v);
              load(v).catch((err) => say(err.message));
            }}
          />
          {data.partners.map((p) => (
            <div className="panel" key={p.id}>
              <b>
                {p.name} · {p.category}
              </b>
              <p>
                {p.clicks || 0} cliques · {p.issued} códigos · {p.used} usos
              </p>
            </div>
          ))}
          <select
            aria-label="Editar parceiro"
            value={part.id || ""}
            onChange={(e) =>
              partner(data.partners.find((p) => p.id === e.target.value) || {})
            }
          >
            <option value="">Novo parceiro</option>
            {data.partners.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <form
            className="panel"
            key={"partner" + part.id + rev}
            onSubmit={submit("partner", { id: part.id })}
          >
            <label>
              Nome
              <input required name="name" defaultValue={part.name} />
            </label>
            <label>
              Categoria exclusiva
              <input required name="category" defaultValue={part.category} />
            </label>
            <label>
              Sugestão de cupom (opcional)
              <input name="benefit" defaultValue={part.benefit} />
            </label>
            <label>
              Valor da cota mensal em reais · vazio para combinar
              <input
                name="fee"
                inputMode="decimal"
                defaultValue={
                  part.fee == null ? "" : (part.fee / 100).toFixed(2)
                }
              />
            </label>
            {part.logo && <img src={part.logo} alt="Logo atual" />}

            <label>
              Logo
              <input
                name="file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
              />
            </label>

            <label>
              <input
                type="checkbox"
                name="master"
                defaultChecked={part.master}
              />{" "}
              Master
            </label>
            <label>
              <input
                type="checkbox"
                name="active"
                defaultChecked={part.active ?? true}
              />{" "}
              Ativo
            </label>
            <button className="cta" disabled={busy}>
              Salvar parceiro
            </button>
          </form>
        </>
      )}
    </main>
  );
}
