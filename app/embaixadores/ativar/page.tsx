"use client";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { api, passwordMin } from "../../../lib/shared";
import { version } from "../../../lib/legal";
import Loader from "../../Loader";
import "../community.css";
import "../candidatura/form.css";

type Invitation = {
  email: string;
  name: string;
  registered: boolean;
  session: "match" | "none" | "other";
};
function token() {
  return location.hash.slice(1);
}
export default function Activation() {
  const [info, set] = useState<Invitation>(),
    [error, say] = useState(""),
    [busy, lock] = useState(false),
    [done, finish] = useState(false),
    [reset, recover] = useState(false);
  async function load() {
    if (!/^[a-f0-9]{64}$/.test(token()))
      throw Error("Abra o link completo do convite enviado por e-mail.");
    set(await api("inviteInfo", { token: token() }));
  }
  useEffect(() => {
    load().catch((e) => say(e.message));
    const change = () => location.reload();
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  async function run(task: () => Promise<void>) {
    if (busy) return;
    lock(true);
    say("");
    try {
      await task();
    } catch (e) {
      say((e as Error).message);
    } finally {
      lock(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!info) return;
    const f = new FormData(e.currentTarget);
    const { email, registered, session } = info;
    const password = f.get("password");
    run(async () => {
      if (reset)
        await api("resetPassword", { email, password, code: f.get("code") });
      if (session !== "match") {
        if (registered) await api("signIn", { email, password });
        else
          await api("register", {
            email,
            email_confirm: email,
            full_name: f.get("full_name"),
            password,
            termsVersion: f.has("terms") ? version : null,
          });
        set({ ...info, session: "match", registered: true });
        recover(false);
      }
      await api("inviteAccept", { token: token(), accept: f.has("accept") });
      history.replaceState(null, "", location.pathname);
      finish(true);
      window.scrollTo(0, 0);
    });
  }
  return (
    <main className="amb wrap ambApply">
      <div className="ambNav">
        <a href="/">
          <img width={128} src="/movva.svg" alt="MOVVA" />
        </a>
        <a href="/embaixadores">Embaixadores</a>
      </div>
      {done ? (
        <section role="status">
          <div className="ambHero">
            <img src="/embaixador.svg" width={204} alt="Embaixador MOVVA" />
            <h1>
              Boas-vindas ao
              <br />
              <em>time MOVVA!</em>
            </h1>
            <p>
              Seu acesso está ativo. Você decide quando tornar seu perfil
              público.
            </p>
          </div>
          <div className="ambBox">
            <h3>01 · Monte seu perfil</h3>
            <p>
              Inclua sua foto, cidade e modalidade. Publique o perfil para
              liberar seu link e QR Code.
            </p>
            <a className="cta" href="/embaixadores">
              Configurar meu perfil <ArrowRight size={18} />
            </a>
          </div>
          <div className="ambBox">
            <h3>02 · Reúna sua turma</h3>
            <p>
              Crie uma equipe, organize corres semanais e acompanhe os
              check-ins.
            </p>
            <a href="/equipes?nova">Criar equipe →</a>
          </div>
          <div className="ambBox">
            <h3>03 · Indique provas</h3>
            <p>
              Com seu perfil público, recomende os eventos que você conhece.
            </p>
            <a href="/?agenda=1">Explorar eventos →</a>
          </div>
        </section>
      ) : !info ? (
        error ? (
          <section className="ambBox">
            <h2>Convite indisponível</h2>
            <p role="alert">{error}</p>
            <a href="/contato">Falar com a MOVVA →</a>
          </section>
        ) : (
          <Loader size="section" />
        )
      ) : (
        <>
          <div className="ambHero">
            <img src="/embaixador.svg" width={170} alt="Embaixador MOVVA" />
            <h1>
              Sua candidatura
              <br />
              <em>foi aprovada!</em>
            </h1>
            <p>
              Você recebeu um convite para representar a MOVVA na Região dos
              Lagos.
            </p>
          </div>
          <form method="post" className="ambBox" onSubmit={submit}>
            <h3 className="wide">
              {info.session === "other"
                ? "Troque de conta"
                : info.session === "match"
                  ? "Confirme sua participação"
                  : info.registered
                    ? reset
                      ? "Recupere sua senha"
                      : "Entre para aceitar"
                    : "Complete seu cadastro"}
            </h3>
            <label className="wide">
              E-mail convidado
              <input readOnly value={info.email} autoComplete="username" />
            </label>
            {info.session === "other" ? (
              <>
                <p className="wide">
                  Há outra conta aberta neste aparelho. Saia dela para continuar
                  com o e-mail do convite.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  className="wide cta"
                  onClick={() =>
                    run(async () => {
                      await api("signOut");
                      await load();
                    })
                  }
                >
                  Sair da outra conta
                </button>
              </>
            ) : (
              <>
                {info.session === "none" && (
                  <>
                    {!info.registered && (
                      <label className="wide">
                        Nome completo
                        <input
                          name="full_name"
                          defaultValue={info.name}
                          required
                          minLength={2}
                          maxLength={90}
                          autoComplete="name"
                        />
                      </label>
                    )}
                    {reset && (
                      <label className="wide">
                        Código enviado por e-mail
                        <input
                          name="code"
                          required
                          autoComplete="one-time-code"
                          inputMode="numeric"
                          pattern="[0-9]{6}"
                          maxLength={6}
                        />
                      </label>
                    )}
                    <label className="wide">
                      {info.registered && !reset
                        ? "Senha"
                        : "Crie uma senha de pelo menos 6 caracteres"}
                      <input
                        key={String(reset)}
                        type="password"
                        name="password"
                        autoComplete={
                          info.registered && !reset
                            ? "current-password"
                            : "new-password"
                        }
                        minLength={info.registered && !reset ? 1 : passwordMin}
                        maxLength={128}
                        required
                      />
                    </label>
                    {info.registered ? (
                      <button
                        className="wide"
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          run(async () => {
                            if (!reset)
                              await api("forgotPassword", {
                                email: info.email,
                              });
                            recover(!reset);
                          })
                        }
                      >
                        {reset ? "Voltar para o login" : "Esqueci minha senha"}
                      </button>
                    ) : (
                      <label className="wide permission">
                        <input type="checkbox" name="terms" required />
                        <span>
                          Li e aceito os{" "}
                          <a href="/termos" target="_blank" rel="noreferrer">
                            Termos de Uso
                          </a>{" "}
                          e a{" "}
                          <a
                            href="/privacidade"
                            target="_blank"
                            rel="noreferrer"
                          >
                            Política de Privacidade
                          </a>
                        </span>
                      </label>
                    )}
                  </>
                )}
                <label className="wide permission">
                  <input type="checkbox" name="accept" required />
                  Aceito representar a MOVVA de forma voluntária e sem
                  remuneração.
                </label>
                <button type="submit" className="wide cta" disabled={busy}>
                  <CheckCircle2 size={18} />{" "}
                  {busy ? "Ativando…" : "Aceitar e ativar meu perfil"}
                </button>
              </>
            )}
            {error && (
              <p role="alert" className="wide">
                {error}
              </p>
            )}
          </form>
        </>
      )}
    </main>
  );
}
