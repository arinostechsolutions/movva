"use client";
import FounderBadge from "../FounderBadge";
import { MonthField } from "../Calendar";
import Loader from "../Loader";
import Composer from "./Composer";
import { DrawPanel } from "./DrawPanel";
import { useEffect, useState, FormEvent } from "react";
import { api, upload, Merchant, fmt } from "../../lib/shared";
import { LegalLinks } from "../LegalLinks";
import { Store, CalendarDays, ArrowUpRight } from "lucide-react";

export default function Portal() {
  const [data, set] = useState<Merchant>(),
    [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [month, pick] = useState("");
  const [editing, edit] = useState("");
  const load = async () => set(await api("merchant"));
  const [starting, setStarting] = useState(true);
  useEffect(() => {
    load()
      .catch((e) => say(e.message))
      .finally(() => setStarting(false));
  }, []);
  function submit(action: string, extra = {}) {
    return async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      const fields = new FormData(form);
      const file = fields.get("file") as File;
      fields.delete("file");
      wait(true);
      say("");
      try {
        const image = file?.size ? await upload(file, true, true) : undefined;
        await api(action, {
          ...Object.fromEntries(fields),
          ...(action === "merchantSlot" || action === "merchantEdit"
            ? {
                walkGoal: fields.has("walkGoal"),
                couponEnabled: fields.has("couponEnabled"),
                prizes: fields.getAll("prize"),
                prize: fields.get("prize"),
                repeatPrize: fields.has("repeatPrize"),
              }
            : {}),
          image,
          ...extra,
        });
        if (action === "merchantEdit" || action === "merchantLogout") edit("");
        if (file && action === "merchantProfile") form.reset();
        if (action === "merchantLogout") pick("");
        await load();
        say(
          action === "merchantEdit"
            ? "Desafio atualizado. As participações foram mantidas."
            : action === "merchantSlot"
              ? "Desafio enviado para análise da MOVVA."
              : action === "merchantProfile"
                ? "Perfil atualizado."
                : "",
        );
      } catch (err: any) {
        say(err.message);
      } finally {
        wait(false);
      }
    };
  }
  if (starting) return <Loader />;
  const p = data?.partner;
  const start = data?.day.slice(0, 7) || "";
  const selected = month || start;
  const free = !!p?.founder && !p.paidFrom;
  const slot = free
    ? data?.slots.find((s) => s.trial)
    : (data?.slots.find((s) => s.month.slice(0, 7) === selected) ??
      data?.slots.find(
        (s) =>
          s.begin &&
          s.finish &&
          s.begin.slice(0, 7) <= selected &&
          s.finish.slice(0, 7) >= selected,
      ));
  const fee =
    slot && ["approved", "paused"].includes(slot.status) ? slot.fee : p?.fee;
  const allowed =
    !slot || slot.status === "rejected" || slot.status === "pending";
  return (
    <main className="wrap merchant">
      <div className="spread">
        <a href="/">
          <img src="/movva.svg?v=5" className="brand" alt="MOVVA" />
        </a>
        {p ? (
          <form onSubmit={submit("merchantLogout")}>
            <button>Sair da área</button>
          </form>
        ) : (
          <a href="/">Voltar ao Radar</a>
        )}
      </div>
      <div className="over">
        <Store /> Área do parceiro
      </div>
      {!p ? (
        <div className="portalIntro">
          <h1>Leve sua marca para a orla</h1>
          <p>
            Crie um desafio com a sua marca, escolha o nome e ofereça cupons ou
            sorteios. A MOVVA revisa antes de publicar.
          </p>
          <a href="/patrocinar" data-metric="sponsor" className="cta">
            Solicitar parceria <ArrowUpRight />
          </a>
          <p>
            Informe o estabelecimento, a cidade e a categoria. A equipe combina
            a cota e libera uma chave de acesso.
          </p>
          <form className="panel" onSubmit={submit("merchantLogin")}>
            <h2>Já sou parceiro</h2>
            <label>
              Chave de acesso
              <input
                name="key"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            <button className="cta" disabled={busy}>
              Entrar
            </button>
          </form>
        </div>
      ) : (
        <>
          <h1>{p.name}</h1>
          {p.founder && <FounderBadge />}
          <p>
            {p.category} · {p.active ? "Parceiro ativo" : "Parceria inativa"}
          </p>
          <details className="panel">
            <summary>Logo e perfil do estabelecimento</summary>
            <form
              key={p.logo + p.bio + p.address}
              onSubmit={submit("merchantProfile")}
            >
              {p.logo && (
                <img className="merchantLogo" src={p.logo} alt="Logo atual" />
              )}
              <label>
                Logo de perfil · 600 × 600 px · até 8 MB
                <input
                  type="file"
                  name="file"
                  accept="image/jpeg,image/png,image/webp"
                />
              </label>
              <label>
                Sobre o estabelecimento
                <textarea name="bio" maxLength={280} defaultValue={p.bio} />
              </label>
              <label>
                Endereço para resgate
                <input
                  name="address"
                  maxLength={160}
                  defaultValue={p.address}
                />
              </label>
              <button className="cta" disabled={busy}>
                Salvar perfil
              </button>
            </form>
          </details>
          <section className="panel">
            <h2 className="row">
              <CalendarDays /> {!slot ? "Crie seu desafio" : "Seu desafio"}
            </h2>
            <p>
              {free
                ? slot?.finish
                  ? "Parceiros Fundadores · piloto gratuito, sem renovação automática. Extensões por acordo até 90 dias no total."
                  : "Parceiros Fundadores · Você cria o desafio e a MOVVA revisa. Seus 30 dias grátis começam na aprovação."
                : "Uma campanha por mês para sua categoria. A MOVVA revisa antes da publicação."}
            </p>
            {!free && (
              <>
                <b>
                  {fee == null
                    ? "Valor a combinar"
                    : "Cota mensal · " +
                      (fee / 100).toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                </b>
                <MonthField
                  label="Mês da campanha"
                  value={selected}
                  min={start}
                  marked={data.slots.map((s) => s.month.slice(0, 7))}
                  onChange={(v) => {
                    say("");
                    edit("");
                    pick(v);
                  }}
                />
              </>
            )}
            {slot && (
              <>
                <h3>
                  {
                    {
                      pending: "Aguardando aprovação",
                      rejected: "Ajustes solicitados",
                      approved: "Desafio aprovado",
                      paused: "Adesões pausadas",
                    }[slot.status]
                  }
                </h3>
                {slot.banner && (
                  <img
                    className="merchantBanner"
                    src={slot.banner}
                    alt="Banner da campanha"
                  />
                )}
                {slot.begin && slot.finish && (
                  <p>
                    {slot.trial ? "Período gratuito" : "Campanha"} ·{" "}
                    {slot.begin.split("-").reverse().join("/")} a{" "}
                    {slot.finish.split("-").reverse().join("/")}
                  </p>
                )}
                <b>{slot.title || "Nome a definir"}</b>
                <p>{slot.proposal}</p>
                {slot.banner && slot.status==="approved" && <details>
                  <summary>Patrocinar batalha com este banner</summary>
                  <form onSubmit={async e=>{
                    e.preventDefault()
                    const code=new FormData(e.currentTarget).get("code")
                    wait(true)
                    try{await api("merchantBattle",{id:slot.id,code});say("Banner vinculado à batalha.")}
                    catch(err){say(err instanceof Error?err.message:"Confira o código.")}
                    finally{wait(false)}
                  }}>
                    <p>O banner fica visível durante a campanha. Nenhum prêmio é criado automaticamente.</p>
                    <input name="code" required placeholder="Código de patrocínio" aria-label="Código de patrocínio"/>
                    <button disabled={busy}>Vincular banner</button>
                  </form>
                </details>}
                {slot.benefit && <p>Cupom · {slot.benefit}</p>}
                <div className="metrics">
                  {[
                    [slot.clicks, "Cliques"],
                    [slot.issued, "Participações"],
                    [slot.redeemed, "Resgates"],
                  ].map(([v, t]) => (
                    <div key={t}>
                      <strong>{v}</strong>
                      {t}
                    </div>
                  ))}
                </div>
                {p.active &&
                  slot.status === "approved" &&
                  (slot.begin && slot.finish
                    ? slot.begin <= data.day && slot.finish >= data.day
                    : slot.month.slice(0, 7) === start) &&
                  (editing === slot.id ? (
                    <form
                      key={slot.id + slot.revision}
                      onSubmit={submit("merchantEdit", {
                        id: slot.id,
                        revision: slot.revision,
                      })}
                    >
                      <h3>Editar desafio</h3>
                      <Composer partner={p} slot={slot} />
                      <p>
                        As alterações entram no ar imediatamente. O desafio
                        continua ativo.
                      </p>
                      <button disabled={busy} className="cta">
                        Salvar alterações
                      </button>
                      <button
                        disabled={busy}
                        type="button"
                        onClick={() => edit("")}
                      >
                        Cancelar
                      </button>
                    </form>
                  ) : (
                    <button
                      className="cta"
                      onClick={() => {
                        say("");
                        edit(slot.id);
                      }}
                    >
                      Editar desafio
                    </button>
                  ))}
                {!allowed && editing !== slot.id && (
                  <DrawPanel key={slot.id + slot.revision} slot={slot} />
                )}
              </>
            )}
            {allowed &&
              p.active &&
              (free ||
                !p.founder ||
                (p.paidFrom && selected + "-01" >= p.paidFrom)) &&
              selected >= start && (
                <form
                  key={selected + (slot?.id || "") + (slot?.revision || "")}
                  onSubmit={submit("merchantSlot", { month: selected })}
                >
                  <Composer partner={p} slot={slot} />
                  <p>
                    O cupom é liberado na adesão e vale até o último dia da
                    campanha. Envie apenas imagens que você possa publicar.
                  </p>
                  <button disabled={busy} className="cta">
                    {slot ? "Atualizar desafio" : "Enviar para aprovação"}
                  </button>
                </form>
              )}
          </section>
          {data.slots.length > 0 && <h2>Minhas campanhas</h2>}
          {data.slots.map((s) => (
            <button
              className="history"
              key={s.id}
              onClick={() => {
                edit("");
                pick(s.month.slice(0, 7));
                say("");
                window.scrollTo(0, 0);
              }}
            >
              {fmt(s.month, { month: "short", year: "numeric" })} ·{" "}
              {s.title || "Nome a definir"} →
            </button>
          ))}
        </>
      )}
      {msg && (
        <aside onClick={() => say("")} role="status">
          {msg} ×
        </aside>
      )}
      <LegalLinks />
    </main>
  );
}
