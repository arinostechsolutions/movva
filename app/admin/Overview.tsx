"use client";
import CoachCosts from "./CoachCosts";
import Cities from "./Cities";
import Invites from "./Invites";
import { useEffect, useState } from "react";
import {
  Building2, Handshake, Route,
  Activity,
  MousePointer2,
  Users,
  Ticket,
  RefreshCw,
  ArrowUpRight,
  CalendarDays,
  MessageSquare,
  Inbox,
  ChartNoAxesCombined,
  Trophy,
  Store,
  ScanSearch,
  ExternalLink,
} from "lucide-react";
import { api, type Data } from "../../lib/shared";
import {
  devices,
  sources,
  firstPaths, stages, blockers, labels, runBands,
  pages,
  type Metric,
  type Metrics,
} from "../../lib/metrics";
import "./console.css";
export const areas = [
  ["inicio", "Visão geral", ChartNoAxesCombined],
  ["escritorio", "Escritório", Building2],
  ["jornada", "Jornada", Route],
  ["metricas", "Acessos e cliques", Activity],
  ["agenda", "Agenda", CalendarDays],
  ["radar", "Radar e IA", ScanSearch],
  ["avaliacoes", "Avaliações", MessageSquare],
  ["campanhas", "Campanhas", Trophy],
  ["embaixadores", "Embaixadores", Users],
  ["connect", "MOVVA Connect", Handshake],
  ["parceiros", "Parceiros", Store],
  ["atendimento", "Atendimento", Inbox],
] as const;
export function useArea() {
  const [area, set] = useState("inicio");
  useEffect(() => {
    function change() {
      const id = location.hash.slice(1);
      set(areas.some(([k]) => k === id) ? id : "inicio");
      window.scrollTo(0, 0);
    }
    change();
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  return area;
}
function pending(data: Data) {
  return {
    radar: data.drafts?.length || 0,
    avaliacoes:
      data.moderation?.filter((r) => r.status === "pending").length || 0,
    atendimento: data.requests?.length || 0,
    campanhas: data.slots.filter((s) => s.status === "pending").length,
  };
}
export function Rail({
  data,
  area,
  logout,
}: {
  data: Data;
  area: string;
  logout: React.ReactNode;
}) {
  const queue: Record<string, number> = pending(data);
  return (
    <div className="deskRail">
      <img alt="MOVVA" src="/movva.svg" />
      <div className="deskCap">Administração</div>
      <div role="navigation" aria-label="Painel">
        {areas.map(([id, title, Icon]) => (
          <a
            href={"#" + id}
            aria-current={area === id ? "page" : undefined}
            key={id}
          >
            <Icon size={19} />
            {title}
            {!!queue[id] && <b>{queue[id]}</b>}
          </a>
        ))}
      </div>
      <div className="railEnd">
        <a href="/" target="_blank" rel="noreferrer">
          <ExternalLink size={17} />
          Abrir MOVVA
        </a>
        {logout}
      </div>
    </div>
  );
}
const n = (v: number) => v.toLocaleString("pt-BR");
function bars(title: string, rows: [string, number][]) {
  const max = Math.max(...rows.map((r) => r[1]), 1);
  return (
    <div className="deskBox">
      <h3>{title}</h3>
      {rows.map(([label, hits]) => (
        <div className="deskRow" key={label}>
          <span>{label}</span>
          <b>{n(hits)}</b>
          <i>
            <u style={{ width: (hits / max) * 100 + "%" }} />
          </i>
        </div>
      ))}
    </div>
  );
}
export function Overview({ data, full }: { data: Data; full: boolean }) {
  const [days, period] = useState(7),
    [metrics, set] = useState<Metrics>(),
    [fail, error] = useState(false),
    [rev, refresh] = useState(0);
  useEffect(() => {
    let alive = true;
    set(undefined);
    error(false);
    api("metrics", { days })
      .then((r) => {
        if (alive) set(r);
      })
      .catch(() => {
        if (alive) error(true);
      });
    return () => {
      alive = false;
    };
  }, [days, rev]);
  const counts = metrics?.activity || [];
  const groups = (Object.keys(labels) as Metric[])
    .map((k) => ({
      k,
      hits: counts.reduce((a, r) => a + (r.metric === k ? r.hits : 0), 0),
    }))
    .sort((a, b) => b.hits - a.hits);
  const returns: Metric[] = ["firstDevice","return7","return30"];
  const count=(key:Metric)=>groups.find(g=>g.k===key)?.hits||0;
  const steps=Object.keys(stages) as Metric[];
  const visits=count("funnelVisit");
  const rate=(value:number,base:number)=>base?(100*value/base).toLocaleString("pt-BR",{maximumFractionDigits:1})+"%":"—";
  const by = (screen: boolean) =>
    groups.filter(
      (r) =>
        !Object.hasOwn(runBands,r.k) && !r.k.startsWith("funnel") && !returns.includes(r.k) && !devices.includes(r.k) &&
        !sources.includes(r.k) &&
        pages.includes(r.k) === screen,
    );
  const total = (screen: boolean) => by(screen).reduce((a, r) => r.hits + a, 0);
  const list = (screen: boolean): [string, number][] =>
    by(screen)
      .slice(0, full ? undefined : 5)
      .map((r) => [labels[r.k], r.hits]);
  const daily = Array.from({ length: days }, (_, i) => {
    const d = new Date(data.day + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + i + 1 - days);
    const day = d.toISOString().slice(0, 10);
    const hits = (screen: boolean) =>
      counts
        .filter(
          (r) =>
            r.day === day &&
            !Object.hasOwn(runBands,r.metric) && !r.metric.startsWith("funnel") && !returns.includes(r.metric) && !devices.includes(r.metric) &&
            !sources.includes(r.metric) &&
            pages.includes(r.metric) === screen,
        )
        .reduce((a, r) => a + r.hits, 0);
    return {
      name: day.slice(5).split("-").reverse().join("/"),
      views: hits(true),
      actions: hits(false),
    };
  });
  const max = Math.max(1, ...daily.flatMap((x) => [x.views, x.actions]));
  const queue: Record<string, number> = pending(data);
  const stats = metrics?.stats;
  const cards = [
    ["Acessos ao site e app", devices.reduce((sum,key)=>sum+count(key),0), Activity, "Inclui recargas e retornos"],
    ["Aberturas de telas", total(true), Activity, "Inclui retornos"],
    ["Interações", total(false), MousePointer2, "Cliques, filtros e buscas"],
    [
      "Novas contas",
      stats?.newAccounts,
      Users,
      stats?.accounts === 1
        ? "1 conta no total"
        : n(stats?.accounts || 0) + " contas no total",
    ],
    [
      "Resgates",
      stats?.used,
      Ticket,
      stats?.issued === 1
        ? "1 cupom emitido no período"
        : n(stats?.issued || 0) + " cupons emitidos no período",
    ],
  ] as const;
  return (
    <>
      <div className="deskTools">
        <div className="deskRange">
          {[1, 7, 30].map((v) => (
            <button key={v} aria-pressed={days === v} onClick={() => period(v)}>
              {v === 1 ? "Hoje" : v + " dias"}
            </button>
          ))}
        </div>
        <button onClick={() => refresh(rev + 1)}>
          <RefreshCw size={16} /> Atualizar métricas
        </button>
      </div>
      <CoachCosts key={rev} full={full}/>
      {fail ? (
        <p role="alert">
          Não foi possível abrir as métricas. Atualize ou entre novamente.
        </p>
      ) : !metrics ? (
        <p role="status">Consultando métricas…</p>
      ) : (
        <>
          <div className="deskCards">
            {cards.map(([title, value, Icon, note]) => (
              <div key={title} className="deskBox">
                <span>
                  <Icon size={18} />
                  {title}
                </span>
                <strong>{n(value || 0)}</strong>
                <p>{note}</p>
              </div>
            ))}
          </div>
          {metrics.activation && <section className="deskBox firstReport">
            <h3>Primeira ação após o cadastro</h3>
            <p>{metrics.activation.shown} viram as opções · {metrics.activation.skipped} pularam · {metrics.activation.undecided} sem resposta</p>
            <div className="firstPaths">
              {metrics.activation.paths.map(r=><article key={r.choice}>
                <h4>{firstPaths[r.choice]}</h4>
                <strong>{rate(r.completed,r.chosen)}</strong>
                <p>{r.completed} de {r.chosen} escolhas concluídas</p>
                <progress value={r.completed} max={r.chosen||1} aria-label={firstPaths[r.choice]}/>
                {r.choice==="community"&&<p>{r.requested} pedidos enviados · {r.completed} entradas aprovadas</p>}
                <p>{r.chosen-(r.choice==="community"?r.requested:r.completed)-r.expired} no prazo sem agir · {r.expired} sem ação em 7 dias</p>
              </article>)}
            </div>
            <p>Contas criadas no período. Cada escolha conta uma vez. A pessoa tem 7 dias para salvar uma prova, entrar em um desafio ou pedir entrada no grupo. A aprovação pode ocorrer depois.</p>
          </section>}
          <div className="deskGrid">
            {bars("Cadastro · "+rate(count("funnelDone"),visits)+" de conversão",steps.map((k,i)=>[
              labels[k]+(i?" · "+rate(count(k),count(steps[i-1]))+" da etapa anterior":""),count(k)
            ]))}
            <div className="deskBox">
              <h3>Onde as visitas param</h3>
              {visits?steps.slice(1).map((k,i)=><p key={k}><b>{Math.max(0,count(steps[i])-count(k))}</b> sem avançar de “{labels[steps[i]]}” para “{labels[k]}”</p>):<p>Aguardando visitas sem login.</p>}
              <p>Uma visita por aba na página principal, renovada após 30 min sem atividade medida no funil ou na virada do dia. Pode incluir quem já tem conta. Visitas em andamento ainda podem avançar.</p>
            </div>
            {bars("Dificuldades e trocas para login",(Object.keys(blockers) as Metric[]).map(k=>[labels[k],count(k)]))}
            <div className="deskBox">
              <h3>Como ler o cadastro</h3>
              <p>Contamos cada etapa e cada tipo de erro uma vez por visita, sem guardar o conteúdo dos campos. A mesma visita pode ter erros e terminar em sucesso.</p>
              <p>O funil começa na publicação da medição e não inclui perfis antigos em atualização. As novas contas vêm do banco e podem incluir cadastros sem medição.</p>
            </div>
          </div>
          <div className="deskGrid">
            <div className="deskBox">
              <h3>Atividade por dia</h3>
              <div className="deskKey">
                <i /> Aberturas <i /> Interações
              </div>
              {counts.length ? (
                <div className="deskChart">
                  {daily.map((r, i) => (
                    <div
                      key={r.name}
                      tabIndex={0}
                      aria-label={
                        r.name +
                        " · " +
                        r.views +
                        " aberturas e " +
                        r.actions +
                        " interações"
                      }
                    >
                      <i style={{ height: (r.views / max) * 100 + "%" }} />
                      <i style={{ height: (r.actions / max) * 100 + "%" }} />
                      <span>
                        {days < 10 || i % 5 === 0 || i === 29 ? r.name : ""}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="deskEmpty">
                  Sem interações registradas no período. Os novos contadores
                  começam na publicação do painel.
                </p>
              )}
              <p>
                Horário de Brasília · Contagens de uso, sem identificação de
                visitantes.
              </p>
            </div>
            <div className="deskBox">
              <h3>Para revisar</h3>
              {areas
                .filter(([id]) => id in queue)
                .map(([id, title]) => (
                  <a className="deskLink" key={id} href={"#" + id}>
                    {title}
                    <b>{queue[id]}</b>
                    <ArrowUpRight size={16} />
                  </a>
                ))}
            </div>
          </div>
          <div className="deskGrid equal">
            {bars("Patrocínio de desafios", [
              [
                "Cliques no Radar",
                groups.find((r) => r.k === "sponsorRadar")?.hits || 0,
              ],
              [
                "Aberturas do formulário",
                groups.find((r) => r.k === "proposal")?.hits || 0,
              ],
              ["Pedidos recebidos", stats?.proposals || 0],
            ])}
            <div className="deskBox">
              <h3>Propostas comerciais</h3>
              <p>
                Os pedidos incluem todos os canais da MOVVA. Aberturas e cliques
                podem se repetir.
              </p>
              <a href="#atendimento" className="deskLink">
                Ver pedidos pendentes{" "}
                <b>{data.requests?.filter((r) => r.details).length || 0}</b>
                <ArrowUpRight size={16} />
              </a>
              <a
                className="deskLink"
                href="/patrocinar"
                target="_blank"
                rel="noreferrer"
              >
                Abrir formulário <ExternalLink size={16} />
              </a>
            </div>
          </div>
          <div className="deskGrid equal">
            {bars("Corridas · contribuições voluntárias",(Object.keys(runBands) as Metric[]).map(key=>[labels[key],count(key)]))}
            <p>Cada envio resume até 28 dias de corridas sincronizadas. São contagens de envios, sem identificação do atleta. A elevação é opcional.</p>
            {bars("Primeiro acesso e retorno", returns.map(key=>[labels[key], groups.find(g=>g.k===key)?.hits||0]))}
            <div className="deskBox"><h3>Como interpretar</h3><p>Contagens por navegador neste período. O retorno é registrado somente no 7º ou no 30º dia após a primeira visita medida. Trocar de dispositivo ou limpar os dados inicia uma nova contagem. Os totais não representam contas únicas.</p></div>
          </div>
          <div className="deskGrid equal">
            {bars("Telas mais acessadas", list(true))}
            {bars(
              full ? "Todas as interações" : "Principais interações",
              list(false),
            )}
          </div>
          <div className="deskGrid equal">
            {[sources, devices].map((group, i) => (
              <div key={i}>
                {bars(
                  i ? "Como abriram a MOVVA" : "Origem das entradas",
                  groups
                    .filter((r) => group.includes(r.k))
                    .map((r) => [labels[r.k], r.hits]),
                )}
              </div>
            ))}
          </div>
          <p>
            Cada carregamento do app conta como uma entrada. A origem pode ficar
            oculta pelo navegador. Para medir a bio, use{" "}
            <a
              href="https://movvaaplicativo.com.br/?utm_source=instagram"
              target="_blank"
              rel="noreferrer"
            >
              movvaaplicativo.com.br/?utm_source=instagram
            </a>
          </p>
          <Cities key={"cities-"+rev} />
          <Invites key={"invites-"+rev} />
          <div className="deskBox">
            <h3>Eventos mais vistos</h3>
            <p>
              Uma visualização por evento, dispositivo e dia. Histórico
              disponível desde a ativação do selo Em alta.
            </p>
            {metrics.top.length ? (
              metrics.top.map((r, i) => (
                <div className="deskEvent" key={i}>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  <b>{r.title}</b>
                  <span>
                    {r.city} · {r.date}
                  </span>
                  <strong>{n(r.views)}</strong>
                </div>
              ))
            ) : (
              <p>Sem visualizações no período.</p>
            )}
          </div>
          <p>
            {data.events.length} eventos cadastrados · {stats?.joined}{" "}
            {stats?.joined === 1 ? "adesão" : "adesões"} a desafios pessoais no
            período · {data.weatherCalls ?? 0} consultas de clima no mês (UTC)
          </p>
        </>
      )}
    </>
  );
}
