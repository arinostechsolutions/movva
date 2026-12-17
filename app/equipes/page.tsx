"use client";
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
import Loader from "../Loader";
import { DateField } from "../Calendar";

type Run = {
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
  tag: string;
  story: string;
  gallery: string[];
  logged: boolean;
  stats?: { members: number; pending: number };
  runs: Run[];
  week: string;
};
type Kind = "attendance" | "members" | "pending";
type Person = { tag: string; name: string; athlete?: string; arrival?: string };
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
      <h2>{team ? "Editar perfil" : "Criar equipe"}</h2>
      <p>
        Perfil público na MOVVA. Seu nome aparecerá como responsável. Use apenas
        fotos autorizadas.
      </p>
      <label>
        Nome da equipe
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
          placeholder="Como nasceu a equipe? Quem pode participar?"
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
        {team ? "Salvar perfil" : "Publicar equipe"}
      </button>
      <button type="button" onClick={close}>
        Cancelar
      </button>
    </form>
  );
}
export default function TeamsPage() {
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
    pick(params.get("id") || "");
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
      const media: Record<string, string | null> = {};
      for (const k of ["photo", "cover"]) {
        const file = f.get(k) as File;
        if (file.size) media[k] = await upload(file, true, "ambassador");
        else if (f.has("remove" + k)) media[k] = null;
      }
      const gallery = [];
      for (const file of files)
        gallery.push(await upload(file, true, "ambassador"));
      const result = await api("teamSave", {
        id,
        ...media,
        removed,
        gallery,
        name: f.get("name"),
        city: f.get("city"),
        story: f.get("story"),
      });
      location.replace("/equipes?id=" + result.id);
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
      if (action === "Decide" && list) show({ ...list, page: 0 });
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
                  <b>{p.name}</b> <small>#{p.tag}</small>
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
          <ArrowLeft size={18} /> Equipes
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
                    aria-label="Compartilhar equipe"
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
                <h1>{team.name}</h1>
                <p>Por {team.leader} · Embaixador MOVVA</p>
                <div className="teamStory">{team.story}</div>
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
                          alt={"Foto da equipe " + (i + 1)}
                          loading="lazy"
                          src={src}
                        />
                      </a>
                    ))}
                  </div>
                )}
                {team.mine ? (
                  <button onClick={() => editing(true)}>Editar perfil</button>
                ) : !team.logged ? (
                  <a className="teamAdd" href={"/?equipe=" + id}>
                    Entrar para pedir participação
                  </a>
                ) : team.approved === null ? (
                  <>
                    <p>
                      Seu nome e seus check-ins serão visíveis ao responsável.
                    </p>
                    <button className="teamAdd" onClick={() => act("Join")}>
                      Pedir para entrar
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
                              ? "Sair da equipe?"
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
                {roster("pending")}
                {roster("members")}
              </>
            )}
            <div className="teamRow">
              <h2>Corres da semana</h2>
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
            {!team.runs.length && <p>Sem corres nesta semana.</p>}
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
                        : days[r.weekday] + " • semanal"}
                  </div>
                  <h3>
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
                      {minutes <= 0 && !r.total && (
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
