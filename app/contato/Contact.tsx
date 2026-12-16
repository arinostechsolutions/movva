"use client";
import { useEffect, useState } from "react";
import { subjects, promoteSubject } from "../../lib/legal";
import { sponsorSubject, ages, units } from "../../lib/pricing";
import { cities } from "../../lib/shared";
import { api } from "../../lib/shared";
export default function Contact() {
  const [busy, wait] = useState(false),
    [error, say] = useState(""),
    [ticket, set] = useState(""),
    [subject, choose] = useState(""),
    [draft, write] = useState("");
  // /contato?assunto=destaque&prova=Nome comes from the event page.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.get("assunto") === "destaque") {
      choose(promoteSubject);
      const race = q.get("prova")?.slice(0, 200);
      write(
        (race
          ? "Quero destacar a prova " + race
          : "Quero destacar minha prova") +
          " no topo da agenda da MOVVA. Período desejado: ",
      );
    }
  }, []);
  const promote = subject === promoteSubject,
    sponsor = subject === sponsorSubject;
  return (
    <>
      {ticket ? (
        <div className="lead" role="status">
          <b>Pedido registrado</b>
          <p>Guarde o protocolo {ticket}.</p>

          <p>
            A equipe analisa o pedido no painel e usa o e-mail informado para
            responder. Não há envio automático de confirmação.
          </p>
        </div>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            wait(true);
            say("");
            try {
              const result = await api(
                "contact",
                Object.fromEntries(new FormData(e.currentTarget)),
              );
              set(result.id);
            } catch (err: any) {
              say(err.message);
            } finally {
              wait(false);
            }
          }}
        >
          <label>
            Assunto
            <select
              name="subject"
              required
              value={subject}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="" disabled>
                Selecione
              </option>
              {subjects.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            E-mail para resposta
            <input
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              required
            />
          </label>
          <label>
            {promote || sponsor
              ? "WhatsApp com DDD"
              : "WhatsApp com DDD (opcional)"}
            <input
              type="tel"
              name="whatsapp"
              autoComplete="tel"
              maxLength={22}
              required={promote || sponsor}
              placeholder="(22) 99999-9999"
            />
          </label>
          {sponsor && (
            <>
              <label>
                Nome do negócio
                <input name="store" required minLength={2} maxLength={100} />
              </label>
              <label>
                Cidade
                <select name="city" required defaultValue="">
                  <option value="" disabled>
                    Selecione
                  </option>
                  {[...cities, "Outra"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Ramo
                <input
                  name="category"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="Ex.: academia, loja de suplementos, açaí"
                />
              </label>
              <label>
                Instagram ou site (opcional)
                <input name="link" maxLength={200} placeholder="@seunegocio" />
              </label>
              <label>
                Há quanto tempo existe
                <select name="age" required defaultValue="">
                  <option value="" disabled>
                    Selecione
                  </option>
                  {ages.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
              <label>
                Unidades
                <select name="units" required defaultValue="">
                  <option value="" disabled>
                    Selecione
                  </option>
                  {units.map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
              </label>
              <p className="fine">
                O valor depende do porte do negócio e da cidade. Enviamos a
                proposta pelo WhatsApp.
              </p>
            </>
          )}
          {promote && (
            <p className="fine">
              O destaque coloca a prova no topo da agenda, identificada como
              patrocinada, pelo período combinado. Enviamos valores e condições
              pelo WhatsApp.
            </p>
          )}
          <label>
            Como podemos ajudar?
            <textarea
              name="message"
              rows={6}
              minLength={10}
              maxLength={1500}
              required
              value={draft}
              onChange={(e) => write(e.target.value)}
              placeholder="Se for sobre uma prova, indique o nome, a data, o trecho e o link da fonte, se houver."
            />
          </label>
          <p>
            Informe somente o necessário. Não inclua senhas, documentos, dados
            de saúde ou informações privadas de terceiros. O pedido fica
            restrito à equipe de atendimento.{" "}
            <a href="/privacidade" target="_blank" rel="noopener">
              Política de Privacidade
            </a>
          </p>
          {error && <p role="alert">{error}</p>}
          <button className="cta" disabled={busy}>
            {busy ? "Enviando…" : "Enviar pedido"}
          </button>
        </form>
      )}
    </>
  );
}
