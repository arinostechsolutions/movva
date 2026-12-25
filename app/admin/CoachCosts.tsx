"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/shared";
import type { coachAdmin } from "../../lib/coach";
type Report = Awaited<ReturnType<typeof coachAdmin>>;
const money = (n: number) =>
  n.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
  });
export default function CoachCosts({ full }: { full: boolean }) {
  const [report, set] = useState<Report>(),
    [page, go] = useState(0),
    [month, period] = useState(""),
    [rev, refresh] = useState(0);
  const [error, say] = useState(""),
    [busy, wait] = useState(false),
    [note, notice] = useState("");
  useEffect(() => {
    let live = true;
    async function read() {
      try {
        const data = await api("coachReport", {
          offset: page * 25,
          period: month || undefined,
        });
        if (live) {
          set(data);
          say("");
        }
      } catch {
        if (live) say("Falha ao atualizar custos do coach.");
      }
    }
    void read();
    const id = setInterval(() => {
      if (!document.hidden) void read();
    }, 60000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [page, month, rev]);
  const stats = report?.stats;
  if (!full && !stats?.alerts && !error) return null;
  return (
    <section className="deskBox" style={{ marginBlock: 16 }}>
      <h3>Coach · consumo mensal de IA</h3>
      {error && <p role="alert">{error}</p>}
      {!!stats?.alerts && (
        <p role="alert" style={{ color: "#ff987d" }}>
          {stats.alerts} conta(s) acima de R$ 2 no mês. Consultas pagas
          pausadas.
        </p>
      )}
      {full && (
        <>
          <div
            style={{
              display: "flex",
              gap: 12,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <input
              type="month"
              aria-label="Mês de consumo"
              value={month || stats?.period.slice(0, 7) || ""}
              onChange={(e) => {
                go(0);
                period(e.target.value);
                set(undefined);
              }}
            />
            <button
              onClick={() => {
                period("");
                go(0);
                refresh((n) => n + 1);
              }}
            >
              Mês atual
            </button>
            {stats && (
              <strong>
                {money(stats.cost)} · {stats.active} ativos · {stats.used}{" "}
                créditos usados ou reservados
              </strong>
            )}
          </div>
          <p>
            Haiku 5.5 · estimativa por tokens e câmbio de cada consulta. Mês
            civil de São Paulo. Consultas sem confirmação ficam fora do custo
            até conferência.
          </p>
          <div style={{ overflowX: "auto" }}>
            <table
              style={{ width: "100%", textAlign: "left", whiteSpace: "nowrap" }}
            >
              <thead>
                <tr>
                  {[
                    "Conta",
                    "Acesso",
                    "Créditos",
                    "Entrada / saída",
                    "Custo estimado",
                    "Sem confirmação",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report?.items.map((r) => (
                  <tr key={r.email}>
                    <td>{r.email}</td>
                    <td>
                      {!r.enabled
                        ? "Desativado"
                        : r.cost >= 2
                          ? "Pausado"
                          : r.used >= r.credits
                            ? "Sem saldo"
                            : "Ativo"}
                    </td>
                    <td>
                      {r.used} / {r.credits}
                    </td>
                    <td>
                      {r.input} / {r.output}
                    </td>
                    <td>
                      {r.alert ? "Acima de R$ 2 · " : ""}
                      {money(r.cost)}
                    </td>
                    <td>{r.uncertain}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {stats?.total === 0 && <p>Sem contas no período.</p>}
          {stats && stats.total > 25 && (
            <div>
              <button disabled={!page} onClick={() => go(page - 1)}>
                Anterior
              </button>{" "}
              {page + 1} / {Math.ceil(stats.total / 25)}{" "}
              <button
                disabled={25 * (page + 1) >= stats.total}
                onClick={() => go(page + 1)}
              >
                Próxima
              </button>
            </div>
          )}
          {!month && (
            <details>
              <summary>Bloquear conta ou mudar a franquia deste mês</summary>
              <p>
                Válido até o fim do mês. Alterar a franquia preserva o consumo.
                Sem cobrança ou renovação automática.
              </p>
              <form
                style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = new FormData(e.currentTarget);
                  wait(true);
                  notice("");
                  try {
                    await api("coachAccess", {
                      email: form.get("email"),
                      credits: Number(form.get("credits")),
                      enabled: form.get("state") === "on",
                    });
                    notice("Acesso atualizado.");
                    go(0);
                    refresh((n) => n + 1);
                  } catch (e) {
                    notice(
                      e instanceof Error
                        ? e.message
                        : "Não foi possível salvar.",
                    );
                  } finally {
                    wait(false);
                  }
                }}
              >
                <input
                  required
                  name="email"
                  type="email"
                  placeholder="E-mail da conta"
                  aria-label="E-mail da conta"
                />
                <input
                  required
                  type="number"
                  name="credits"
                  min={1}
                  max={500}
                  defaultValue={100}
                  aria-label="Créditos mensais"
                />
                <select name="state" aria-label="Acesso">
                  <option value="on">Ativar</option>
                  <option value="off">Desativar</option>
                </select>
                <button disabled={busy}>Salvar acesso</button>
              </form>
              <p role="status">{note}</p>
            </details>
          )}
        </>
      )}
    </section>
  );
}
