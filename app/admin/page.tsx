"use client";
import Office from "./Office";
import Journey from "./Journey";
import { areas, Rail, Overview, useArea } from "./Overview";
import { LogOut } from "lucide-react";
import { MonthField, DateField } from "../Calendar";
import Loader from "../Loader";
import { stages, stage, clockRJ } from "../../lib/races";
import {Convert, Founders, TrialAlerts} from "./Founders";
import {OfferAdmin} from "../CommunityOffers";
import ConnectAdmin from "./ConnectAdmin";
import AmbAdmin from "./AmbAdmin";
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
  const area = useArea();
  const [selected,selectBrand]=useState("")
  const [archive,showArchive]=useState(false)
  function openBrand(id:string){selectBrand(id);location.hash="parceiros";window.scrollTo(0,0)}
  const [query, searchEvents] = useState("");
  const [filter, filterBy] = useState("");
  const [category, categoryBy] = useState("");
  const heading = areas.find(([id]) => id === area)?.[1];
  function agenda() {
    location.hash = "agenda";
  }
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
        if(action==="reopenRequest") showArchive(false);
        if (action === "event") event({});
        if (action === "partner") partner({});
        reset((r) => r + 1);
        say(
          action==="retryRadar" ? result.completed ? `Consulta concluída · ${result.sources} fontes · ${result.count} novas sugestões.` : result.reason || "Consulta em andamento ou indisponível." :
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
    <main className={data?.admin ? "desk" : "wrap admin deskLogin"}>
      {!data?.admin && (
        <>
          <img className="brand" src="/movva.svg" alt="MOVVA" />
          <h1>Painel</h1>
        </>
      )}
      {msg && <aside onClick={() => say("")}>{msg} ×</aside>}
      {!data?.admin ? (
        <form className="panel" onSubmit={submit("login")}>
          <label>
            Senha
            <input name="password" type="password" required />
          </label>
          <label>
            Código do autenticador (se ativado)
            <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} />
          </label>
          <button className="cta" disabled={busy}>
            Entrar
          </button>
        </form>
      ) : (
        <>
          <Rail
            area={area}
            data={data}
            logout={
              <form onSubmit={submit("logout")}>
                <button disabled={busy}>
                  <LogOut size={17} />
                  Sair
                </button>
              </form>
            }
          />
          <div className="deskBody">
            <div className="deskTitle">
              <div>
                <div className="deskCap">MOVVA / Região dos Lagos</div>
                <h1>{heading}</h1>
              </div>
              <span>{data.day.split("-").reverse().join("/")}</span>
            </div>
            {(area==="inicio"||area==="parceiros")&&<TrialAlerts data={data} open={openBrand}/>}
            {area === "escritorio" && <Office />}
            {area === "jornada" && <Journey />}
            {(area === "inicio" || area === "metricas") && (
              <Overview data={data} full={area === "metricas"} />
            )}
            <div className="admin deskContent">
              <div hidden={area !== "atendimento"}>
                <nav className="inboxTabs" aria-label="Fila de atendimento">
                  <button aria-pressed={!archive} onClick={()=>showArchive(false)}>Pendentes ({data.requests?.length || 0})</button>
                  <button aria-pressed={archive} onClick={()=>showArchive(true)}>Parcerias atendidas ({data.attended?.length || 0})</button>
                </nav>
                <details open className="panel">
                  <summary>{archive?"Histórico de parcerias":"Atendimento e privacidade"}</summary>
                  <p>
                    Confirme a identidade antes de compartilhar ou alterar
                    dados. Responda por e-mail ou, para patrocínios, pelo WhatsApp
                    informado. Só então marque como atendido.
                  </p>
                  {(archive?data.attended:data.requests)?.map((r) => (
                    <article key={r.id} className="panel">
                      <b>{r.subject}</b>
                      <p>
                        {r.received} · {r.id}
                      </p>
                      <p style={{ whiteSpace: "pre-wrap" }}>{r.message}</p>
                      {r.details && (
                        <p>
                          {r.details.store} · {r.details.category} ·{" "}
                          {r.details.city} · {r.details.age} · {r.details.units}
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
                            (r.quote && r.details && !r.sponsor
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
                          WhatsApp ({r.whatsapp.slice(0, 2)}){" "}
                          {r.whatsapp.slice(2)}
                        </a>
                      )}
                      {r.details&&!r.sponsor&&<OfferAdmin id={r.id} data={data} refresh={load}/>}
                      {r.report_post && (
                        <button type="button" disabled={busy} onClick={async () => {
                          if (!confirm("Remover a publicação denunciada para todos?")) return;
                          wait(true);
                          try { await api("removeReported", { id: r.report_post }); await load(); say("Publicação removida."); }
                          catch (err: any) { say(err.message); }
                          finally { wait(false); }
                        }}>Remover publicação</button>
                      )}
                      {r.subject !== "Denúncia na comunidade" && !data.offers?.some(o=>o.request_id===r.id)&&<Convert ticket={r} reload={load} open={openBrand}/>}
                      <form onSubmit={e=>{
                        if(!archive && r.details && !r.sponsor && !confirm("Arquivar sem ativar a parceria? O pedido continuará em Parcerias atendidas.")){e.preventDefault();return}
                        return submit(archive?"reopenRequest":"resolveRequest",{id:r.id})(e)
                      }}>
                        <button disabled={busy}>{archive?"Reabrir atendimento":r.details&&!r.sponsor?"Arquivar sem ativar parceria":"Marcar como atendido"}</button>
                      </form>
                    </article>
                  ))}
                </details>
              </div>
              {area === "connect" && <ConnectAdmin />}
              {area === "embaixadores" && <AmbAdmin />}
              <div hidden={area !== "campanhas"}>
                <SlotAdmin data={data} reload={load} />
              </div>
              <div hidden={area !== "avaliacoes"}>
                <h2>Avaliações MOVVA</h2>
                <p>
                  Publique críticas e elogios pelos mesmos critérios. Retenha
                  dados pessoais, ataques e acusações sem comprovação.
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
                        {status === "pending"
                          ? "Aguardando revisão"
                          : "Publicadas"}{" "}
                        ({list.length})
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
                <FeedbackEditor data={data} reload={load} />
              </div>
              <div hidden={area !== "radar"}>
                {data.radarHealth && <section className="panel" aria-live="polite">
                  <h3>Radar hoje · {data.radarHealth.state}</h3>
                  <p>{data.radarHealth.done} de {data.radarHealth.total} tarefas concluídas</p>
                  {data.radarHealth.issues.map(r=><div key={r.task}>
                    <b>{r.label}</b>
                    <p>{r.status==="ok"?"Recuperada":r.status==="running"?"Em andamento":r.status==="critical"?"Falha crítica":"Pendente"} · {r.reason || (r.status==="running"?"Aguarde a conclusão":"Sem registro de conclusão")}</p>
                    {r.retry && <form onSubmit={submit("retryRadar",{task:r.task})}>
                      <button disabled={busy}>{busy?"Aguarde…":"Reprocessar só esta consulta"}</button>
                    </form>}
                  </div>)}
                  {data.radarHealth.issues.some(r=>r.retry)&&<small>A consulta usa o orçamento diário. Nenhum evento será publicado automaticamente.</small>}
                </section>}
                <details className="panel">
                  <summary>Consumo do Radar · últimos 7 dias</summary>
                  {!data.radarCosts?.length && <p>Aguardando a primeira execução com medição.</p>}
                  {data.radarCosts?.map(r=><p key={r.day}><b>{r.day.split("-").reverse().join("/")} · US$ {(r.micro/1e6).toFixed(4).replace(".",",")}</b> · {r.searches} buscas · {r.tokens.toLocaleString("pt-BR")} tokens de entrada e saída · {r.calls} respostas</p>)}
                  <p>Estimativa da Anthropic pelo consumo informado. Não inclui outras rotinas, impostos ou chamadas sem retorno de uso.</p>
                </details>
                <div className="deskFilters">
                  <input
                    type="search"
                    placeholder="Buscar sugestão ou cidade"
                    aria-label="Buscar sugestão"
                    value={filter}
                    onChange={(e) => filterBy(e.target.value)}
                  />
                  <select
                    aria-label="Categoria da sugestão"
                    value={category}
                    onChange={(e) => categoryBy(e.target.value)}
                  >
                    <option value="">Todas as categorias</option>
                    {Array.from(
                      new Set(data.drafts?.map((d) => d.category)),
                    ).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <details open>
                  <summary>
                    Sugestões do Claude ({data.drafts?.length || 0})
                  </summary>
                  {data.drafts
                    ?.filter(
                      (d) =>
                        (!category || d.category === category) &&
                        [d.payload.title, d.payload.note, d.payload.city]
                          .join(" ")
                          .toLowerCase()
                          .includes(filter.trim().toLowerCase()),
                    )
                    .map(({ id, category, payload: p }) => (
                      <article key={id} className="panel">
                        <b>
                          {category} · {p.title}
                        </b>
                        <p>{p.note}</p>
                        {p.whatsapp && <p>Inscrição por WhatsApp · confira o destino no <a href={p.whatsappSource||p.url} target="_blank" rel="noreferrer">anúncio público</a> antes de aprovar.</p>}
                        {p.positive && <p>Elogios · {p.positive}</p>}
                        {p.negative && <p>Pontos de atenção · {p.negative}</p>}
                        {category === "Relato a verificar" && (
                          <p>
                            Confira o relato na publicação original antes de
                            usar o editor de opiniões.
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
                          <form onSubmit={submit("saveClubSource", { id })}>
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
                            <button disabled={busy}>
                              Salvar como fonte interna do Radar
                            </button>
                          </form>
                        )}
                        {category === "Síntese" && (
                          <form
                            onSubmit={submit("draft", { id, publish: true })}
                          >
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
                            <button disabled={busy}>
                              Publicar síntese revisada
                            </button>
                          </form>
                        )}
                        {p.event && (
                          <button
                            type="button"
                            onClick={() => {
                              const known = data.events.find(
                                (e) => e.id === p.target,
                              );
                              agenda();
                              event({
                                ...known,
                                ...p.event,
                                info:{...known?.info,...(p.whatsapp?{whatsapp:p.whatsapp}:{})},
                                id: known?.id,
                                draft: id,
                              });
                              reset((n) => n + 1);
                              requestAnimationFrame(() =>
                                document
                                  .getElementById("edit-event")
                                  ?.scrollIntoView(),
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
                  <summary>
                    Links para conferir ({data.sources?.length || 0})
                  </summary>
                  <p>
                    Sugestões da busca diária. Verifique a fonte e procure
                    edições duplicadas antes de publicar.
                  </p>
                  {data.sources?.map((s) => (
                    <article key={s.id} className="panel">
                      <a href={s.url} target="_blank" rel="noreferrer">
                        {s.title} · {new URL(s.url).hostname} ↗
                      </a>
                      <button
                        onClick={() => {
                          agenda();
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
              </div>
              <div hidden={area !== "agenda"}>
                <details>
                  <summary>Revisão diária das próximas provas</summary>
                  <p>
                    Confira lotes e inscrições nas páginas oficiais. Salve o
                    evento para marcar a conferência de hoje.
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
                <input
                  type="search"
                  placeholder="Buscar evento por nome, cidade ou organizadora"
                  aria-label="Buscar evento"
                  value={query}
                  onChange={(e) => searchEvents(e.target.value)}
                />
                <select
                  aria-label="Editar evento"
                  value={ev.id || ""}
                  onChange={(e) =>
                    event(
                      data.events.find((i) => i.id === e.target.value) || {},
                    )
                  }
                >
                  <option value="">Novo evento</option>
                  {data.events
                    .filter(
                      (i) =>
                        ev.id === i.id ||
                        [i.title, i.city, i.organizer]
                          .join(" ")
                          .toLowerCase()
                          .includes(query.trim().toLowerCase()),
                    )
                    .map((i) => (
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
                    O diferencial aparece no card da prova. A IA lê a divulgação
                    diariamente e identifica etapas de circuitos. Até 12 provas novas ou alteradas por vez. Revise
                    e edite no formulário abaixo.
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
                            " diferenciais publicados em " +
                            r.checked +
                            " provas. Falhas de leitura: " + r.failed,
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
                          defaultValue={String(
                            ev[key as keyof EventItem] ?? "",
                          )}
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
                    Preço inicial em reais · 0 para gratuito, vazio se
                    desconhecido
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
                    Inscrição por WhatsApp (opcional)
                    <input type="text" name="registrationWhatsapp" placeholder="Link oficial ou número comercial com DDD" defaultValue={ev.info?.whatsapp||""}/>
                  </label>
                  <label><input type="checkbox" name="verifiedWhatsapp"/> Conferi o link de inscrição no anúncio da organização.</label>
                  <label>
                    Situação das inscrições
                    <select name="registration" defaultValue={ev.registration}>
                      {stages.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <details open={ev.registration === "Cancelado"}>
                    <summary>Aviso de cancelamento</summary>
                    <p>Escolha Cancelado acima para exibir o aviso no lugar da inscrição.</p>
                    <label>Orientação aos inscritos
                      <textarea name="cancelNotice" maxLength={450} defaultValue={ev.info?.cancellation?.notice} />
                    </label>
                    <label>Comunicado oficial
                      <input name="cancelUrl" type="url" pattern="https://.+" defaultValue={ev.info?.cancellation?.url} />
                    </label>
                  </details>
                  <p>
                    Com abertura programada, a situação muda automaticamente.
                    Encerramento manual, esgotamento e cancelamento têm
                    prioridade.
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
              </div>
              <div hidden={area !== "parceiros"}>
                <Founders data={data} selected={selected} key={selected} open={openBrand} reload={load}/>
                {[...(data.requests??[]),...(data.attended??[])].filter(r=>r.details&&!r.sponsor).map(r=>(
                  <details key={r.id} className="panel">
                    <summary>{r.details?.store} · {data.offers?.some(o=>o.request_id===r.id)?"Comunidade":data.attended?.some(a=>a.id===r.id)?"Atendido sem ativação":"Aguardando ativação"}</summary>
                    <p>{r.received} · {r.details?.city} · {r.details?.link}</p>
                    <p style={{whiteSpace:"pre-wrap"}}>{r.message}</p>
                    <OfferAdmin id={r.id} data={data} refresh={load}/>
                    {!data.offers?.some(o=>o.request_id===r.id)&&<Convert ticket={r} reload={load} open={openBrand}/>}
                  </details>
                ))}
                <h2>Campanhas com vigência no mês</h2>
                <p>Os totais consideram toda a duração das campanhas que passam pelo mês escolhido.</p>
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
                      {p.clicks || 0} cliques · {p.issued} códigos · {p.used}{" "}
                      usos
                    </p>
                      <button type="button" onClick={()=>{openBrand(p.id);window.scrollTo(0,0)}}>Gerenciar parceria ↗</button>
                  </div>
                ))}
                <select
                  aria-label="Editar parceiro"
                  value={part.id || ""}
                  onChange={(e) =>
                    partner(
                      data.partners.find((p) => p.id === e.target.value) || {},
                    )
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
                    <input
                      required
                      name="category"
                      defaultValue={part.category}
                    />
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
                    Logo · 600 × 600 px · até 8 MB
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
              </div>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
