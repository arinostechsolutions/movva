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
function Setup({m}: {m: Mine}) {
  const [step, move] = useState(1);
  const [preview, setPreview] = useState<Person>(m);
  const [busy, wait] = useState(false);
  const [error, say] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const url = ambassadorUrl(m.code);
  useEffect(() => {
    window.scrollTo(0,0);
    title.current?.focus({preventScroll:true});
  },[step]);
  useEffect(() => () => {
    for (const src of [preview.photo,preview.cover]) if(src?.startsWith("blob:")) URL.revokeObjectURL(src);
  },[preview]);
  function next() {
    if (!form.current || busy || step>2) return;
    const f = new FormData(form.current);
    if (!String(f.get("city")).trim() || !String(f.get("sport")).trim()) {
      say("Preencha a cidade e a modalidade."); move(1); return;
    }
    if(!/^@?[a-zA-Z0-9._]{0,30}$/.test(String(f.get("instagram")).trim())){
      say("Informe apenas o @ do Instagram, sem o link.");move(1);return;
    }
    if(!/^(?:[1-9]\d{9,10})?$/.test(String(f.get("phone")).trim())){
      say("Use DDD e número, só dígitos.");move(2);return;
    }
    say("");
    if(step===2){
      const image = (key:"photo"|"cover")=>{
        const file=f.get(key) as File;
        return file.size ? URL.createObjectURL(file) : f.has("remove"+key) ? "" : m[key];
      };
      const values = Object.fromEntries(Array.from(f.entries()).filter(([,v]) => typeof v==="string").map(([k,v])=>[k,String(v).trim()]));
      setPreview({...m,...values,instagram:values.instagram.replace(/^@/,""),photo:image("photo"),cover:image("cover")});
    }
    move(step+1);
  }
  async function save(publish: boolean) {
    if (!form.current || busy || (publish && step!==3)) return;
    wait(true);say("");
    try {
      await saveProfile(new FormData(form.current),publish,true);
      if (!publish) { location.assign("/embaixadores?rascunho=1"); return; }
      move(4);
    } catch (e) { say((e as Error).message); }
    finally { wait(false); }
  }
  if (step===4) return <section className="ambSingle ambBox ambDone">
    <img width="195" src="/embaixador.svg" alt="Embaixador MOVVA"/>
    <h1 ref={title} tabIndex={-1}>Você está no ar!</h1>
    <p>Seu perfil já aparece na comunidade. Convide alguém para dar o próximo passo.</p>
    <input readOnly aria-label="Link de convite" value={url} onFocus={e=>e.target.select()}/>
    <button className="cta" onClick={async()=>{try{await navigator.clipboard.writeText(url);say("Link copiado.")}catch{say("Selecione o link acima e copie.")}}}>Copiar meu convite <Copy size={18}/></button>
    <p role="status">{error}</p>
    <a href={"https://wa.me/?text="+encodeURIComponent("Vem para a MOVVA comigo! "+url)}>Compartilhar no WhatsApp ↗</a>
    <a href={"/embaixadores?perfil="+m.code+"&origem=perfil"}>Ver meu perfil público →</a>
    <a href="/equipes?nova">Criar minha comunidade →</a>
    <a href="/embaixadores">Meu espaço e QR Code →</a>
  </section>;
  return <section className="ambSingle ambBox ambSetup">
    <div className="ambSteps">EMBAIXADORES · {step} DE 3 <progress value={step} max={3}/></div>
    <h1 ref={title} tabIndex={-1}>{["Sua identidade","Sua história","Veja como ficou"][step-1]}</h1>
    <form ref={form} noValidate onSubmit={e=>{e.preventDefault();next()}}>
      <div hidden={step!==1}>
        <p>Olá, {m.name}! Só cidade e modalidade são obrigatórias para publicar.</p>
        <label>Cidade<input name="city" maxLength={70} defaultValue={m.city} required placeholder="Ex. Araruama"/></label>
        <label>Modalidade<input name="sport" maxLength={70} defaultValue={m.sport} required placeholder="Ex. Corrida"/></label>
        <label>Instagram público (opcional)<input name="instagram" defaultValue={m.instagram} maxLength={31} placeholder="@seuperfil"/></label>
        <Picture name="photo" label="Foto opcional · 600 × 600 px" src={m.photo}/>
        {m.founder ? <label>Selo em destaque<select name="badge" defaultValue={m.badge}>
          <option value="ambassador">Embaixador MOVVA</option><option value="founder">Membro Fundador</option>
        </select></label> : <input type="hidden" name="badge" value="ambassador"/>}
      </div>
      <div hidden={step!==2}>
        <p>Tudo aqui é opcional. Você pode completar depois.</p>
        <Picture name="cover" label="Capa · 1200 × 460 px" src={m.cover}/>
        <label>Minha história<textarea name="bio" maxLength={360} defaultValue={m.bio} placeholder="Como o esporte entrou na sua vida?"/></label>
        <label>Equipe ou assessoria<input name="team" maxLength={70} defaultValue={m.team}/></label>
        <label>WhatsApp público com DDD (só números)<input name="phone" inputMode="numeric" maxLength={11} defaultValue={m.phone}/></label>
        <label>Próximo treino aberto<input name="training" maxLength={160} defaultValue={m.training}/></label>
      </div>
      {step<3 ? <small>Imagens em JPG, PNG ou WebP até 8 MB. Mesmo em rascunho, ficam acessíveis pelo link do arquivo.</small> :
        <><Profile p={preview}/><p>Ao publicar, qualquer visitante poderá ver seu apelido, selo, imagens e os dados acima, inclusive os contatos que você incluiu.</p></>}
      {error && <p role="alert">{error}</p>}
      {step<3 ? <button key="advance" type="submit" disabled={busy} className="cta">{step===1?"Continuar":"Ver prévia"} →</button> :
        <button key="publish" type="button" disabled={busy} className="cta" onClick={()=>save(true)}>Publicar meu perfil</button>}
      <div className="ambLinks">
        {step>1 && <button type="button" disabled={busy} onClick={()=>{say("");move(step-1)}}>Voltar</button>}
        <button type="button" disabled={busy} onClick={()=>save(false)}>Salvar e finalizar depois</button>
      </div>
    </form>
  </section>;
}
async function saveProfile(d: FormData,published:boolean,setup=false) {
  for (const k of ["photo","cover"]) {
    const file=d.get(k) as File;
    d.delete(k);
    if(file.size) d.set(k,await upload(file,true,"ambassador"));
  }
  await api("ambSave",{...Object.fromEntries(d),published,setup});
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
        await saveProfile(d,d.has("published"));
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
                  <QRCodeSVG value={url} marginSize={4} size={200} />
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
                O link e o QR Code abrem o cadastro com seu nome. A indicação vale por até sete dias.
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
        {m.published ? <form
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
        </form> : <div><a className="cta" href="/embaixadores?configurar=1">Revisar e publicar perfil →</a></div>}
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
    [error, say] = useState("");
  const reload = async () => {
    const code = new URLSearchParams(location.search).get("perfil");
    set(await api("ambDirectory", code ? { code } : {}));
  };
  useEffect(() => {
    const code = new URLSearchParams(location.search).get("perfil");
    // Links e QR Codes distribuídos antes do cadastro direto.
    if (code && !new URLSearchParams(location.search).has("origem")) {
      location.replace("/?convite=" + encodeURIComponent(code));
      return;
    }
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
      {!code && new URLSearchParams(location.search).has("configurar") && !state.mine?.published ? (
        state.mine ? <Setup m={state.mine}/> : <section className="ambSingle ambBox">
          <h2>Entre com a conta do convite</h2>
          <p>Use o mesmo e-mail da ativação. Se ainda não aceitou o convite, abra o link recebido por e-mail.</p>
          <a className="cta" href="/?ativarPerfil=1">Entrar na MOVVA</a>
        </section>
      ) : code ? (
        <div className="ambSingle">
          {person ? (
            <>
              <div className="over">Embaixadores · Região dos Lagos</div>
              <Profile p={person} />
              <a className="cta" href="/embaixadores">Conheça outros embaixadores <ArrowUpRight /></a>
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
          {state.mine && !state.mine.published && <section className="ambBox">
            <h2>Seu perfil está privado</h2>
            {new URLSearchParams(location.search).has("rascunho") && <p role="status">Rascunho salvo. Só você vê esta prévia.</p>}
            <p>Revise seus dados e publique para liberar seu link e QR Code.</p>
            <a className="cta" href="/embaixadores?configurar=1">Finalizar meu perfil →</a>
          </section>}
          <header className="ambHero">
            <img src="/embaixador.svg" width="170" alt="Embaixador MOVVA" />
            <h1>
              Quem movimenta
              <br />a <em>nossa região.</em>
            </h1>
            <p>Gente da Região dos Lagos que aproxima pessoas pelo esporte.</p>
          </header>
          {state.mine && <><a className="cta" href="/equipes">Minhas comunidades e corres →</a><Space m={state.mine} reload={reload} /></>}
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
