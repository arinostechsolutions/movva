import { track,step,creativeSource,registeredVia } from "./CountActions";
import MemberBadge from "./MemberBadge";
import { DateField } from "./Calendar";
import Loader from "./Loader";
import HomeFields from "./HomeFields";
import DeleteAccount from "./DeleteAccount";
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
  Trash2,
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
  "signIn" | "register" | "profile" | "password" | "edit" | "forgot" | "reset" | "delete";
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
// undefined while the confirmation is still empty.
function sameEmail(a?: string, b?: string) {
  if (!b) return undefined;
  return (a || "").trim().toLowerCase() === b.trim().toLowerCase();
}
function ConfirmEmail({ initial }: { initial?: string }) {
  return (
    <label>
      Confirme o e-mail
      <input
        name="email_confirm"
        type="email"
        required
        maxLength={254}
        autoComplete="off"
        autoCapitalize="none"
        placeholder="Digite o e-mail novamente"
        defaultValue={initial}
        // Pasting the first field would repeat a typo, so the second must be typed.
        onPaste={(e) => {
          e.preventDefault();
          e.currentTarget.setCustomValidity(
            "Digite o e-mail novamente, sem colar.",
          );
          e.currentTarget.reportValidity();
        }}
        onInput={(e) => {
          const input = e.currentTarget;
          const first = input.form?.elements.namedItem(
            "email",
          ) as HTMLInputElement | null;
          input.setCustomValidity(
            sameEmail(first?.value, input.value) === false
              ? "Os e-mails não conferem."
              : "",
          );
        }}
      />
    </label>
  );
}
// Birth date, gender and sports: used by "Editar perfil" and the completion modal.
export function DetailFields({
  profile: p,
  choices,
  select,
}: {
  profile?: Profile;
  choices: string[];
  select: (v: string[]) => void;
}) {
  return (
    <>
      <fieldset className="likes genderPick">
        <legend>Gênero</legend>
        <div>
          {genders.map((g) => (
            <label key={g}>
              <input
                type="radio"
                name="gender"
                value={g}
                required
                defaultChecked={p?.gender === g}
              />
              {g}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="birth">
        <DateField
          label="Data de nascimento"
          name="birth_date"
          min="1900-01-01"
          max={today()}
          required
          defaultValue={p?.birth_date ?? undefined}
        />
      </div>
      <p className="fine">Data de nascimento e gênero ficam privados.</p>
      <fieldset className="likes">
        <legend>De quais esportes você gosta?</legend>
        <p>Escolha uma ou mais modalidades.</p>
        <div>
          {sports.map((s) => (
            <button
              type="button"
              aria-pressed={choices.includes(s)}
              key={s}
              onClick={() =>
                select(
                  choices.includes(s)
                    ? choices.filter((x) => x !== s)
                    : [...choices, s],
                )
              }
            >
              {choices.includes(s) && <Check />}
              {s}
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}
// Shown on the home screen until the athlete fills the fields used in sponsor metrics.
export function CompleteProfile({
  profile: p,
  done,
}: {
  profile: Profile;
  done: () => Promise<void>;
}) {
  const [choices, select] = useState(p.activities || []),
    [err, say] = useState(""),
    [busy, wait] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!choices.length) return say("Escolha pelo menos uma modalidade.");
    wait(true);
    say("");
    try {
      await api("completeProfile", {
        ...Object.fromEntries(new FormData(e.currentTarget)),
        activities: choices,
      });
      await done();
    } catch (e: any) {
      say(e.message || "Tente novamente.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="account">
      <form onSubmit={submit}>
        <h2>Complete seu perfil</h2>
        <p>
          Leva 10 segundos e ajuda a MOVVA a trazer desafios e benefícios do seu
          jeito.
        </p>
        <DetailFields
          profile={p}
          choices={choices}
          select={(v) => {
            say("");
            select(v);
          }}
        />
        {err && <p role="alert">{err}</p>}
        <button className="cta" disabled={busy}>
          {busy ? <Loader size="inline" label="Salvando perfil" /> : "Salvar"}
        </button>
      </form>
    </div>
  );
}
export default function Account({
  founderEnrollment,
  registerFirst = false,
  inviter,
  profile: p,
  done,
  training,
}: {
  founderEnrollment?: boolean;
  registerFirst?: boolean;
  inviter?: import("../lib/shared").Data["inviter"];
  profile?: Profile;
  done: (message: string, signup?:boolean) => Promise<void>;
  training: () => void;
}) {
  const legacy = !!p && !p.email;
  const [mode, screen] = useState<Mode>(
    p?.email ? (new URLSearchParams(location.search).get("conta") === "excluir" ? "delete" : "profile") : legacy || registerFirst ? "register" : "signIn",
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
  useEffect(()=>{if(mode==="register"&&!legacy) step("funnelOpen")},[mode,legacy]);
  async function request(action: string, fields: object, message: string) {
    if (busy) return;
    wait(true);
    say("");
    try {
      const signup=action==="register"&&!legacy;
      if (action==="register") track("registerSubmit");
      if(signup) step("funnelSend");
      const campaign=signup?creativeSource():null;
      await api(action, campaign?{...fields,campaign}:fields).catch(error=>{
        if(signup) step("funnelError");
        throw error;
      });
      if (action==="register") track("registeredOk");
      if(signup) {step("funnelDone");if(campaign)registeredVia(campaign)}
      await done(message,signup);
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
      save({ ...draft, ...values, password: "" });
      if (sameEmail(values.email, values.email_confirm) === false) {
        if(!legacy) step("funnelConfirm");
        say("Os e-mails não conferem. Digite o mesmo e-mail nos dois campos.");
        return;
      }
      return request(
        "register",
        {
          ...values,
          referral: inviter?.code ?? null,
          friend: new URLSearchParams(location.search).get("amigo"),
          termsVersion: values.accept === "on" ? version : undefined,
          ...(legacy ? { name: p.name } : {}),
        },
        "Conta criada. Bem-vindo à MOVVA!",
      );
    }
    if (mode === "edit") {
      if (!choices.length) {
        say("Escolha pelo menos uma modalidade.");
        return;
      }
      return request(
        "profile",
        { ...values, activities: choices },
        "Perfil atualizado.",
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
    editing = mode === "edit";
  return (
    <div className="account" ref={root}>
      {mode === "profile" && p ? (
        <>
          {p.cover && <img src={p.cover} alt="" style={{width:"100%",aspectRatio:"1200/460",objectFit:"cover",borderRadius:16}}/>}
          {p.photo ? <img className="identity" style={{objectFit:"cover"}} src={p.photo} alt="Foto de perfil"/> : <div className="identity">{p.name[0].toUpperCase()}</div>}
          <h2>{p.name}</h2>
          <p>{p.email}</p>
          {p.ambassadorBadge==="ambassador" ? <img src="/embaixador.svg" width="162" alt="Embaixador MOVVA" /> : p.foundingMember && <MemberBadge earned />}
          <a className="line" href="/embaixadores"><UserRound />{p.ambassadorBadge ? "Meu espaço de embaixador" : "Embaixadores MOVVA"}<ChevronRight /></a>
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
          <button className="line" onClick={() => go("delete")}>
            <Trash2 />
            Excluir minha conta
            <ChevronRight />
          </button>
        </>
      ) : mode === "delete" && p ? (
        <DeleteAccount back={() => go("profile")} done={done} />
      ) : (
        <form key={mode} onSubmit={submit}
          onInput={registering&&!legacy?()=>step("funnelStart"):undefined}
          onInvalidCapture={registering&&!legacy?e=>{
            const field=(e.target as HTMLInputElement).name;
            const codes={full_name:"funnelName",email:"funnelEmail",email_confirm:"funnelConfirm",password:"funnelPassword",accept:"funnelTerms"} as const;
            if(Object.hasOwn(codes,field)) step(codes[field as keyof typeof codes]);
          }:undefined}>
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
          {(editing || mode === "password") && (
            <button
              className="back"
              type="button"
              disabled={busy}
              onClick={() => {
                select(p?.activities || []);
                go("profile");
              }}
            >
              <ArrowLeft />
              Voltar
            </button>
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
              {founderEnrollment && !legacy && !inviter && <MemberBadge invitation />}
              {!legacy&&new URLSearchParams(location.search).has("amigo")&&<p>Você veio por convite. Você e quem convidou ganham 20 perguntas a mais por mês no Coach do app. Seu nome e contato não são mostrados.</p>}
              <h2>{legacy ? "Complete seu perfil" : "Crie sua conta"}</h2>
              {!legacy && inviter && (
                <label>
                  Convite de
                  <input readOnly autoComplete="off" value={inviter.name} />
                </label>
              )}
              {!legacy && inviter === null && (
                <p role="status">Convite indisponível. Você pode criar sua conta sem indicação.</p>
              )}
              <p>
                {legacy
                  ? "Mantenha seu histórico e acesse a conta em outros dispositivos."
                  : inviter
                  ? "Quem convidou você vê apenas os totais de indicações. Nas avaliações, seu primeiro nome será público."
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
              {registering && <ConfirmEmail initial={draft.email_confirm} />}
              {registering && <HomeFields uf={draft.uf} city={draft.homeCity} />}
              {registering ? (
                <Password />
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
          {editing && (
            <DetailFields
              profile={p}
              choices={choices}
              select={(v) => {
                say("");
                select(v);
              }}
            />
          )}
          {registering && founderEnrollment && !legacy && inviter && <MemberBadge invitation />}
          {registering && (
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
              "Criar conta grátis"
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
                if(registering) step("funnelLogin");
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
