import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import Loader from "./Loader";
import { api } from "../lib/shared";

type Options = { password: boolean; blocked: boolean; teams: number };
export default function DeleteAccount({
  back,
  done,
}: {
  back: () => void;
  done: (message: string) => Promise<void>;
}) {
  const [options, show] = useState<Options | null>(null);
  const [err, say] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    api("deleteOptions", {}).then(show, (e) => say(e.message));
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    wait(true);
    say("");
    try {
      await api("deleteAccount", Object.fromEntries(new FormData(e.currentTarget)));
      await done("Sua conta foi excluída.");
    } catch (e: any) {
      say(e.message || "Tente novamente.");
    } finally {
      wait(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <button className="back" type="button" disabled={busy} onClick={back}>
        <ArrowLeft />
        Voltar
      </button>
      <h2>Excluir minha conta</h2>
      <p>Esta ação é definitiva. Não conseguimos recuperar a conta depois.</p>
      <ul>
        <li>Apagamos perfil, fotos, treinos enviados, avaliações, desafios e mensagens nas comunidades.</li>
        <li>Cupons, inscrições em sorteios e créditos do Coach são perdidos.</li>
        {!!options?.teams && (
          <li>
            Suas comunidades passam para um administrador ou para o membro mais antigo. As que não têm outros
            membros são apagadas.
          </li>
        )}
        <li>Treinos guardados no app Saúde continuam no seu iPhone.</li>
      </ul>
      {options?.blocked ? (
        <p role="alert">
          Sua conta tem comissões registradas no MOVVA Connect. <a href="/contato">Fale com a equipe</a> para
          concluir a exclusão.
        </p>
      ) : (
        options && (
          <>
            {options.password ? (
              <label>
                Sua senha
                <input name="password" type="password" autoComplete="current-password" required maxLength={128} />
              </label>
            ) : (
              <label>
                Digite EXCLUIR para confirmar
                <input name="confirm" autoComplete="off" autoCapitalize="characters" required maxLength={20} />
              </label>
            )}
            <button className="cta danger" disabled={busy}>
              {busy ? <Loader size="inline" label="Excluindo conta" /> : "Excluir definitivamente"}
            </button>
          </>
        )
      )}
      {err && <p role="alert">{err}</p>}
    </form>
  );
}
