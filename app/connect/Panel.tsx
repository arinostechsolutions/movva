"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "../../lib/shared";
import "./connect.css";

type Terms = { rate: number; months: number };
export type Member = Terms & {
  athlete: string;
  active: boolean;
  name: string;
  email: string | null;
  code: string;
};
type Referral = Terms & {
  id: string;
  athlete: string;
  company: string;
  city: string;
  brand: string | null;
  sponsor_id: string | null;
  created_at: string;
  start: string | null;
  trial: boolean;
  inbound: boolean;
  ticket: string | null;
  suggested: string | null;
  rejected: boolean;
};
type Receipt = {
  id: string;
  referral: string;
  period: string;
  amount: number;
  commission: number;
  recorded_at: string;
  settled_at: string | null;
  installment: number;
};
type Data = {
  members: Member[];
  referrals: Referral[];
  receipts: Receipt[];
  sponsors: { id: string; name: string; fee: number | null }[];
  day: string;
};
export const money = (v: number) =>
  (v / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const rule = (m: Terms) =>
  (m.rate / 100).toLocaleString("pt-BR") +
  "% · " +
  m.months +
  (m.months === 1 ? " mensalidade" : " mensalidades");
const date = (v: string) =>
  new Date(v).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
type Save = (action: string, body: object) => Promise<boolean>;
export function Panel({
  admin = false,
  children,
}: {
  admin?: boolean;
  children: (data: Data, save: Save) => ReactNode;
}) {
  const [data, set] = useState<Data>(),
    [busy, wait] = useState(false),
    [message, say] = useState("");
  const read = admin ? "connectAdmin" : "connectPanel";
  useEffect(() => {
    let live = true;
    api(read)
      .then((v) => live && set(v))
      .catch((e) => live && say(e.message));
    return () => {
      live = false;
    };
  }, [read]);
  async function save(action: string, body: object) {
    if (busy) return false;
    wait(true);
    say("");
    try {
      await api(action, body);
      try {
        set(await api(read));
        say("Registro atualizado.");
      } catch {
        set(undefined);
        say("Salvo. Recarregue a página para consultar.");
      }
      return true;
    } catch (e) {
      say((e as Error).message);
      return false;
    } finally {
      wait(false);
    }
  }
  return (
    <div className="mvConnect">
      <header>
        <div>
          <small>Programa de indicações</small>
          {!admin && <h1>MOVVA Connect</h1>}
        </div>
        {data && (
          <button
            type="button"
            disabled={busy}
            onClick={() => location.reload()}
          >
            Atualizar
          </button>
        )}
      </header>
      {message && (
        <button
          type="button"
          className={data ? "mcNotice" : ""}
          role="status"
          onClick={() => (data ? say("") : location.reload())}
        >
          {message} {data ? "×" : "Tentar de novo"}
        </button>
      )}
      {data ? (
        <fieldset disabled={busy}>{children(data, save)}</fieldset>
      ) : (
        !message && <progress aria-label="Buscando indicações" />
      )}
    </div>
  );
}

export function Statement({
  data,
  save,
  member,
}: {
  data: Data;
  save?: Save;
  member?: Member;
}) {
  const rows = data.referrals.filter(
    (r) => !member || r.athlete === member.athlete,
  );
  const bills = new Map<string, Receipt[]>();
  let paid = 0,
    due = 0;
  const ids = new Set(rows.map((r) => r.id));
  for (const b of data.receipts)
    if (ids.has(b.referral)) {
      if (b.settled_at) paid += b.commission;
      else due += b.commission;
      if (!bills.has(b.referral)) bills.set(b.referral, []);
      bills.get(b.referral)!.push(b);
    }
  const people = new Map(data.members.map((m) => [m.athlete, m.name]));
  const used = new Set(data.referrals.map((r) => r.sponsor_id));
  return (
    <>
      <div className="mcStats">
        <div>
          Parcerias<b>{rows.filter((r) => r.brand).length}</b>
        </div>
        <div>
          A receber<b>{money(due)}</b>
        </div>
        <div>
          Repassado<b>{money(paid)}</b>
        </div>
      </div>
      <h2>Indicações · {rows.length}</h2>
      {!rows.length && <p>Nenhuma indicação por aqui ainda.</p>}
      {rows.map((r) => {
        const list = bills.get(r.id) || [];
        const done = list.length >= r.months;
        const stage = r.rejected
          ? "Recusada"
          : !r.brand
            ? "Em análise"
            : done
              ? "Ciclo completo"
              : r.trial
                ? "Teste gratuito"
                : "Ativa";
        const fee = data.sponsors.find((s) => s.id === r.sponsor_id)?.fee;
        return (
          <details key={r.id}>
            <summary>
              <span>
                <strong>{r.company}</strong> · {r.city}
                <br />
                {save && people.get(r.athlete) + " · "}
                {rule(r)}
              </span>
              <b>{stage} ›</b>
            </summary>
            <p>
              {date(r.created_at)} ·{" "}
              {r.inbound ? "Via link" : "Indicação direta"}{" "}
              {r.brand && " · " + r.brand}{" "}
              {r.start &&
                " · Plano pago a partir de " +
                  r.start.split("-").reverse().join("/")}
            </p>
            {save && !r.brand && !r.rejected && (
              <>
                {r.ticket && (
                  <p>
                    Pedido {r.ticket} ·{" "}
                    <a href="#atendimento">Ver atendimento</a>
                  </p>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const sponsor = new FormData(e.currentTarget).get(
                      "sponsor",
                    );
                    if (
                      confirm(
                        "Confirmar vínculo exclusivo de " +
                          r.company +
                          " com " +
                          people.get(r.athlete) +
                          "?",
                      )
                    )
                      void save("connectApprove", { id: r.id, sponsor });
                  }}
                >
                  {r.inbound && !r.suggested ? (
                    <p>Ative primeiro o parceiro no atendimento.</p>
                  ) : (
                    <>
                      <label>
                        Parceiro ativo
                        <select
                          name="sponsor"
                          required
                          defaultValue={r.suggested || ""}
                        >
                          <option value="">Selecione</option>
                          {data.sponsors
                            .filter((s) => !r.inbound || s.id === r.suggested)
                            .map((s) => (
                              <option
                                key={s.id}
                                value={s.id}
                                disabled={used.has(s.id)}
                              >
                                {s.name}
                                {used.has(s.id) ? " (já vinculado)" : ""}
                              </option>
                            ))}
                        </select>
                      </label>
                      <button className="mcPrimary">Vincular</button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      confirm("Recusar essa indicação?") &&
                      save("connectReject", { id: r.id })
                    }
                  >
                    Recusar
                  </button>
                </form>
              </>
            )}
            {r.brand && (
              <p>
                {list.length} de {r.months} mensalidades pagas ·{" "}
                {money(list.reduce((n, b) => n + b.commission, 0))} em comissões
              </p>
            )}
            {save && r.brand && !r.trial && !done && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget,
                    f = new FormData(form),
                    amount = Math.round(Number(f.get("amount")) * 100),
                    period = String(f.get("period"));
                  if (
                    confirm(
                      "Confirma o recebimento de " +
                        money(amount) +
                        " de " +
                        r.brand +
                        " em " +
                        period +
                        "? Comissão de " +
                        money(Math.round((amount * r.rate) / 10000)) +
                        ".",
                    ) &&
                    (await save("connectReceipt", { id: r.id, period, amount }))
                  )
                    form.reset();
                }}
              >
                <label>
                  Mês de referência
                  <input
                    name="period"
                    type="month"
                    required
                    max={data.day.slice(0, 7)}
                    defaultValue={data.day.slice(0, 7)}
                  />
                </label>
                <label>
                  Recebido (R$)
                  <input
                    type="number"
                    name="amount"
                    min="0.01"
                    max="999999.99"
                    step="0.01"
                    required
                    defaultValue={fee ? fee / 100 : ""}
                  />
                </label>
                <button className="mcPrimary">Registrar mensalidade</button>
              </form>
            )}
            {list.map((b) => (
              <div key={b.id} className="mcLine">
                <span>
                  ${b.installment} ·{" "}
                  {b.period.slice(0, 7).split("-").reverse().join("/")} ·{" "}
                  {money(b.amount)}
                  <br />
                  Lançado em {date(b.recorded_at)}
                </span>
                <span>
                  <strong>{money(b.commission)}</strong>
                  <br />
                  {b.settled_at
                    ? "Repassado em " + date(b.settled_at)
                    : "A receber"}
                </span>
                {save && !b.settled_at && (
                  <button
                    onClick={() =>
                      confirm(
                        "Já transferiu " +
                          money(b.commission) +
                          " para " +
                          people.get(r.athlete) +
                          "? Isso apenas registra o pagamento.",
                      ) && save("connectSettle", { id: b.id })
                    }
                  >
                    Confirmar repasse
                  </button>
                )}
              </div>
            ))}
          </details>
        );
      })}
    </>
  );
}
