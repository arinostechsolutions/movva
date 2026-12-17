import { useEffect, useState } from "react";
import { api } from "../../lib/shared";
type Candidate = {
  status: "pending" | "sent" | "expired" | "declined" | "accepted" | "archived";
  version: string;
  expires: string | null;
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
export default function Applications({
  refreshMembers,
}: {
  refreshMembers: () => void;
}) {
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
  async function act(r: Candidate, operation = "Review") {
    const prompt =
      operation === "Invite"
        ? "Enviar um convite de 7 dias para " +
          r.email +
          "? Isso invalida o link anterior."
        : operation === "Cancel"
          ? "Invalidar o convite e devolver a candidatura à fila?"
          : operation === "Decline"
            ? "Recusar a candidatura sem enviar e-mail?"
            : null;
    if (prompt && !confirm(prompt)) return;
    lock(true);
    say("");
    try {
      await api("application" + operation, {
        id: r.id,
        version: r.version,
        archived: !archived,
      });
      refresh((n) => n + 1);
      if (operation === "Invite")
        say(
          "Convite aceito pelo Resend. A ativação depende do aceite da pessoa.",
        );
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
            refreshMembers();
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
          <p>
            {r.received} ·{" "}
            <strong style={{ color: "var(--lime)" }}>
              {
                {
                  pending: "Pendente",
                  sent: "Convite enviado",
                  expired: "Convite expirado",
                  declined: "Recusada",
                  accepted: "Convite aceito",
                  archived: "Atendida",
                }[r.status]
              }
            </strong>
            {r.status === "sent" &&
              " · Válido até " + r.expires + " (Brasília)"}
          </p>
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
          {r.status === "pending" && (
            <p>
              {r.delivery === "sent"
                ? "Confirmação aceita pelo Resend"
                : r.delivery === "sending"
                  ? "Confirmação em processamento · atualize em um minuto"
                  : "Confirmação de e-mail pendente"}
            </p>
          )}
          {r.status === "pending" && r.delivery === "retry" && (
            <button disabled={busy} onClick={() => act(r, "Retry")}>
              Reenviar confirmação
            </button>
          )}
          {!archived && (
            <>
              <button
                className="cta"
                disabled={busy}
                onClick={() => act(r, "Invite")}
              >
                {r.status === "sent"
                  ? "Reenviar convite"
                  : r.status === "expired"
                    ? "Renovar convite"
                    : "Aprovar e enviar convite"}
              </button>
              {r.status !== "pending" && (
                <button disabled={busy} onClick={() => act(r, "Cancel")}>
                  Cancelar convite
                </button>
              )}
              <button disabled={busy} onClick={() => act(r, "Decline")}>
                Recusar
              </button>
            </>
          )}
          {archived && r.status !== "accepted" && (
            <button disabled={busy} onClick={() => act(r)}>
              {r.status === "declined" ? "Reavaliar" : "Reabrir candidatura"}
            </button>
          )}
        </article>
      ))}
      {page > 0 && <button onClick={() => go(page - 1)}>Anterior</button>}
      {data?.more && (
        <button onClick={() => go(page + 1)}>Próxima página</button>
      )}
      <p>
        O aceite libera o perfil privado e move a candidatura para Atendidas.
        Use Atualizar para conferir os acessos e suspender ou reativar membros.
      </p>
    </section>
  );
}
