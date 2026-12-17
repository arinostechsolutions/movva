"use client";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { api } from "../../../lib/shared";
import "../community.css";
import "./form.css";

export default function Apply() {
  const [ready, enable] = useState(false);
  useEffect(() => enable(true), []);
  const [done, finish] = useState(false),
    [busy, wait] = useState(false),
    [error, say] = useState(""),
    [length, count] = useState(0);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const field = (key: string) => String(form.get(key) ?? "").trim();
    if (
      !/^[\p{L}\p{M} .’'-]{2,90}$/u.test(field("name")) ||
      field("city").length < 2
    )
      return say("Confira seu nome e sua cidade.");
    if (
      !/^@?(?!\.)(?!.*\.\.)(?!.*\.$)[a-z0-9._]{1,30}$/i.test(field("instagram"))
    )
      return say("Informe o @ do Instagram, sem o link do perfil.");
    if (
      !/^(55)?[1-9]\d[2-9]\d{7,8}$/.test(field("whatsapp").replace(/\D/g, ""))
    )
      return say("Confira o WhatsApp com DDD.");
    if (field("motivation").length < 20)
      return say("Conte um pouco mais, em pelo menos 20 caracteres.");
    wait(true);
    say("");
    try {
      await api("applicationSubmit", {
        ...Object.fromEntries(form),
        consent: form.has("consent"),
      });
      finish(true);
      window.scrollTo(0, 0);
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <main className="amb wrap ambApply">
      <div className="ambNav">
        <a href="/">
          <img width="124" src="/movva.svg" alt="MOVVA" />
        </a>
        <a href="/embaixadores">
          <ArrowLeft size={16} /> Embaixadores
        </a>
      </div>
      <div className="ambHero">
        <img src="/embaixador.svg" width="165" alt="Embaixador MOVVA" />
        <h1>
          {done ? (
            <>
              Candidatura <em>recebida!</em>
            </>
          ) : (
            <>
              Sua história
              <br />
              <em>na MOVVA.</em>
            </>
          )}
        </h1>
        <p>
          {done
            ? "Nossa equipe vai ler sua apresentação e entrar em contato por WhatsApp ou e-mail."
            : "Quer representar a Região dos Lagos? Conte como o esporte aproxima você das pessoas da sua cidade."}
        </p>
      </div>
      {done ? (
        <section className="ambBox" role="status">
          <CheckCircle2 color="var(--lime)" />
          <h2>Obrigado pelo interesse!</h2>
          <p>
            Confira seu e-mail e a pasta de spam. Enviamos uma confirmação por
            nova candidatura. Se você for selecionado, receberá um convite
            pessoal por e-mail para ativar seu perfil em até sete dias.
          </p>
          <a href="/embaixadores">
            Voltar à comunidade <ArrowUpRight size={18} />
          </a>
        </section>
      ) : (
        <form method="post" className="ambBox" onSubmit={submit}>
          <label>
            Nome completo
            <input
              name="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={90}
              placeholder="Seu nome"
            />
          </label>
          <label>
            Cidade
            <input
              name="city"
              autoComplete="address-level2"
              required
              minLength={2}
              maxLength={80}
              placeholder="Onde você atua?"
            />
          </label>
          <label>
            Instagram
            <input
              name="instagram"
              autoCapitalize="none"
              required
              maxLength={31}
              placeholder="@seuperfil"
            />
          </label>
          <label>
            WhatsApp com DDD
            <input
              type="tel"
              autoComplete="tel"
              name="whatsapp"
              required
              maxLength={25}
              placeholder="(22) 99999-9999"
            />
          </label>
          <label className="wide">
            E-mail
            <input
              type="email"
              autoComplete="email"
              name="email"
              required
              maxLength={254}
              placeholder="voce@exemplo.com"
            />
          </label>
          <label className="wide">
            O que na MOVVA tem a ver com a sua história?{" "}
            <span>
              Conte o que chamou sua atenção e como você gostaria de incentivar
              outras pessoas a praticar esporte na região.
            </span>
            <textarea
              name="motivation"
              required
              minLength={20}
              maxLength={900}
              rows={5}
              placeholder="Me identifiquei com a MOVVA porque…"
              onChange={(e) => count(e.target.value.length)}
            />
            <span>{length}/900 · mínimo de 20 caracteres</span>
          </label>
          <p className="wide">
            A participação é voluntária, sem remuneração e sujeita à seleção.
            Não é preciso ter conta para se candidatar.
          </p>
          <label className="wide permission">
            <input type="checkbox" required name="consent" />
            Autorizo a MOVVA a avaliar minha candidatura e entrar em contato por
            e-mail ou WhatsApp.
          </label>
          <a
            className="wide"
            href="/privacidade"
            target="_blank"
            rel="noreferrer"
          >
            Política de privacidade <ArrowUpRight size={15} />
          </a>
          {error && (
            <p className="wide" role="alert">
              {error}
            </p>
          )}
          <button className="wide cta" disabled={!ready || busy}>
            {busy ? "Enviando…" : "Enviar candidatura"}
          </button>
        </form>
      )}
    </main>
  );
}
