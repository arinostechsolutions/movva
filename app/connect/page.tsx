"use client";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { publicOrigin } from "../../lib/public-links";
import { Panel, Statement, rule } from "./Panel";

export default function Connect() {
  const [copied, copy] = useState("");
  return (
    <main className="mcPage">
      <a href="/?clube=1">← Voltar ao perfil</a>
      <Panel>
        {(data, save) => {
          const m = data.members[0],
            link =
              publicOrigin + "/patrocinar?indicacao=" + m.code + "#proposta";
          return (
            <>
              <article>
                <small>
                  {m.active ? "Condições atuais" : "Novas indicações pausadas"}
                </small>
                <h2>
                  {m.name} · {rule(m)}
                </h2>
                <p>
                  Você recebe sobre as primeiras mensalidades pagas por cada
                  parceiro indicado. Meses gratuitos não contam. Cada indicação
                  mantém a regra da data de entrada.
                </p>
              </article>
              {m.active && (
                <>
                  <details>
                    <summary>
                      Compartilhar link e QR Code <b>+</b>
                    </summary>
                    <p>
                      Envie para o comércio preencher a proposta. Indicações
                      pelo link aparecem aqui após aprovação da MOVVA.
                    </p>
                    <QRCodeSVG value={link} size={164} marginSize={4} />
                    <input
                      readOnly
                      aria-label="Link de indicação"
                      value={link}
                      onFocus={(e) => e.target.select()}
                    />
                    <button
                      className="mcPrimary"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(link);
                          copy("Link copiado");
                        } catch {
                          copy("Selecione e copie o link acima");
                        }
                      }}
                    >
                      {copied || "Copiar link"}
                    </button>
                    <a
                      href={
                        "https://wa.me/?text=" +
                        encodeURIComponent(
                          "Conheça as parcerias da MOVVA e apresente seu comércio à comunidade esportiva da região. " +
                            link,
                        )
                      }
                    >
                      Enviar por WhatsApp
                    </a>
                  </details>
                  <details>
                    <summary>
                      Indicar um comércio <b>+</b>
                    </summary>
                    <p>
                      Use apenas o nome comercial e a cidade. A equipe vai
                      conferir a indicação antes de aprovar.
                    </p>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        if (
                          await save(
                            "connectSuggest",
                            Object.fromEntries(new FormData(form)),
                          )
                        )
                          form.reset();
                      }}
                    >
                      <label>
                        Comércio
                        <input
                          required
                          minLength={2}
                          maxLength={100}
                          name="company"
                        />
                      </label>
                      <label>
                        Cidade
                        <input
                          required
                          minLength={2}
                          maxLength={100}
                          name="city"
                        />
                      </label>
                      <button className="mcPrimary">Enviar indicação</button>
                    </form>
                  </details>
                </>
              )}
              <Statement data={data} member={m} />
            </>
          );
        }}
      </Panel>
    </main>
  );
}
