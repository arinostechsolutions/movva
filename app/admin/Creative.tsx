import { useState, useEffect } from "react";
import { api } from "../../lib/shared";
import { dayOf, rankIdeas, type Edition } from "../../lib/creative";
import "./creative.css";

function Piece({ row, reload }: { row: Edition; reload: () => Promise<void> }) {
  const [img, set] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const b = row.brief;
  useEffect(() => {
    let active = true;
    api("creativeStory", { n: b.n })
      .then((x) => {
        if (active) set("data:image/jpeg;base64," + x.content);
      })
      .catch(() => {
        if (active) say("Falha ao buscar arte. Reabra a peça.");
      });
    return () => {
      active = false;
    };
  }, [b.n]);
  async function copy(s: string) {
    try {
      await navigator.clipboard.writeText(s);
      say("Copiado.");
    } catch {
      say("Selecione o texto e copie manualmente.");
    }
  }
  return (
    <div className="cs-piece">
      <div>
        {img ? (
          <>
            <img alt={"Story da Marina · " + b.hook} src={img} />
            <a download={b.key + ".jpg"} href={img}>
              Baixar Story · 1080 × 1920
            </a>
          </>
        ) : (
          <span>Prévia do Story</span>
        )}
      </div>
      <div>
        <small>
          DIA {b.n} / 30　·　{b.phase}　·　{b.level}
        </small>
        <h3>{b.hook}</h3>
        <p>
          {b.body} {b.cta}
        </p>
        <p>
          <b>Reel de apoio · 15 s</b>
          <br />
          0–3 s · {b.direction}
          <br />
          3–12 s · {b.demo}
          <br />
          12–15 s · {b.cta}
        </p>
          {b.motion && (
            <details>
              <summary>Direção e revisão de movimento</summary>
              {b.motion.map(step => <p key={step}>{step}</p>)}
            </details>
          )}
        <p>
          Identifique Marina como personagem virtual de IA. Use a tela real, sem
          dados pessoais. No Story, adicione o link pelo adesivo do Instagram.
        </p>
        <input
          readOnly
          aria-label="Link da peça"
          value={b.url}
          onFocus={(e) => e.target.select()}
        />
        <button onClick={() => copy(b.url)}>Copiar link</button>{" "}
        <button onClick={() => copy(b.caption)}>Copiar legenda</button>
        <details>
          <summary>Legenda e critério</summary>
          <p style={{ whiteSpace: "pre-line" }}>{b.caption}</p>
          <p>{b.reason}</p>
        </details>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const values = new FormData(e.currentTarget);
            wait(true);
            try {
              await api("creativeUpdate", {
                n: b.n,
                published: values.has("live"),
                reach: values.get("reach") ? Number(values.get("reach")) : null,
              });
              await reload();
              say("Registro salvo.");
            } catch {
              say(
                "Não foi possível registrar. Confira a sessão e tente novamente.",
              );
            } finally {
              wait(false);
            }
          }}
        >
          <label>
            <input name="live" type="checkbox" defaultChecked={row.published} />{" "}
            Já publiquei
          </label>
          <label>
            Alcance{" "}
            <input
              name="reach"
              placeholder="Opcional"
              type="number"
              min="0"
              max="100000000"
              defaultValue={row.reach ?? ""}
            />
          </label>
          <button disabled={busy}>Salvar registro</button>
        </form>
        <span role="status">{msg}</span>
      </div>
    </div>
  );
}

export default function Creative({
  editions,
  day,
  accounts,
  paused,
  reload,
}: {
  editions: Edition[];
  day: string;
  accounts?: number;
  paused: boolean;
  reload: () => Promise<void>;
}) {
  const [id, choose] = useState(0);
  const row = editions.find((x) => x.n === id) || editions[0],
    live = editions.filter((r) => r.published);
  const best = rankIdeas(live),
    n = dayOf(day);
  const sum = (key: "signups" | "visits" | "returns") =>
    live.reduce((t, r) => t + r[key], 0);
  return (
    <section className="cs">
      <small>
        MOVVA 1000　/　ORGÂNICO　·　
        {paused
          ? "PAUSADO"
          : n < 1
            ? "PRÉVIA"
            : n > 30
              ? "ENCERRADO"
              : "DIA " + n + " DE 30"}
      </small>
      <h2>Creative Studio</h2>
      <p>
        20/12/26 — 18/01/27 · Marina · Sem publicação automática ou verba de
        mídia
      </p>
      <div className="cs-stats">
        {[
          ["Contas na MOVVA", (accounts ?? "—") + " / 1.000"],
          ["Publicadas", live.length],
          ["Visitas", sum("visits")],
          ["Cadastros", sum("signups")],
          ["Retornos D7", sum("returns")],
        ].map(([k, v]) => (
          <div key={k}>
            {k}
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <p>
        {best.length < 2
          ? "Em exploração. A comparação exige duas ideias com pelo menos 20 visitas e 2 cadastros cada."
          : "Melhor taxa observada · " +
            editions.find((r) => r.idea === best[0].idea)?.brief.theme +
            " · " +
            best[0].signups +
            " cadastros em " +
            best[0].visits +
            " visitas. Resultado exploratório."}
      </p>
      {row ? (
        <>
          <Piece key={row.n} row={row} reload={reload} />
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  {[
                    "Dia",
                    "Peça",
                    "Status",
                    "Alcance",
                    "Visitas",
                    "Cadastros",
                    "Taxa",
                    "D7",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {editions.map((r) => (
                  <tr key={r.n}>
                    <td>
                      {r.brief.day.slice(8)}/{r.brief.day.slice(5, 7)}
                    </td>
                    <td>
                      <button
                        aria-pressed={row.n === r.n}
                        onClick={() => choose(r.n)}
                      >
                        {r.brief.theme} · D{r.n}
                      </button>
                    </td>
                    <td>{r.published ? "Publicada" : "Rascunho"}</td>
                    <td>{r.reach ?? "—"}</td>
                    <td>{r.visits}</td>
                    <td>{r.signups}</td>
                    <td>
                      {r.visits
                        ? ((100 * r.signups) / r.visits).toFixed(1) + "%"
                        : "—"}
                    </td>
                    <td>{n - r.n < 7 ? "—" : r.returns}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p>Aguardando o primeiro ciclo dos agentes.</p>
      )}
      <p>
        Totais da campanha incluem apenas publicações confirmadas. Atribuição
        pelo último link válido na aba em 30 minutos. D7 conta dispositivos que
        voltam no sétimo dia após o cadastro. Alcance informado manualmente.
      </p>
    </section>
  );
}
