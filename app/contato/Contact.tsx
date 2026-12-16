"use client";
import { useState } from "react";
import { subjects } from "../../lib/legal";
import { api } from "../../lib/shared";
export default function Contact() {
  const [busy, wait] = useState(false),
    [error, say] = useState(""),
    [ticket, set] = useState("");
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
            <select name="subject" required defaultValue="">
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
            Como podemos ajudar?
            <textarea
              name="message"
              rows={6}
              minLength={10}
              maxLength={1500}
              required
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
