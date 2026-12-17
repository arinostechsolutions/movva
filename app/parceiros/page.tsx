"use client";
import { MonthField } from "../Calendar";
import Loader from "../Loader";
import { DrawFields, DrawPanel } from "./DrawPanel";
import { LinkPanel } from "./LinkPanel";
import { useEffect, useState, FormEvent } from "react";
import { api, upload, Merchant, fmt } from "../../lib/shared";
import { LegalLinks } from "../LegalLinks";
import { Store, CalendarDays, ArrowUpRight } from "lucide-react";

export default function Portal() {
  const [data, set] = useState<Merchant>(),
    [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [month, pick] = useState("");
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
          ...(action === "merchantSlot"
            ? { couponEnabled: fields.has("couponEnabled") }
            : {}),
          image,
          ...extra,
        });
        if (file) form.reset();
        if (action === "merchantLogout") pick("");
        await load();
        say(
          action === "merchantSlot"
            ? "Pedido enviado para análise. A vaga depende da aprovação da MOVVA."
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
  const slot = data?.slots.find((s) => s.month.slice(0, 7) === selected);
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
            Ofereça cupom, sorteio ou os dois. A equipe MOVVA dá nome ao desafio
            e destaca sua marca como patrocinadora.
          </p>
          <a href="/contato" className="cta">
            Solicitar parceria <ArrowUpRight />
          </a>
          <p>
            Escolha “Quero patrocinar um desafio” e informe o estabelecimento, a
            cidade e a categoria. A equipe combina a cota e libera uma chave de
            acesso.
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
                Logo de perfil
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
              <CalendarDays /> Vaga de desafio
            </h2>
            <p>
              Uma campanha por mês para sua categoria. Solicitar a vaga não gera
              cobrança. A contratação é feita fora da plataforma.
            </p>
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
                pick(v);
              }}
            />
            {slot && (
              <>
                <h3>
                  {
                    {
                      pending: "Aguardando aprovação",
                      rejected: "Ajustes solicitados",
                      approved: "Vaga confirmada",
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
                <b>{slot.title || "Nome a definir pela MOVVA"}</b>
                <p>{slot.proposal}</p>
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
                {!allowed && <LinkPanel key={"link" + slot.id} slot={slot} />}
                {!allowed && <DrawPanel key={slot.id} slot={slot} />}
              </>
            )}
            {allowed && p.active && selected >= start && (
              <form
                key={selected + (slot?.id || "")}
                onSubmit={submit("merchantSlot", { month: selected })}
              >
                <p>
                  A MOVVA define o nome do desafio. Sua marca aparece como
                  “Patrocinado por {p.name}”.
                </p>
                <label>
                  Convite para participar
                  <textarea
                    name="proposal"
                    required
                    minLength={8}
                    maxLength={300}
                    rows={3}
                    defaultValue={slot?.proposal}
                    placeholder="Convide um amigo para caminhar na orla."
                  />
                </label>
                <DrawFields slot={slot} benefit={p.benefit} />
                <label>
                  Banner da campanha · imagem horizontal até 8 MB
                  <input
                    name="file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                  />
                </label>
                <p>
                  Quando oferecido, o cupom é liberado ao entrar no desafio e
                  vale até o fim do mês. Envie somente artes que você possa
                  publicar.
                </p>
                <button disabled={busy} className="cta">
                  {slot ? "Atualizar solicitação" : "Solicitar vaga"}
                </button>
              </form>
            )}
          </section>
          <h2>Minhas campanhas</h2>
          {data.slots.map((s) => (
            <button
              className="history"
              key={s.id}
              onClick={() => {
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
