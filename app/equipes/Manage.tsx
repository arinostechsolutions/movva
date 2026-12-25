"use client";
import {Ranking,type Metric} from "../Ranking";
import "../ranking.css";
import { teamUrl } from "../../lib/public-links";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Share2,
  RefreshCw,
  Check,
  UsersRound,
} from "lucide-react";
import { api, dateAdd, fmt, upload } from "../../lib/shared";
import { clockRJ } from "../../lib/races";
import Directory, { Banner, type Team } from "./Directory";
import Impact from "./Impact";
import { communityKinds } from "../../lib/community-types";
import Loader from "../Loader";
import { DateField } from "../Calendar";

type Run = {
  campaign?: string;
  purpose?: string;
  outcome?: string;
  id: string;
  starts: string;
  place: string;
  changed: boolean;
  cancelled: boolean;
  attended: boolean;
  total?: number;
  weekday: number;
  usual: string;
  time: string;
  ending: boolean;
};
type Detail = Team & {
  leader: string;
  ranking: Metric;
  ambassador:boolean;
  owner: boolean;
  tag: string;
  story: string;
  gallery: string[];
  logged: boolean;
  stats?: { members: number; pending: number };
  runs: Run[];
  week: string;
};
type Kind = "attendance" | "members" | "pending";
type Person = {
  manager?: boolean;
  tag: string;
  name: string;
  athlete?: string;
  arrival?: string;
};
const days = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
];
const short = (s: string) => fmt(s, { day: "2-digit", month: "short" });
const formats = "image/jpeg,image/png,image/webp";
function Editor({
  team,
  submit,
  close,
}: {
  team?: Detail;
  submit: (f: FormData) => void;
  close: () => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      <h2>{team ? "Editar perfil" : "Criar comunidade"}</h2>
      <p>
        Perfil público na MOVVA. O nome de quem criou a comunidade fica visível.
        Use apenas fotos autorizadas.
      </p>
      <label>
        Entrada
        <select name="access" disabled={!!team&&!team.owner} defaultValue={team?.access??"public"}>
          {team?.access==="approval"&&<option value="approval">Por aprovação</option>}
          <option value="public">Pública · entrada imediata</option>
          <option value="private">Privada · só por convite</option>
        </select>
      </label>
      <label>
        Tipo de comunidade
        <select name="kind" defaultValue={team?.kind}>
          {communityKinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label>
        Instituição ou organização (opcional)
        <input
          name="institution"
          maxLength={100}
          defaultValue={team?.institution}
        />
      </label>
      <label>
        Nome da comunidade
        <input
          required
          name="name"
          minLength={2}
          maxLength={60}
          defaultValue={team?.name}
        />
      </label>
      <label>
        Cidade
        <input
          required
          name="city"
          minLength={2}
          maxLength={60}
          defaultValue={team?.city}
        />
      </label>
      <label>
        História
        <textarea
          rows={4}
          name="story"
          defaultValue={team?.story}
          minLength={5}
          required
          maxLength={900}
          placeholder="Como nasceu a comunidade? Quem pode participar?"
        />
      </label>
      {(["photo", "cover"] as const).map((k) => (
        <div key={k}>
          <label>
            {k === "photo" ? "Foto de perfil · 600 × 600" : "Capa · 1200 × 460"}{" "}
            px
            <input type="file" name={k} accept={formats} />
          </label>
          {team?.[k] && (
            <label>
              <input type="checkbox" name={"remove" + k} /> Remover imagem atual
            </label>
          )}
        </div>
      ))}
      <label>
        Galeria · até 6 fotos de 1200 × 900 px
        <input type="file" multiple accept={formats} name="gallery" />
      </label>
      <div className="teamPhotos">
        {team?.gallery.map((src, i) => (
          <label key={i}>
            <img alt={"Imagem " + (i + 1)} src={src} />
            <input type="checkbox" name="removed" value={i} /> Remover
          </label>
        ))}
      </div>
      <p>JPG, PNG ou WebP · até 8 MB por foto</p>
      <button className="teamAdd">
        {team ? "Salvar perfil" : "Publicar comunidade"}
      </button>
      <button type="button" onClick={close}>
        Cancelar
      </button>
    </form>
  );
}
export default function TeamsPage() {
  const [inviteCode, setInviteCode] = useState("");
  const [id, pick] = useState<string>(),
    [edit, editing] = useState(false),
    [team, set] = useState<Detail>(),
    [offset, shift] = useState(0),
    [busy, lock] = useState(false),
    [error, say] = useState(""),
    [version, reload] = useState(0),
    [now, tick] = useState(clockRJ);
  const [list, show] = useState<{ kind: Kind; run?: string; page: number }>(),
    [people, fill] = useState<{ items: Person[]; more: boolean }>();
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const teamId=params.get("id") || "";
    pick(teamId);
    const code=new URLSearchParams(location.hash.slice(1)).get("convite");
    if(teamId){
      const key="teamLink:"+teamId;
      if(code && /^[a-f0-9-]{36}$/i.test(code)){
        sessionStorage.setItem(key,code);
        history.replaceState(null,"",location.pathname+location.search);
      }
      setInviteCode(sessionStorage.getItem(key)||"");
    }
    editing(!params.has("id") && params.has("nova"));
    const timer = setInterval(() => tick(clockRJ()), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!id) return;
    let live = true;
    api("teamDetail", { id, offset })
      .then((r) => {
        if (live) set(r);
      })
      .catch((e) => {
        if (live) say(e.message);
      });
    return () => {
      live = false;
    };
  }, [id, offset, version]);
  useEffect(() => {
    if (!list || !team) return;
    let live = true;
    fill(undefined);
    api("teamPeople", { id, ...list, week: team.week })
      .then((r) => {
        if (live) fill(r);
      })
      .catch((e) => {
        if (live) {
          show(undefined);
          say(e.message);
        }
      });
    return () => {
      live = false;
    };
  }, [list, team, id]);
  function move(n: number) {
    show(undefined);
    set(undefined);
    shift(n);
    say("");
  }
  async function run(work: () => Promise<void>) {
    if (busy) return;
    lock(true);
    say("");
    try {
      await work();
    } catch (e) {
      say((e as Error).message);
    } finally {
      lock(false);
    }
  }
  function save(f: FormData) {
    run(async () => {
      const removed = f.getAll("removed").map(Number),
        files = (f.getAll("gallery") as File[]).filter((x) => x.size);
      if (files.length + (team?.gallery.length || 0) - removed.length > 6)
        throw Error("Escolha até seis fotos no total.");
      const source = { team: id || "" };
      const media: Record<string, string | null> = {};
      for (const k of ["photo", "cover"]) {
        const file = f.get(k) as File;
        if (file.size) media[k] = await upload(file, true, source);
        else if (f.has("remove" + k)) media[k] = null;
      }
      const gallery = [];
      for (const file of files) gallery.push(await upload(file, true, source));
      const result = await api("teamSave", {
        id,
        ...media,
        removed,
        gallery,
        access: !f.get("access")||f.get("access")==="approval"?undefined:f.get("access"),
        kind: f.get("kind"),
        institution: f.get("institution"),
        name: f.get("name"),
        city: f.get("city"),
        story: f.get("story"),
      });
      location.replace("/equipes?id=" + result.id + "&gestao=1");
    });
  }
  const act = (action: string, fields: object = {}, form?: HTMLFormElement) =>
    run(async () => {
      const result = await api("team" + action, {
        id,
        week: team?.week,
        ...fields,
      });
      form?.closest("details")?.removeAttribute("open");
      form?.reset();
      if ((action === "Role" || action === "Decide") && list)
        show({ ...list, page: 0 });
      if (result.first && team) {
        move(
          Math.round(
            (Date.parse(result.first) - Date.parse(team.week)) / 604800000,
          ) + offset,
        );
      }
      reload((v) => v + 1);
    });
  function schedule(e: FormEvent<HTMLFormElement>, r?: Run) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    if (r) {
      const [day, time] = String(f.get("starts")).split("T");
      act(
        "Change",
        { run: r.id, day, time, place: f.get("place"), cancelled: false },
        form,
      );
    } else
      act(
        "Run",
        {
          weekday: Number(f.get("weekday")),
          time: f.get("time"),
          place: f.get("place"),
        },
        form,
      );
  }
  function roster(kind: Kind, run?: string) {
    if (!list || list.kind !== kind || list.run !== run) return;
    return (
      <div className="teamRoster">
        {!people ? (
          <Loader size="section" />
        ) : (
          <>
            {!people.items.length && <p>Ninguém por aqui ainda.</p>}
            {people.items.map((p, i) => (
              <div className="teamRow" key={p.athlete || i}>
                <div style={{ marginRight: "auto" }}>
                  <b>{p.name}</b>
                  {p.manager && <small> · Admin</small>} <small>#{p.tag}</small>
                </div>
                {p.arrival || (
                  <>
                    {kind === "pending" && (
                      <button
                        className="teamAdd"
                        onClick={() =>
                          act("Decide", { athlete: p.athlete, accept: true })
                        }
                      >
                        Aceitar
                      </button>
                    )}
                    {kind === "members" && team?.owner && (
                      <button
                        onClick={() => {
                          const verb = p.manager
                            ? "Remover acesso de administração de "
                            : "Dar acesso à gestão, presenças e relatórios a ";
                          if (confirm(verb + p.name + "?"))
                            act("Role", {
                              athlete: p.athlete,
                              manager: !p.manager,
                            });
                        }}
                      >
                        {p.manager ? "Retirar função" : "Tornar admin"}
                      </button>
                    )}
                    {!p.manager && (
                      <button
                        onClick={() => {
                          if (confirm("Confirmar para " + p.name + "?"))
                            act("Decide", {
                              athlete: p.athlete,
                              accept: false,
                              member: kind === "members",
                            });
                        }}
                      >
                        {kind === "members" ? "Remover" : "Recusar"}
                      </button>
                    )}
                  </>
                )}
              </div>
            ))}
            {list.page > 0 && (
              <button onClick={() => show({ ...list, page: list.page - 1 })}>
                Anterior
              </button>
            )}
            {people.more && (
              <button onClick={() => show({ ...list, page: list.page + 1 })}>
                Próxima
              </button>
            )}
            <button onClick={() => show(undefined)}>Fechar lista</button>
          </>
        )}
      </div>
    );
  }
  return (
    <main className="teams teamPage">
      <div className="teamRow">
        <a href="/?equipes=1">
          <ArrowLeft size={18} /> Comunidades
        </a>
        <img width={100} src="/movva.svg" alt="MOVVA" />
      </div>
      {error && (
        <button role="alert" className="teamError" onClick={() => say("")}>
          {error} ×
        </button>
      )}
      <fieldset disabled={busy}>
        {edit ? (
          <Editor
            team={team}
            submit={save}
            close={() => (team ? editing(false) : location.assign("/equipes"))}
          />
        ) : id === "" ? (
          <Directory />
        ) : !team ? (
          !error && <Loader size="section" />
        ) : (
          <>
            <div className="teamCard">
              <Banner team={team} />
              <section>
                <div className="teamRow">
                  <span className="teamKicker">{team.city}</span>
                  <button
                    aria-label="Compartilhar comunidade"
                    onClick={() =>
                      run(async () => {
                        const url = teamUrl(team.id);
                        if (navigator.share)
                          await navigator.share({
                            title: team.name,
                            url,
                          });
                        else {
                          await navigator.clipboard.writeText(url);
                          say("Link copiado");
                        }
                      })
                    }
                  >
                    <Share2 size={17} />
                  </button>
                </div>
                {team.founding && (
                  <span className="foundingCommunity">
                    Comunidade Fundadora
                  </span>
                )}
                <h1>{team.name}</h1>
                <strong>
                  {[team.kind, team.institution].filter(Boolean).join(" · ")}
                </strong>
                <p>Por {team.leader}{team.ambassador && " · Embaixador MOVVA"}</p>
                <div className="teamStory">{team.story}</div>
                {(team.owner||team.approved)&&<Ranking key={team.id} id={team.id} initial={team.ranking} owner={team.owner} call={api}/> }
                {!!team.gallery.length && (
                  <div className="teamPhotos">
                    {team.gallery.map((src, i) => (
                      <a
                        key={i}
                        target="_blank"
                        rel="noopener noreferrer"
                        href={src}
                      >
                        <img
                          alt={"Foto da comunidade " + (i + 1)}
                          loading="lazy"
                          src={src}
                        />
                      </a>
                    ))}
                  </div>
                )}
                {team.mine ? (
                  <>
                    <button onClick={() => editing(true)}>Editar perfil</button>
                    {team.access==="private"&&<form onSubmit={e=>{
                      e.preventDefault()
                      const f=e.currentTarget
                      act("Invite",{username:new FormData(f).get("username")},f)
                    }}>
                      <label>Convidar por 7 dias<input required name="username" placeholder="@usuario" maxLength={45}/></label>
                      <button disabled={busy}>Convidar</button>
                    </form>}
                    {!team.owner && (
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              "Sair da comunidade e perder o acesso de administração?",
                            )
                          )
                            act("Leave");
                        }}
                      >
                        Sair da comunidade
                      </button>
                    )}
                  </>
                ) : !team.logged ? (
                  <a className="teamAdd" href={"/?equipe=" + id}>
                    Entrar na conta
                  </a>
                ) : team.access==="private"&&!team.approved&&!team.invited&&!inviteCode ? (
                  <p>Somente por convite.</p>
                ) : !team.approved && (team.approved===null||team.access!=="approval") ? (
                  <>
                    <p>
                      Seu nome e seus check-ins serão visíveis aos
                      administradores da comunidade.
                    </p>
                    <button className="teamAdd" onClick={() => act("Join", {shareManagement:true,code:team.id===id?inviteCode:""})}>
                      {team.invited||inviteCode?"Aceitar convite":team.access==="public"?"Entrar":"Pedir para entrar"}
                    </button>
                  </>
                ) : (
                  <div className="teamRow">
                    <b>
                      {team.approved
                        ? "Você faz parte"
                        : "Aguardando aprovação"}{" "}
                      <small>#{team.tag}</small>
                    </b>
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            team.approved
                              ? "Sair da comunidade?"
                              : "Cancelar pedido?",
                          )
                        )
                          act("Leave");
                      }}
                    >
                      {team.approved ? "Sair" : "Cancelar pedido"}
                    </button>
                  </div>
                )}
              </section>
            </div>
            {team.stats && (
              <>
                <div className="teamTabs">
                  <button onClick={() => show({ kind: "pending", page: 0 })}>
                    Pedidos · {team.stats.pending}
                  </button>
                  <button onClick={() => show({ kind: "members", page: 0 })}>
                    <UsersRound size={16} /> Membros · {team.stats.members}
                  </button>
                </div>
                {!team.owner && <small>Os totais incluem registros antigos. Só o responsável vê os nomes desses registros.</small>}
                {team.owner && (
                  <small>
                    Para dividir a gestão, abra Membros e selecione Tornar
                    admin. Só você pode dar ou retirar essa função.
                  </small>
                )}
                {roster("pending")}
                {roster("members")}
                <Impact key={version} team={team} today={now.slice(0, 10)} />
                <details className="teamRun" key={"action" + version}>
                  <summary>+ Criar ação ou campanha</summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      const [day, time] = String(f.get("starts")).split("T");
                      act(
                        "Campaign",
                        {
                          day,
                          time,
                          campaign: f.get("campaign"),
                          purpose: f.get("purpose"),
                          place: f.get("place"),
                        },
                        e.currentTarget,
                      );
                    }}
                  >
                    <p>
                      Encontro único nas próximas 12 semanas. A ação aparece na
                      agenda pública da comunidade e aceita check-in dos
                      membros.
                    </p>
                    <label>
                      Nome da ação
                      <input
                        name="campaign"
                        required
                        minLength={2}
                        maxLength={120}
                      />
                    </label>
                    <label>
                      Objetivo e como participar
                      <textarea
                        name="purpose"
                        required
                        minLength={3}
                        maxLength={400}
                      />
                    </label>
                    <DateField
                      label="Data e horário"
                      name="starts"
                      time
                      required
                      min={now.slice(0, 10)}
                      max={dateAdd(team.week, 90 - offset * 7)}
                    />
                    <label>
                      Local
                      <input
                        name="place"
                        required
                        minLength={2}
                        maxLength={120}
                      />
                    </label>
                    <button className="teamAdd">Publicar ação</button>
                  </form>
                </details>
              </>
            )}
            <div className="teamRow">
              <h2>Agenda da semana</h2>
              <button
                aria-label="Atualizar agenda e presenças"
                onClick={() =>
                  run(async () => set(await api("teamDetail", { id, offset })))
                }
              >
                <RefreshCw size={17} />
              </button>
              {offset !== 0 && <button onClick={() => move(0)}>Hoje</button>}
            </div>
            <div className="teamRow">
              <button
                disabled={offset <= -520}
                aria-label="Semana anterior"
                onClick={() => move(offset - 1)}
              >
                <ChevronLeft />
              </button>
              <b>
                {short(team.week)} — {short(dateAdd(team.week, 6))} ·{" "}
                {dateAdd(team.week, 6).slice(0, 4)}
              </b>
              <button
                disabled={offset >= 12}
                aria-label="Próxima semana"
                onClick={() => move(offset + 1)}
              >
                <ChevronRight />
              </button>
            </div>
            {!team.runs.length && <p>Sem encontros nesta semana.</p>}
            {team.runs.map((r) => {
              const [day, time] = r.starts.split("T"),
                minutes =
                  (Date.parse(now + "Z") - Date.parse(r.starts + "Z")) / 60000;
              return (
                <div
                  className="teamRun"
                  key={r.id + team.week + r.starts + r.place + r.cancelled}
                >
                  <div className="teamKicker">
                    {r.cancelled
                      ? "Cancelado"
                      : r.changed
                        ? "Remarcado"
                        : r.campaign
                          ? "Ação da comunidade"
                          : days[r.weekday] + " • semanal"}
                  </div>
                  <h3>
                    {r.campaign && (
                      <>
                        {r.campaign}
                        <br />
                      </>
                    )}
                    {fmt(day, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}{" "}
                    · {time}
                  </h3>
                  <p>
                    <MapPin size={15} /> {r.place}
                  </p>
                  {r.campaign && <p>{r.purpose}</p>}
                  {!r.cancelled &&
                    (team.mine || team.approved) &&
                    (r.attended ? (
                      <b>
                        <Check size={16} /> Presença registrada
                      </b>
                    ) : minutes >= -30 && minutes <= 180 ? (
                      <button
                        className="teamAdd"
                        onClick={() => act("Check", { run: r.id })}
                      >
                        Fazer check-in
                      </button>
                    ) : (
                      <p>
                        {minutes > 180
                          ? "Check-in encerrado"
                          : "Check-in abre 30 min antes e fecha 3 h depois."}
                      </p>
                    ))}
                  {team.mine && (
                    <>
                      <button
                        onClick={() =>
                          show({ kind: "attendance", run: r.id, page: 0 })
                        }
                      >
                        Presenças · {r.total}
                      </button>
                      {roster("attendance", r.id)}
                      {r.campaign && !r.cancelled && minutes >= 0 && (
                        <details key={r.outcome || "initial"}>
                          <summary>
                            {r.outcome
                              ? "Editar resultado"
                              : "Registrar resultado"}
                          </summary>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              act(
                                "Outcome",
                                {
                                  run: r.id,
                                  outcome: new FormData(e.currentTarget).get(
                                    "outcome",
                                  ),
                                },
                                e.currentTarget,
                              );
                            }}
                          >
                            <label>
                              Resultado para o relatório
                              <textarea
                                name="outcome"
                                defaultValue={r.outcome}
                                required
                                minLength={3}
                                maxLength={500}
                                placeholder="Ex. 30 itens arrecadados e entregues à associação local"
                              />
                            </label>
                            <small>
                              Não inclua dados pessoais. Visível à gestão e em
                              relatórios compartilhados.
                            </small>
                            <button className="teamAdd">
                              Salvar resultado
                            </button>
                          </form>
                        </details>
                      )}
                      {minutes <= 0 && !r.total && !r.outcome && (
                        <details>
                          <summary>
                            {r.cancelled
                              ? "Reativar encontro"
                              : "Alterar só esta semana"}
                          </summary>
                          <form onSubmit={(e) => schedule(e, r)}>
                            <DateField
                              label="Data e horário"
                              name="starts"
                              required
                              time
                              defaultValue={r.starts}
                              min={team.week}
                              max={dateAdd(team.week, 6)}
                            />
                            <label>
                              Local
                              <input
                                required
                                name="place"
                                minLength={2}
                                maxLength={120}
                                defaultValue={r.place}
                              />
                            </label>
                            <button className="teamAdd">
                              Salvar só este encontro
                            </button>
                          </form>
                          {!r.cancelled && (
                            <button
                              onClick={() => {
                                if (confirm("Cancelar somente este encontro?"))
                                  act("Change", {
                                    run: r.id,
                                    day,
                                    time,
                                    place: r.place,
                                    cancelled: true,
                                  });
                              }}
                            >
                              Cancelar este encontro
                            </button>
                          )}
                        </details>
                      )}
                      {!r.ending && offset >= 0 && (
                        <details>
                          <summary>Rotina semanal</summary>
                          <p>
                            {days[r.weekday]} · {r.time} · {r.usual}
                          </p>
                          <button
                            onClick={() => {
                              if (
                                confirm(
                                  "Encerrar a partir da próxima segunda-feira? Os encontros futuros desta rotina serão removidos.",
                                )
                              )
                                act("End", { run: r.id });
                            }}
                          >
                            Encerrar a partir da próxima semana
                          </button>
                        </details>
                      )}
                    </>
                  )}
                </div>
              );
            })}
            {team.mine && (
              <details className="teamRun">
                <summary>+ Novo corre semanal</summary>
                <form onSubmit={(e) => schedule(e)}>
                  <p>
                    Começa na próxima ocorrência do dia escolhido. Horário de
                    Brasília.
                  </p>
                  <label>
                    Dia
                    <select name="weekday">
                      {days.map((d, i) => (
                        <option key={d} value={i}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Horário
                    <input type="time" name="time" required />
                  </label>
                  <label>
                    Ponto de encontro
                    <input
                      name="place"
                      required
                      minLength={2}
                      maxLength={120}
                      placeholder="Ex. Praça da orla, junto ao quiosque"
                    />
                  </label>
                  <button className="teamAdd">Criar corre semanal</button>
                </form>
              </details>
            )}
          </>
        )}
      </fieldset>
      {busy && <Loader size="section" />}
    </main>
  );
}
