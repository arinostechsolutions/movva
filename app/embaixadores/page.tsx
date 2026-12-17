"use client";
import { ambassadorUrl } from "../../lib/public-links";
import { useEffect, useRef, useState, FormEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowUpRight,
  Copy,
  MapPin,
  Users,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  CalendarDays,
} from "lucide-react";
import { api, upload } from "../../lib/shared";
import Loader from "../Loader";
import "./community.css";
type Person = {
  teams?: { id: string; name: string; city: string; nextRun: string | null }[];
  picks?: {
    id: string;
    title: string;
    city: string;
    day: string;
    sponsored: boolean;
  }[];
  name: string;
  badge: "founder" | "ambassador";
  code: string;
  city: string;
  sport: string;
  team: string;
  training: string;
  phone: string;
  bio: string;
  instagram: string;
  photo: string;
  cover: string;
};
type Mine = Person & {
  founder: boolean;
  published: boolean;
  visits: number;
  registrations: number;
  entries: number;
  redemptions: number;
  offers?: { id: string; title: string; brand: string; extra: string }[];
};
const badges = {
  ambassador: "/embaixador.svg",
  founder: "/membro-fundador.svg",
};
function Profile({ p, preview = false }: { p: Person; preview?: boolean }) {
  const profile = "/embaixadores?perfil=" + p.code + "&origem=galeria";
  return (
    <article className="ambCard">
      {p.cover ? (
        <img loading="lazy" className="ambCover" src={p.cover} alt="" />
      ) : (
        <div className="ambCover ambPattern" />
      )}
      <div className="ambContent">
        <div className="ambPair">
          {p.photo ? (
            <img loading="lazy" className="ambFace" src={p.photo} alt="" />
          ) : (
            <span className="ambFace">{p.name[0]}</span>
          )}
          <img
            width="150"
            src={badges[p.badge]}
            alt={p.badge === "founder" ? "Membro fundador" : "Embaixador MOVVA"}
          />
        </div>
        <h2>{p.name}</h2>
        <strong>
          <MapPin size={16} />
          {[p.city, p.sport].filter(Boolean).join(" · ")}
        </strong>
        {preview ? (
          <div className="ambLinks galleryActions">
            <a href={profile}>Abrir perfil <ArrowUpRight size={17} /></a>
            {p.instagram && <a href={"https://instagram.com/" + p.instagram} target="_blank" rel="noreferrer">Instagram <ArrowUpRight size={17} /></a>}
          </div>
        ) : <>
        {p.team && (
          <p>
            <Users size={17} /> {p.team}
          </p>
        )}
        {p.bio && <p>{p.bio}</p>}
        {p.training && (
          <p>
            <CalendarDays size={17} /> {p.training}
          </p>
        )}
        {!!p.teams?.length && (
          <section className="ambPicks">
            <h3>Equipes e treinos</h3>
            {p.teams.map(team => (
              <a key={team.id} href={"/equipes?id=" + team.id}>
                <span>{team.name}<small>{team.city} · {team.nextRun ? "Próximo corre " + team.nextRun : "Ver agenda"}</small></span>
                <ArrowUpRight size={18} />
              </a>
            ))}
          </section>
        )}
        {!!p.picks?.length && (
          <details className="ambPicks">
            <summary>Eventos recomendados ({p.picks.length})</summary>
            {p.picks.map((e) => (
              <a key={e.id} href={"/?prova=" + e.id + "&origem=embaixador"}>
                <span>
                  {e.title}
                  <small>
                    {e.day.split("-").reverse().join("/")} · {e.city}
                    {e.sponsored ? " · Parceria comercial" : ""}
                  </small>
                </span>
                <ArrowUpRight size={18} />
              </a>
            ))}
          </details>
        )}
        <div className="ambLinks">
          {p.instagram && (
            <a
              href={"https://instagram.com/" + p.instagram}
              target="_blank"
              rel="noreferrer"
            >
              Instagram <ArrowUpRight size={18} />
            </a>
          )}
          {p.phone && (
            <a
              href={"https://wa.me/55" + p.phone}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp profissional <ArrowUpRight size={18} />
            </a>
          )}
        </div>
        </>}
      </div>
    </article>
  );
}
function Picture({
  name,
  label,
  src,
}: {
  name: string;
  label: string;
  src: string;
}) {
  const [preview, set] = useState("");
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  return (
    <div>
      <label>
        {label}
        <input
          name={name}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            set(f ? URL.createObjectURL(f) : "");
          }}
        />
      </label>
      {preview && (
        <img
          className={name === "cover" ? "ambCover" : "ambFace"}
          src={preview}
          alt="Prévia"
        />
      )}
      {src && !preview && (
        <label>
          <input type="checkbox" name={"remove" + name} /> Remover imagem atual
        </label>
      )}
    </div>
  );
}
function Space({ m, reload }: { m: Mine; reload: () => Promise<void> }) {
  const url = ambassadorUrl(m.code);
  const [busy, wait] = useState(false),
    [message, say] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>, idea = false) {
    e.preventDefault();
    const form = e.currentTarget,
      d = new FormData(form);
    wait(true);
    say("");
    try {
      if (idea) {
        await api("ambIdea", { message: d.get("message") });
        form.reset();
        say("Ideia enviada à equipe MOVVA.");
      } else {
        for (const k of ["photo", "cover"]) {
          const f = d.get(k) as File;
          d.delete(k);
          if (f.size) d.set(k, await upload(f, true, "ambassador"));
        }
        await api("ambSave", {
          ...Object.fromEntries(d),
          published: d.has("published"),
        });
        await reload();
        say(d.has("published") ? "Perfil publicado." : "Perfil privado.");
      }
    } catch (err: any) {
      say(err.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section>
      <h2>Meu espaço</h2>
      <div className="ambLayout">
        <div>
          <Profile p={m} />
          {m.published && (
            <div className="ambBox">
              <h3>Indique um evento</h3>
              <p>
                Abra um evento e toque em “Recomendar evento”. Se houver uma
                parceria comercial, sinalize ao confirmar.
              </p>
              <a href="/?agenda=1">
                Explorar eventos <ArrowUpRight size={16} />
              </a>
            </div>
          )}
          <div className="ambBox">
            <h3>Benefícios de embaixador</h3>
            {m.offers?.length ? (
              m.offers.map((o) => (
                <div key={o.id}>
                  <p>
                    <b>{o.brand}</b> · {o.extra}
                  </p>
                  <a href={"/?desafio=" + o.id}>
                    {o.title} <ArrowUpRight size={16} />
                  </a>
                </div>
              ))
            ) : (
              <p>
                Estamos buscando novas parcerias na Região dos Lagos. Assim que
                um parceiro confirmar uma vantagem para embaixadores, ela
                aparecerá aqui.
              </p>
            )}
          </div>
          <div className="ambBox">
            <h3>{m.published ? "Seu convite" : "Perfil privado"}</h3>
            {m.published ? (
              <>
                <div className="ambQR">
                  <QRCodeSVG value={url} marginSize={4} size={174} />
                </div>
                <input
                  aria-label="Link de indicação"
                  readOnly
                  value={url}
                  onFocus={(e) => e.target.select()}
                />
                <button
                  className="cta"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(url);
                      say("Link copiado.");
                    } catch {
                      say("Selecione o link e copie.");
                    }
                  }}
                >
                  <Copy size={18} /> Copiar convite
                </button>
                <p>
                  O cadastro pelo último convite aberto em até sete dias conta
                  como indicação.
                </p>
              </>
            ) : (
              <p>Publique o perfil para ativar seu link e QR Code.</p>
            )}
            <div className="ambNumbers">
              {[
                ["Visitas", m.visits],
                ["Cadastros", m.registrations],
                ["Adesões", m.entries],
                ["Resgates", m.redemptions],
              ].map(([t, v]) => (
                <div key={t}>
                  <b>{v}</b>
                  {t}
                </div>
              ))}
            </div>
            <p>
              Adesões e resgates de quem você indicou em desafios com
              patrocinador. Visitas repetidas ao mesmo convite podem ser
              agrupadas.
            </p>
          </div>
        </div>
        <form
          className="ambBox"
          key={JSON.stringify(m)}
          onSubmit={(e) => submit(e)}
        >
          <h3>Personalize o perfil</h3>
          {m.founder ? (
            <>
              <label>
                Selo em destaque
                <select name="badge" defaultValue={m.badge}>
                  <option value="ambassador">Embaixador MOVVA</option>
                  <option value="founder">Membro Fundador</option>
                </select>
              </label>
              <small>
                A escolha muda só a exibição. Você mantém os benefícios dos dois
                grupos.
              </small>
            </>
          ) : (
            <input type="hidden" name="badge" value="ambassador" />
          )}
          <Picture
            name="photo"
            label="Foto opcional · 600 × 600 px"
            src={m.photo}
          />
          <Picture
            name="cover"
            label="Capa opcional · 1200 × 460 px"
            src={m.cover}
          />
          <small>
            Medidas recomendadas. JPG, PNG ou WebP até 8 MB. Centralize o
            assunto. As imagens ficam acessíveis pelo link do arquivo.
          </small>
          {(
            [
              ["city", "Cidade"],
              ["sport", "Modalidade"],
              ["team", "Equipe ou assessoria"],
              ["instagram", "Instagram profissional"],
              ["phone", "WhatsApp público com DDD (só números)"],
              ["training", "Próximo treino aberto · data, hora e local"],
            ] as const
          ).map(([key, title]) => (
            <label key={key}>
              {title}
              <input
                name={key}
                maxLength={key === "training" ? 160 : key === "phone" ? 11 : 70}
                defaultValue={m[key]}
              />
            </label>
          ))}
          <label>
            Minha história
            <textarea name="bio" maxLength={360} defaultValue={m.bio} />
          </label>
          <label>
            <input
              type="checkbox"
              name="published"
              defaultChecked={m.published}
            />{" "}
            Publicar meu apelido, selo, imagens e campos acima para qualquer
            visitante.
          </label>
          <button className="cta" disabled={busy}>
            Salvar perfil
          </button>
        </form>
      </div>
      <div className="ambLayout">
        <div className="ambBox">
          <h3>Materiais de divulgação</h3>
          <div className="ambLinks">
            <a href="/embaixador.svg" download>
              <Download size={18} /> Selo
            </a>
            <a href="/movva.svg" download>
              <Download size={18} /> Logo MOVVA
            </a>
          </div>
          <p>Use o seu convite nos Stories para apresentar a comunidade.</p>
          <a href="/?clube=1">Ver meus benefícios no Perfil →</a>
        </div>
        <form className="ambBox" onSubmit={(e) => submit(e, true)}>
          <label>
            Proponha um desafio ou encontro
            <textarea name="message" minLength={8} maxLength={600} required />
          </label>
          <button disabled={busy} className="cta">
            Enviar sugestão
          </button>
        </form>
      </div>
      {message && (
        <aside role="status" onClick={() => say("")}>
          {message} ×
        </aside>
      )}
    </section>
  );
}
function Gallery({ people }: { people: Person[] }) {
  const rail = useRef<HTMLDivElement>(null);
  const [back, setBack] = useState(false);
  const [next, setNext] = useState(false);
  useEffect(() => {
    const row = rail.current!;
    function measure() {
      setBack(row.scrollLeft > 1);
      setNext(row.scrollLeft + row.clientWidth < row.scrollWidth - 1);
    }
    const resize = new ResizeObserver(measure);
    resize.observe(row);
    row.addEventListener("scroll", measure);
    return () => {
      resize.disconnect();
      row.removeEventListener("scroll", measure);
    };
  }, [people]);

  function move(direction: number) {
    const row = rail.current!;
    const [first, second] = row.children;
    if (!second) return;
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    row.scrollBy({ left: direction * step });
  }

  return (
    <section aria-labelledby="galleryTitle">
      <div className="ambGalleryHeading">
        <h2 id="galleryTitle">Conheça os embaixadores</h2>
        {(back || next) && (
          <div>
            <button aria-label="Embaixador anterior" disabled={!back} onClick={() => move(-1)}><ChevronLeft /></button>
            <button aria-label="Próximo embaixador" disabled={!next} onClick={() => move(1)}><ChevronRight /></button>
          </div>
        )}
      </div>
      <div className="ambGallery" ref={rail}>
        {people.map(p => <Profile key={p.code} p={p} preview />)}
      </div>
    </section>
  );
}

export default function Ambassadors() {
  const [state, set] = useState<{ mine: Mine | null; people: Person[] }>(),
    [error, say] = useState(""),
    [ready, enable] = useState(false);
  const reload = async () => {
    const code = new URLSearchParams(location.search).get("perfil");
    set(await api("ambDirectory", code ? { code } : {}));
  };
  useEffect(() => {
    const code = new URLSearchParams(location.search).get("perfil");
    const visit =
      code && !new URLSearchParams(location.search).has("origem")
        ? api("ambVisit", { code }).catch(() => null)
        : Promise.resolve();
    visit.finally(() => enable(true));
    reload().catch((e) => say(e.message));
  }, []);
  if (error)
    return (
      <main className="wrap">
        <p>{error}</p>
        <a href="/">Voltar</a>
      </main>
    );
  if (!state) return <Loader />;
  const code = new URLSearchParams(location.search).get("perfil");
  const internal = new URLSearchParams(location.search).has("origem");
  const person = state.people.find((p) => p.code === code);
  return (
    <main className="amb wrap">
      <div className="ambNav">
        <a href="/">
          <img width="132" src="/movva.svg" alt="MOVVA" />
        </a>
        <a href={code ? "/embaixadores" : "/?clube=1"}>
          <ArrowLeft size={16} />
          {code ? "Embaixadores" : "Perfil"}
        </a>
      </div>
      {code ? (
        <div className="ambSingle">
          {person ? (
            <>
              <div className="over">Embaixadores · Região dos Lagos</div>
              <Profile p={person} />
              {internal ? <a className="cta" href="/embaixadores">Conheça outros embaixadores <ArrowUpRight /></a> : <>
              <p>
                Seu convite para a MOVVA. Descubra corridas, desafios e
                benefícios perto de você.
              </p>
              {ready && (
                <a className="cta" href="/?convite=1">
                  Entrar na MOVVA <ArrowUpRight />
                </a>
              )}
              <p>
                Ao usar um link de convite, seu cadastro em até sete dias pode
                contar como indicação. Compartilhamos apenas totais.{" "}
                <a href="/privacidade">Privacidade</a>
              </p>
              </>}
            </>
          ) : (
            <p>
              Este perfil não está disponível.{" "}
              <a href="/embaixadores">Conheça a comunidade</a>
            </p>
          )}
        </div>
      ) : (
        <>
          <header className="ambHero">
            <img src="/embaixador.svg" width="170" alt="Embaixador MOVVA" />
            <h1>
              Quem movimenta
              <br />a <em>nossa região.</em>
            </h1>
            <p>Gente da Região dos Lagos que aproxima pessoas pelo esporte.</p>
          </header>
          {state.mine && <><a className="cta" href="/equipes">Minhas equipes e corres →</a><Space m={state.mine} reload={reload} /></>}
          {state.people.length > 0 && <Gallery people={state.people} />}
          <section className="ambBox">
            <div className="over">Programa de embaixadores</div>
            <h2>Quer representar a MOVVA?</h2>
            <p>
              Um perfil para divulgar seu trabalho e seus treinos, um selo
              exclusivo e um convite com QR Code para acompanhar o crescimento
              da sua comunidade. Você também pode propor desafios à equipe
              MOVVA.
            </p>
            <p>
              <b>Recompensas locais</b> · Procure os extras para embaixadores
              nos cupons dos desafios. Estamos no começo e trabalhando com
              comércios de toda a região para conquistar descontos especiais,
              experiências e convites para eventos. Cada vantagem depende da
              confirmação do parceiro.
            </p>
            <p>
              Participação voluntária, sem remuneração e sujeita à seleção. Quando uma
              divulgação envolver benefícios, identifique a parceria.
            </p>
            <a href="/embaixadores/candidatura">
              Quero me candidatar <ArrowUpRight size={17} />
            </a>
          </section>
        </>
      )}
      <footer>MOVVA · Um passo puxa o outro.</footer>
    </main>
  );
}
