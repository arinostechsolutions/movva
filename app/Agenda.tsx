import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  Bookmark,
  CalendarPlus,
  ChevronRight,
  Medal,
  Share2,
  UsersRound,
  Ticket,
} from "lucide-react";
import { api, dateAdd, fmt, type Data, type EventItem } from "../lib/shared";
import { clockRJ, finished } from "../lib/races";
import {
  calendarEntry,
  eventNotice,
  upcoming,
  type Appointment,
  type Plan,
  type Update,
} from "../lib/planner";
import { publicOrigin } from "../lib/public-links";
import { track } from "./CountActions";
import "./agenda.css";

const date = (d: string) => fmt(d, { day: "2-digit", month: "short" });
const when = (e: Appointment) =>
  date(e.starts) +
  (e.info?.unknown ? " · Hora a confirmar" : " · " + e.starts.slice(11, 16));
const race = (id: string) =>
  "/?agenda=1&origem=agenda&prova=" + encodeURIComponent(id);
const teamUrl = (team: string) => "/equipes?id=" + encodeURIComponent(team);

function AddCalendar({ event, team }: { event: Appointment; team?: string }) {
  return (
    <button
      data-metric="exportCalendar"
      aria-label={"Adicionar ao calendário: " + event.title}
      onClick={() => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob([calendarEntry(event, team)], {
            type: "text/calendar;charset=utf-8",
          }),
        );
        link.download = "MOVVA-" + event.starts.slice(0, 10) + ".ics";
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }}
    >
      <CalendarPlus size={19} />
      <span>Calendário</span>
    </button>
  );
}

export async function changeFavorite(id: string, save: boolean) {
  await api("saveEvent", { event: id, save });
  if (save) track("favorite");
}

export function SaveRace({
  event,
  plan,
  login,
  reload,
}: {
  event: EventItem;
  plan?: Plan;
  login: () => void;
  reload: () => Promise<void>;
}) {
  const [busy, wait] = useState(false),
    [msg, say] = useState("");
  const saved = !!plan?.favorites.some((e) => e.id === event.id);
  const active = upcoming(event, clockRJ());
  if (!active && !saved) return null;
  return (
    <>
      <div className="saveRace">
        <button
          disabled={busy}
          aria-pressed={saved}
          onClick={async () => {
            if (!plan) return login();
            wait(true);
            try {
              await changeFavorite(event.id, !saved);
              await reload();
              say(
                saved
                  ? "Retirado da agenda."
                  : "Salvo em Perfil → Minha agenda. Isso não faz sua inscrição.",
              );
            } catch (e) {
              say((e as Error).message);
            } finally {
              wait(false);
            }
          }}
        >
          <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
          {saved ? "Salvo" : "Salvar"}
        </button>
        {active && <AddCalendar event={event} />}
      </div>
      {msg && (
        <p className="fine" role="status">
          {msg}
        </p>
      )}
    </>
  );
}
type Alert = { title: string; description: string; href: string };
export function notices(data: Data, now: string) {
  const alerts: Alert[] = [];
  if (!data.plan) return alerts;
  const soon = dateAdd(data.day, 3);
  for (const e of data.plan.favorites) {
    const description = eventNotice(e, now);
    if (description)
      alerts.push({ title: e.title, description, href: race(e.id) });
  }
  for (const r of data.plan.runs) {
    if (
      r.cancelled ||
      r.changed ||
      r.starts.slice(0, 10) <= dateAdd(data.day, 1)
    )
      alerts.push({
        title: r.title,
        description:
          (r.cancelled
            ? "Treino cancelado"
            : r.changed
              ? "Treino alterado"
              : "Treino da equipe") +
          " · " +
          when(r),
        href: teamUrl(r.team),
      });
  }
  for (const s of data.slots) {
    const end =
      s.finish || dateAdd(s.month.slice(0, 7) + "-01", 32).slice(0, 7) + "-01";
    const last = s.finish || dateAdd(end, -1);
    if (s.code && s.benefit && !s.used && last >= data.day && last <= soon)
      alerts.push({
        title: s.title,
        description: "Cupom válido até " + date(last),
        href: "/?clube=1#desafio-" + s.id,
      });
    if (s.ticket != null && s.outcome)
      alerts.push({
        title: s.title,
        description: "Resultado do sorteio disponível",
        href: "/?clube=1#desafio-" + s.id,
      });
  }
  return alerts;
}
export function Inbox({ items }: { items: Alert[] }) {
  return (
    <section className="planner">
      <h2>Avisos</h2>
      <p>
        Confira aqui as mudanças desde que você salvou cada evento, os próximos
        treinos e os benefícios.
      </p>
      {!items.length && (
        <p className="panel">
          Tudo em dia. Salve um evento para acompanhar as novidades.
        </p>
      )}
      {items.map((item) => (
        <a
          className="planLine"
          key={item.href + item.description}
          href={item.href}
        >
          <Bell />
          <span>
            <b>{item.title}</b>
            {item.description}
          </span>
          <ChevronRight />
        </a>
      ))}
    </section>
  );
}
export function NextUp({ data, open }: { data: Data; open: () => void }) {
  if (!data.plan) return null;
  const now = clockRJ();
  const events = data.plan.favorites.filter((e) => upcoming(e, now));
  const next = [...events, ...data.plan.runs.filter((r) => !r.cancelled)].sort(
    (a, b) => a.starts.localeCompare(b.starts),
  )[0];
  const coupons = data.slots.filter(
    (s) => s.code && s.benefit && !s.used,
  ).length;
  if (!next && !coupons) return null;
  return (
    <div className="planner nextUp">
      {next && (
        <button onClick={open} className="planLine">
          <Bookmark />
          <span>
            <em>{"team" in next ? "Treino da equipe" : "Na sua agenda"}</em>
            <b>{next.title}</b>
            {when(next)} · {next.city}
          </span>
          <ChevronRight />
        </button>
      )}
      {!!coupons && (
        <a href="/?clube=1#beneficios" className="planLine">
          <Ticket />
          <span>
            <b>
              {coupons === 1
                ? "1 cupom disponível"
                : coupons + " cupons disponíveis"}
            </b>
          </span>
          <ChevronRight />
        </a>
      )}
    </div>
  );
}
export function Schedule({ plan, browse }: { plan: Plan; browse: () => void }) {
  const [day, filter] = useState("");
  const now = clockRJ();
  const all = [...plan.favorites, ...plan.runs].sort((a, b) =>
    a.starts.localeCompare(b.starts),
  );
  const past = plan.favorites.filter((e) => finished(e, now));
  const items = all.filter((e) => !past.some((o) => o.id === e.id));
  const days = [...new Set(items.map((e) => e.starts.slice(0, 10)))];
  return (
    <section className="planner">
      <h2>Minha agenda</h2>
      <p>
        Seus favoritos e as próximas duas semanas de treinos da equipe. Salvar
        não confirma inscrição.
      </p>
      {!!items.length && (
        <div className="planDays">
          <button aria-pressed={!day} onClick={() => filter("")}>
            Tudo
          </button>
          {days.map((d) => (
            <button key={d} aria-pressed={day === d} onClick={() => filter(d)}>
              {fmt(d, { weekday: "short" })}
              <b>{date(d)}</b>
            </button>
          ))}
        </div>
      )}
      {!items.length && (
        <button className="cta" onClick={browse}>
          Encontrar eventos
        </button>
      )}
      {items
        .filter((e) => e.starts.startsWith(day))
        .map((e) => {
          const team = "team" in e ? e.team : undefined;
          const canceled =
            "team" in e ? e.cancelled : e.registration === "Cancelado";
          return (
            <div className="planLine" key={e.id + e.starts}>
              <a href={team ? teamUrl(team) : race(e.id)}>
                <em>
                  {canceled ? "Cancelado · " : team ? "Equipe · " : ""}
                  {when(e)}
                </em>
                <b>{e.title}</b>
                {[e.place, e.city].filter(Boolean).join(" · ")}
              </a>
              {!canceled && <AddCalendar event={e} team={team} />}
            </div>
          );
        })}
      {!!past.length && (
        <details>
          <summary>Eventos anteriores ({past.length})</summary>
          {past.map((e) => (
            <a key={e.id} className="planLine" href={race(e.id)}>
              {date(e.starts)} · {e.title}
            </a>
          ))}
        </details>
      )}
    </section>
  );
}

export function Invite({ plan }: { plan: Plan }) {
  const [code, set] = useState(plan.code),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const url = code ? publicOrigin + "/?amigo=" + encodeURIComponent(code) : "";
  return (
    <div className="friendInvite">
      <h3>Convide e ganhe</h3>
      <p>30 cadastros novos pelo seu link liberam mais 100 perguntas ao Coach de IA por 1 mês, além das 100 de toda conta. Uma vez por conta, sem renovação.</p>
      <progress max={30} value={Math.min(plan.friends,30)} aria-label="Cadastros por convite" />
      <p>{Math.min(plan.friends,30)}/30 cadastros {plan.giftUntil && (
        new Date(plan.giftUntil).getTime() > Date.now()
          ? `· ${plan.giftLeft} perguntas de bônus até ${new Date(plan.giftUntil).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})}`
          : "· Mês de bônus encerrado"
      )}</p>
      <button
        disabled={busy}
        className="moreRadar"
        onClick={async () => {
          wait(true);
          say("");
          try {
            if (!code) {
              set((await api("friendCode")).code);
              return;
            }
            if (navigator.share)
              await navigator.share({
                title: "MOVVA",
                text: "Vamos descobrir corridas e desafios na Região dos Lagos?",
                url,
              });
            else {
              await navigator.clipboard.writeText(url);
              say("Convite copiado.");
            }
            track("inviteFriend");
          } catch (err) {
            if ((err as Error).name !== "AbortError")
              say(url || "Não foi possível gerar o convite. Tente novamente.");
          } finally {
            wait(false);
          }
        }}
      >
        <Share2 size={17} />
        {url ? "Compartilhar convite" : "Criar convite para amigos"}
      </button>
      {url && (
        <input
          aria-label="Seu link de convite"
          readOnly
          onFocus={(e) => e.target.select()}
          value={url}
        />
      )}
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
export function Progress({ plan }: { plan: Plan }) {
  const badges = [
    ["Em movimento", plan.days, 1, "dia de treino em desafio"],
    ["Presença na equipe", plan.visits, 3, "check-ins"],
    ["Conexão MOVVA", plan.friends, 1, "cadastro por convite"],
  ] as const;
  return (
    <details className="planner progressBox">
      <summary>
        Minhas conquistas ·{" "}
        {badges.filter(([, n, target]) => n >= target).length}/3
      </summary>
      <p>Selos pessoais, sem ranking ou valor financeiro.</p>
      {badges.map(([label, n, target, rule]) => (
        <div className="planLine" key={label}>
          <Medal className={n >= target ? "won" : ""} />
          <span>
            <b>{label}</b>
            {target} {rule}
          </span>
          {n >= target ? "Conquistado" : n + "/" + target}
        </div>
      ))}
    </details>
  );
}
export function Regional({ plan }: { plan?: Plan }) {
  const [feed, set] = useState<Update[]>(),
    [more, expand] = useState(false);
  useEffect(() => {
    let live = true;
    api("regionalFeed")
      .then((d) => {
        if (live) set(d.items);
      })
      .catch(() => {
        if (live) set([]);
      });
    return () => {
      live = false;
    };
  }, []);
  return (
    <section className="planner regional">
      {plan && <Invite plan={plan} />}
      {!!feed?.length && (
        <>
          <h2>Indicações da região</h2>
          {feed.slice(0, more ? undefined : 3).map((e) => (
            <article key={e.id + e.code}>
              <a href={"/embaixadores?perfil=" + e.code + "&origem=comunidade"}>
                <UsersRound size={16} /> {e.name} · {date(e.day)}
                {e.sponsored ? " · Patrocinada" : ""}
              </a>
              <a className="planLine" href={race(e.id)}>
                <span>
                  <b>{e.title}</b>
                  {date(e.starts)} · {e.city}
                </span>
                <ArrowUpRight />
              </a>
            </article>
          ))}
          {feed.length > 3 && (
            <button className="moreRadar" onClick={() => expand(!more)}>
              {more ? "Mostrar menos" : "Mais indicações"}
            </button>
          )}
        </>
      )}
    </section>
  );
}
