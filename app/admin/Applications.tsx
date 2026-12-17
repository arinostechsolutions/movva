import { useEffect, useState } from "react";
import { api } from "../../lib/shared";
type Candidate = {
  id: string;
  name: string;
  city: string;
  whatsapp: string;
  instagram: string;
  email: string;
  motivation: string;
  received: string;
  delivery: "sending" | "sent" | "retry";
};
export default function Applications() {
  const [archived, tab] = useState(false),
    [page, go] = useState(0),
    [data, set] = useState<{ items: Candidate[]; more: boolean }>(),
    [busy, lock] = useState(false),
    [error, say] = useState(""),
    [rev, refresh] = useState(0);
  useEffect(() => {
    let live = true;
    set(undefined);
    api("applicationList", { archived, page })
      .then((d) => {
        if (!live) return;
        if (!d.items.length && page) go(page - 1);
        else set(d);
      })
      .catch((e) => {
        if (live) say(e.message);
      });
    return () => {
      live = false;
    };
  }, [archived, page, rev]);
  async function act(id: string, retry = false) {
    lock(true);
    say("");
    try {
      await api(retry ? "applicationRetry" : "applicationReview", {
        id,
        archived: !archived,
      });
      refresh((n) => n + 1);
    } catch (e) {
      say((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <section className="panel">
      <h3>Candidaturas</h3>
      <nav className="inboxTabs" aria-label="Candidaturas">
        {[false, true].map((v) => (
          <button
            key={String(v)}
            aria-pressed={archived === v}
            onClick={() => {
              tab(v);
              go(0);
              say("");
            }}
          >
            {v ? "Atendidas" : "Pendentes"}
          </button>
        ))}
        <button
          onClick={() => {
            refresh((n) => n + 1);
            say("");
          }}
        >
          Atualizar
        </button>
      </nav>
      {error && <p role="alert">{error}</p>}
      {data && !data.items.length && <p>Nenhuma candidatura nesta fila.</p>}
      {data?.items.map((r) => (
        <article
          key={r.id}
          className="panel"
          style={{ overflowWrap: "anywhere" }}
        >
          <b>
            {r.name} · {r.city}
          </b>
          <p>{r.received}</p>
          <p>
            <a
              href={"https://instagram.com/" + r.instagram}
              target="_blank"
              rel="noreferrer"
            >
              @{r.instagram}
            </a>{" "}
            ·{" "}
            <a
              href={"https://wa.me/55" + r.whatsapp}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp {r.whatsapp}
            </a>{" "}
            · <a href={"mailto:" + r.email}>{r.email}</a>
          </p>
          <p style={{ whiteSpace: "pre-wrap" }}>{r.motivation}</p>
          <p>
            {r.delivery === "sent"
              ? "Confirmação aceita pelo Resend"
              : r.delivery === "sending"
                ? "Confirmação em processamento · atualize em um minuto"
                : "Confirmação de e-mail pendente"}
          </p>
          {r.delivery === "retry" && (
            <button disabled={busy} onClick={() => act(r.id, true)}>
              Reenviar confirmação
            </button>
          )}
          <button disabled={busy} onClick={() => act(r.id)}>
            {archived ? "Reabrir candidatura" : "Marcar como atendida"}
          </button>
        </article>
      ))}
      {page > 0 && <button onClick={() => go(page - 1)}>Anterior</button>}
      {data?.more && (
        <button onClick={() => go(page + 1)}>Próxima página</button>
      )}
      <p>
        Atender uma candidatura não libera acesso. Após a seleção, confirme a
        conta da pessoa e ative o perfil abaixo.
      </p>
    </section>
  );
}
