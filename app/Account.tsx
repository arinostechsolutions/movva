import { DateField } from "./Calendar";
import Loader from "./Loader";
import { useRef, useState, useEffect, FormEvent } from "react";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Check,
  LogOut,
  UserRound,
  KeyRound,
  ChevronRight,
  Flag,
} from "lucide-react";
import { version } from "../lib/legal";
import {
  api,
  Profile,
  sports,
  genders,
  today,
  passwordMin,
} from "../lib/shared";
type Mode =
  | "signIn"
  | "register"
  | "interests"
  | "profile"
  | "password"
  | "edit"
  | "forgot"
  | "reset";
function Password({
  current = false,
  title = "Senha",
  initial,
}: {
  current?: boolean;
  title?: string;
  initial?: string;
}) {
  const [visible, reveal] = useState(false);
  return (
    <label>
      {title}
      <span className="pw">
        <input
          defaultValue={initial}
          name={current ? "current" : "password"}
          autoComplete={current ? "current-password" : "new-password"}
          type={visible ? "text" : "password"}
          required
          minLength={current ? 1 : passwordMin}
          maxLength={128}
          placeholder={
            current ? "Sua senha" : `Mínimo de ${passwordMin} caracteres`
          }
        />
        <button
          type="button"
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          onClick={() => reveal(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </label>
  );
}
export default function Account({
  profile: p,
  done,
  training,
}: {
  profile?: Profile;
  done: (message: string) => Promise<void>;
  training: () => void;
}) {
  const legacy = !!p && !p.email;
  const [mode, screen] = useState<Mode>(
    p?.email ? "profile" : legacy ? "register" : "signIn",
  );
  const [draft, save] = useState<Record<string, string>>({});
  const [choices, select] = useState(p?.activities || []);
  const [err, say] = useState(""),
    [busy, wait] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const [recoveryEmail, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [seconds, countdown] = useState(0);
  useEffect(() => {
    if (seconds > 0) {
      const timer = setTimeout(() => countdown(seconds - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [seconds]);
  function go(m: Mode) {
    say("");
    setNotice("");
    screen(m);
  }
  async function recover(email: string, fields?: Record<string, string>) {
    if (busy) return;
    wait(true);
    say("");
    setNotice("");
    try {
      if (fields) {
        await api("resetPassword", { ...fields, email });
        save({ email });
        go("signIn");
        setNotice("Senha redefinida. Entre com a nova senha.");
      } else {
        await api("forgotPassword", { email });
        setEmail(email);
        go("reset");
        countdown(60);
        setNotice(
          "Se houver uma conta com esse e-mail, você receberá um código. Confira também o spam.",
        );
      }
    } catch (e: any) {
      say(e.message || "Tente novamente.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    root.current?.closest("dialog")?.scrollTo(0, 0);
  }, [mode]);
  async function request(action: string, fields: object, message: string) {
    if (busy) return;
    wait(true);
    say("");
    try {
      await api(action, fields);
      await done(message);
    } catch (e: any) {
      say(e.message || "Tente novamente.");
    } finally {
      wait(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    if (mode === "forgot") return recover(values.email);
    if (mode === "reset") return recover(recoveryEmail, values);
    if (mode === "register") {
      save({ ...draft, ...values });
      go("interests");
      return;
    }
    if (mode === "interests" || mode === "edit") {
      if (!choices.length) {
        say("Escolha pelo menos uma modalidade.");
        return;
      }
      if (mode === "edit")
        return request(
          "profile",
          { ...values, activities: choices },
          "Perfil atualizado.",
        );
      return request(
        "register",
        {
          ...draft,
          ...values,
          activities: choices,
          termsVersion: values.accept === "on" ? version : undefined,
          ...(legacy ? { name: p.name } : {}),
        },
        "Cadastro concluído.",
      );
    }
    if (mode === "password")
      return request(
        "password",
        values,
        "Senha alterada. Outros dispositivos foram desconectados.",
      );
    return request(
      "signIn",
      { email: values.email, password: values.current },
      "Você entrou na MOVVA.",
    );
  }
  const registering = mode === "register",
    editing = mode === "edit",
    choosing = mode === "interests";
  return (
    <div className="account" ref={root}>
      {mode === "profile" && p ? (
        <>
          <div className="identity">{p.name[0].toUpperCase()}</div>
          <h2>{p.name}</h2>
          <p>{p.email}</p>
          <div className="selections">
            {p.activities.map((v) => (
              <span key={v}>{v}</span>
            ))}
          </div>
          <button className="line" onClick={() => go("edit")}>
            <UserRound />
            Editar perfil
            <ChevronRight />
          </button>
          <button className="line" onClick={training}>
            <Flag />
            Meus desafios
            <ChevronRight />
          </button>
          <button className="line" onClick={() => go("password")}>
            <KeyRound />
            Alterar senha
            <ChevronRight />
          </button>
          <button
            className="line"
            disabled={busy}
            onClick={() => request("signOut", {}, "Você saiu da MOVVA.")}
          >
            <LogOut />
            Sair da conta
          </button>
        </>
      ) : (
        <form key={mode} onSubmit={submit}>
          {(mode === "forgot" || mode === "reset") && (
            <>
              <button
                className="back"
                type="button"
                disabled={busy}
                onClick={() => go(mode === "reset" ? "forgot" : "signIn")}
              >
                <ArrowLeft />
                Voltar
              </button>
              <h2>
                {mode === "forgot" ? "Recuperar senha" : "Crie uma nova senha"}
              </h2>
              {mode === "forgot" ? (
                <>
                  <p>
                    Informe o e-mail da sua conta para receber um código de
                    recuperação.
                  </p>
                  <label>
                    E-mail
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      maxLength={254}
                      required
                      defaultValue={recoveryEmail}
                      placeholder="voce@exemplo.com"
                    />
                  </label>
                </>
              ) : (
                <>
                  <p className="resetEmail">{recoveryEmail}</p>
                  <input
                    type="hidden"
                    name="username"
                    value={recoveryEmail}
                    autoComplete="username"
                  />
                </>
              )}
            </>
          )}
          {notice && <p role="status">{notice}</p>}
          {mode === "reset" && (
            <>
              <label>
                Código de seis dígitos
                <input
                  className="resetCode"
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="000000"
                />
              </label>
              <p className="fine">
                Use o código mais recente. Ele vale por 15 minutos.
              </p>
              <Password title="Nova senha" />
            </>
          )}
          {(editing || mode === "password" || choosing) && (
            <button
              className="back"
              type="button"
              disabled={busy}
              onClick={(event) => {
                if (choosing && event.currentTarget.form) {
                  const fields = new FormData(event.currentTarget.form);
                  save({
                    ...draft,
                    birth_date: String(fields.get("birth_date")),
                    gender: String(fields.get("gender") || ""),
                  });
                } else select(p?.activities || []);
                go(choosing ? "register" : "profile");
              }}
            >
              <ArrowLeft />
              Voltar
            </button>
          )}
          {(choosing || registering) && (
            <div className="steps">
              Etapa {choosing ? 2 : 1} de 2<span />
              <span className={choosing ? "" : "later"} />
            </div>
          )}
          {mode === "signIn" && (
            <>
              <h2>Entrar na MOVVA</h2>
              <p>Acesse seus desafios, avaliações e benefícios.</p>
            </>
          )}
          {mode === "signIn" && (
            <p className="fine">
              <a href="/termos" target="_blank" rel="noopener">
                Termos de Uso
              </a>{" "}
              ·{" "}
              <a href="/privacidade" target="_blank" rel="noopener">
                Política de Privacidade
              </a>
            </p>
          )}
          {registering && (
            <>
              <h2>{legacy ? "Complete seu perfil" : "Crie sua conta"}</h2>
              <p>
                {legacy
                  ? "Mantenha seu histórico e acesse a conta em outros dispositivos."
                  : "Seu primeiro nome será público nas avaliações. Você pode mudar o apelido no perfil."}
              </p>
            </>
          )}
          {editing && <h2>Editar perfil</h2>}
          {(registering || editing) && (
            <label>
              Nome
              <input
                name="full_name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={90}
                pattern="[\p{L}\p{M} .’'\-]+"
                title="Use letras, espaços, hífen ou apóstrofo"
                defaultValue={draft.full_name ?? p?.full_name ?? p?.name}
                placeholder="Seu nome"
              />
            </label>
          )}
          {editing && (
            <>
              <label>
                Apelido público
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={28}
                  defaultValue={p?.name}
                />
              </label>
              <label>
                WhatsApp com DDD (opcional)
                <input
                  name="whatsapp"
                  type="tel"
                  autoComplete="tel"
                  defaultValue={p?.whatsapp ?? ""}
                />
              </label>
            </>
          )}
          {(registering || mode === "signIn") && (
            <>
              <label>
                E-mail
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="username"
                  autoCapitalize="none"
                  placeholder="voce@exemplo.com"
                  defaultValue={draft.email}
                />
              </label>
              {registering ? (
                <Password initial={draft.password} />
              ) : (
                <>
                  <Password current />
                  <button
                    className="forgotLink"
                    type="button"
                    disabled={busy}
                    onClick={(e) => {
                      setEmail(
                        String(
                          new FormData(e.currentTarget.form!).get("email") ||
                            "",
                        ),
                      );
                      go("forgot");
                    }}
                  >
                    Esqueci minha senha
                  </button>
                </>
              )}
            </>
          )}
          {mode === "password" && (
            <>
              <h2>Alterar senha</h2>
              <Password current title="Senha atual" />
              <Password title="Nova senha" />
              <p>Os outros dispositivos serão desconectados.</p>
            </>
          )}
          {choosing && <h2>Sobre você</h2>}
          {(choosing || editing) && (
            <>
              <div className="birth">
                <DateField
                  label="Data de nascimento"
                  name="birth_date"
                  min="1900-01-01"
                  max={today()}
                  required
                  defaultValue={draft.birth_date ?? p?.birth_date}
                />
                <label>
                  Gênero
                  <select
                    name="gender"
                    required
                    defaultValue={draft.gender ?? p?.gender ?? ""}
                  >
                    <option disabled value="">
                      Selecione
                    </option>
                    {genders.map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="fine">
                E-mail, data de nascimento e gênero ficam privados.
              </p>
              <fieldset className="likes">
                <legend>De quais esportes você gosta?</legend>
                <p>Escolha uma ou mais modalidades.</p>
                <div>
                  {sports.map((s) => (
                    <button
                      type="button"
                      aria-pressed={choices.includes(s)}
                      key={s}
                      onClick={() => {
                        say("");
                        select(
                          choices.includes(s)
                            ? choices.filter((x) => x !== s)
                            : [...choices, s],
                        );
                      }}
                    >
                      {choices.includes(s) && <Check />}
                      {s}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          )}
          {choosing && (
            <div className="accept">
              <input type="checkbox" id="terms" name="accept" required />
              <div>
                <label htmlFor="terms">Li e aceito os </label>
                <a href="/termos" target="_blank" rel="noopener">
                  Termos de Uso
                </a>
                . <span>Veja como usamos seus dados na </span>
                <a href="/privacidade" target="_blank" rel="noopener">
                  Política de Privacidade
                </a>
                .
              </div>
            </div>
          )}
          {err && <p role="alert">{err}</p>}
          <button className="cta" disabled={busy}>
            {busy ? (
              <Loader size="inline" label="Processando conta" />
            ) : mode === "forgot" ? (
              "Enviar código"
            ) : mode === "reset" ? (
              "Redefinir senha"
            ) : registering ? (
              "Continuar"
            ) : choosing ? (
              "Concluir cadastro"
            ) : mode === "signIn" ? (
              "Entrar"
            ) : editing ? (
              "Salvar perfil"
            ) : (
              "Salvar senha"
            )}
          </button>
          {mode === "forgot" && (
            <button
              type="button"
              className="swap"
              disabled={busy}
              onClick={(e) => {
                const form = e.currentTarget.form!;
                if (!form.reportValidity()) return;
                setEmail(String(new FormData(form).get("email")));
                go("reset");
              }}
            >
              Já tenho um código
            </button>
          )}
          {mode === "reset" && (
            <button
              type="button"
              className="swap"
              disabled={busy || seconds > 0}
              onClick={() => recover(recoveryEmail)}
            >
              {seconds > 0 ? `Reenviar em ${seconds}s` : "Reenviar código"}
            </button>
          )}
          {!legacy && (mode === "signIn" || registering) && (
            <button
              type="button"
              className="swap"
              disabled={busy}
              onClick={() => {
                save({});
                go(registering ? "signIn" : "register");
              }}
            >
              {registering ? "Já tenho conta" : "Criar conta grátis"}
            </button>
          )}
        </form>
      )}
      {mode === "profile" && err && <p role="alert">{err}</p>}
    </div>
  );
}
