import { useState } from "react";
import { DrawInfo } from "../DrawInfo";
import { api, Data, ticketsOf, ticketLabel } from "../../lib/shared";
export default function SlotAdmin({
  data,
  reload,
}: {
  data: Data;
  reload: () => Promise<void>;
}) {
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [key, show] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  async function act(id: string, status?: string) {
    if (
      !status &&
      !confirm(
        "Gerar nova chave? O acesso anterior deste estabelecimento será encerrado.",
      )
    )
      return;
    const campaign = data.slots.find((s) => s.id === id);
    const title = titles[id]?.trim();
    if (
      status === "approved" &&
      campaign?.status === "pending" &&
      (!title || title.length < 3)
    ) {
      say("Defina o nome do desafio antes de aprovar.");
      return;
    }
    const verified =
      status === "approved" &&
      campaign?.status === "pending" &&
      !!campaign.giveaway;
    if (
      verified &&
      !confirm(
        "Conferiu o certificado, a data da Federal e o regulamento? A regra deve usar os cinco dígitos do primeiro prêmio e os próximos números elegíveis em ordem crescente, com retorno ao início.",
      )
    )
      return;
    wait(true);
    say("");
    show("");
    try {
      if (!status) {
        const res = await api("merchantKey", { id });
        show(data.partners.find((p) => p.id === id)?.name + " · " + res.key);
      } else {
        await api("merchantDecision", {
          id,
          status,
          title:
            campaign?.status === "pending" && status === "approved"
              ? title
              : undefined,
          verified,
          reviewed: campaign?.giveaway,
        });
        await reload();
      }
    } catch (e: any) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section>
      <h2>Desafios patrocinados</h2>
      <p>
        Valide o estabelecimento e combine o valor fora da plataforma. A
        aprovação publica a campanha no mês solicitado.
      </p>
      <details className="panel">
        <summary>Acesso dos estabelecimentos</summary>
        <p>
          Cadastre a empresa em Parceiros. Gere a chave e entregue ao
          responsável em canal privado para entrar em{" "}
          <a href="/parceiros">/parceiros</a>.
        </p>
        {data.partners.map((p) => (
          <div key={p.id}>
            {p.name}{" "}
            <button disabled={busy} onClick={() => act(p.id)}>
              Gerar nova chave
            </button>
          </div>
        ))}
        {key && (
          <div role="status">
            <p>Copie agora. A chave só aparece uma vez.</p>
            <code>{key}</code>
            <button onClick={() => show("")}>Ocultar</button>
          </div>
        )}
      </details>
      {msg && <p role="alert">{msg}</p>}
      {data.slots.map((s) => (
        <details key={s.id} open={s.status === "pending"} className="panel">
          <summary>
            {s.month.slice(0, 7)} ·{" "}
            {data.partners.find((p) => p.id === s.sponsor)?.name} ·{" "}
            {
              {
                pending: "Em análise",
                approved: "Aprovado",
                paused: "Pausado",
                rejected: "Recusado",
              }[s.status]
            }
          </summary>
          {s.banner && <img src={s.banner} alt="Banner da campanha" />}
          {s.status === "pending" ? (
            <label>
              Nome do desafio na MOVVA
              <input
                required
                minLength={3}
                maxLength={90}
                placeholder="Ex. Corre na Orla"
                value={titles[s.id] || ""}
                onChange={(e) =>
                  setTitles({ ...titles, [s.id]: e.target.value })
                }
              />
            </label>
          ) : (
            <h3>{s.title || "Nome a definir"}</h3>
          )}
          <p>
            {s.fee == null
              ? "Cota a combinar"
              : "Cota de " +
                (s.fee / 100).toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                })}
          </p>
          <p>{s.proposal}</p>
          {s.benefit && <b>Cupom · {s.benefit}</b>}
          <DrawInfo slot={s} />
          {s.outcome && (
            <p>
              Resultado · {ticketsOf(s.outcome).map(ticketLabel).join(" · ")}
            </p>
          )}
          {s.giveaway &&
            !s.federal &&
            ["approved", "paused"].includes(s.status) && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fields = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  if (
                    !confirm(
                      "Conferiu o concurso e o primeiro prêmio " +
                        fields.number +
                        " na Caixa? O registro é definitivo.",
                    )
                  )
                    return;
                  wait(true);
                  say("");
                  try {
                    await api("merchantFederal", {
                      ...fields,
                      id: s.id,
                      confirmed: true,
                    });
                    await reload();
                  } catch (err: any) {
                    say(err.message);
                  } finally {
                    wait(false);
                  }
                }}
              >
                <label>
                  Concurso da Federal
                  <input
                    name="contest"
                    inputMode="numeric"
                    required
                    pattern="[0-9]{1,10}"
                  />
                </label>
                <label>
                  Primeiro prêmio · 5 dígitos
                  <input
                    name="number"
                    inputMode="numeric"
                    required
                    pattern="[0-9]{5}"
                  />
                </label>
                <label>
                  Resultado oficial na Caixa
                  <input name="source" required type="url" />
                </label>
                <button
                  disabled={busy || data.day < (s.giveaway.extraction || "")}
                >
                  Registrar extração
                </button>
              </form>
            )}
          <div>
            {s.status === "pending" && (
              <button disabled={busy} onClick={() => act(s.id, "rejected")}>
                Solicitar ajustes
              </button>
            )}
            {s.status !== "rejected" && (
              <button
                disabled={busy}
                onClick={() =>
                  act(s.id, s.status === "approved" ? "paused" : "approved")
                }
              >
                {s.status === "approved"
                  ? "Pausar novas adesões"
                  : s.status === "paused"
                    ? "Retomar"
                    : "Aprovar vaga"}
              </button>
            )}
          </div>
        </details>
      ))}
    </section>
  );
}
