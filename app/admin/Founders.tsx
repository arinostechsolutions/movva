import { FormEvent, useState } from "react";
import type { Ticket } from "../../lib/legal";
import { api, Data, dateAdd, upload } from "../../lib/shared";
import { DateField } from "../Calendar";
import { DrawFields } from "../parceiros/DrawPanel";
import FounderBadge from "../FounderBadge";
import "./founders.css";

const short = (s: string) => s.split("-").reverse().join("/");
const remaining = (end: string, day: string) =>
  Math.round((Date.parse(end) - Date.parse(day)) / 86400000) + 1;
type Props = { reload: () => Promise<void>; open: (id: string) => void };
export function Convert({
  ticket: r,
  open,
  reload,
}: Props & { ticket: Ticket }) {
  const [error, set] = useState(""),
    [busy, wait] = useState(false);
  if (!r.details) return null;
  if (r.sponsor)
    return (
      <button className="cta" type="button" onClick={() => open(r.sponsor!)}>
        Gerenciar parceria
      </button>
    );
  const [interest, ...notes] = r.message.split("\n");
  return (
    <div className="founderBox">
      <strong>Parceria ainda não ativada</strong>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          set("");
          try {
            const result = await api("founderConvert", {
              id: r.id,
              ...Object.fromEntries(new FormData(e.currentTarget)),
            });
            await reload();
            open(result.id);
          } catch (e) {
            set((e as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        <p>
          Revise os dados. A ativação concede o selo de Parceiro Fundador, reserva a categoria e conclui o
          atendimento. O convite e a publicação são feitos na próxima tela.
        </p>
        <div className="founderPair">
          <label>
            Estabelecimento
            <input
              name="name"
              required
              minLength={2}
              maxLength={100}
              defaultValue={r.details.store}
            />
          </label>
          <label>
            Categoria exclusiva
            <input
              name="category"
              required
              minLength={2}
              maxLength={100}
              defaultValue={r.details.category}
            />
          </label>
        </div>
        <label>
          Oferta sugerida para o cupom
          <input
            name="benefit"
            maxLength={160}
            defaultValue={
              /cupom/i.test(interest)
                ? notes.join(" ").trim().slice(0, 160)
                : ""
            }
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="cta" disabled={busy}>
          {busy ? "Ativando…" : "Ativar parceria e concluir atendimento"}
        </button>
      </form>
    </div>
  );
}
export function TrialAlerts({
  data,
  open,
}: {
  data: Data;
  open: Props["open"];
}) {
  const expiring = data.slots.filter(
    (s) =>
      s.trial &&
      s.finish &&
      remaining(s.finish, data.day) > 0 &&
      remaining(s.finish, data.day) <= 5 &&
      !data.founders?.find((f) => f.sponsor === s.sponsor)?.paid,
  );
  return (
    <>
      {expiring.map((s) => (
        <button
          key={s.id}
          className="founderAlert"
          onClick={() => open(s.sponsor)}
        >
          Período gratuito de{" "}
          {data.partners.find((p) => p.id === s.sponsor)?.name} termina em{" "}
          {short(s.finish!)} · Ver parceria ↗
        </button>
      ))}
    </>
  );
}
export function Founders({
  data,
  selected,
  open,
  reload,
}: Props & { data: Data; selected: string }) {
  const [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [error, fail] = useState("");
  const p = data.partners.find((p) => p.id === selected);
  const lead = data.founders?.find((f) => f.sponsor === selected);
  const trial = data.slots.find((s) => s.sponsor === selected && s.trial);
  const free = !!lead && !lead.paid;
  const min = lead?.paid && lead.paid > data.day ? lead.paid : data.day;
  const [start, setStart] = useState("");
  const until = start ? dateAdd(start, 29) : "";
  const duration = trial?.finish && trial.begin ? remaining(trial.finish,trial.begin) : 30;
  const days = trial?.finish ? remaining(trial.finish, data.day) : 0;
  async function run(action: string, fields: object, message: string) {
    wait(true);
    say("");
    fail("");
    try {
      await api(action, { ...fields, id: selected });
      await reload();
      say(message);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function publish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const prize = form.has("prizeEnabled");
    const end = free ? until : String(form.get("end"));
    if (
      !confirm(
        "Publicar " +
          form.get("title") +
          " para " +
          p?.name +
          " de " +
          short(start) +
          " até " +
          short(end) +
          "?" +
          (prize
            ? " Confira os prêmios e a ordem de apuração do último ao primeiro lugar."
            : ""),
      )
    )
      return;
    const file = form.get("file") as File;
    form.delete("file");
    wait(true);
    fail("");
    say("");
    try {
      const image = file?.size ? await upload(file, true) : undefined;
      await run(
        "founderPublish",
        {
          ...Object.fromEntries(form),
          prizes: form.getAll("prize"),
          prize: form.get("prize"),
          repeatPrize: form.has("repeatPrize"),
          trial: free,
          image,
          verified: prize,
          couponEnabled: form.has("couponEnabled"),
          prizeEnabled: prize,
        },
        "Campanha salva. Acompanhe em Campanhas.",
      );
    } catch (e) {
      fail((e as Error).message);
      wait(false);
    }
  }
  return (
    <section className="founderBox">
      <h2>Gestão de parcerias</h2>
      <label>
        Escolha o estabelecimento
        <select
          disabled={busy}
          value={selected}
          onChange={(e) => open(e.target.value)}
        >
          <option value="">Selecione um parceiro</option>
          {data.partners.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      {!p && <p>Selecione uma empresa ativa ou confira os pedidos abaixo.</p>}
      {p && (
        <>
          <h3>{p.name}</h3>
          {p.founder && <FounderBadge />}
          {lead && (
            <>
              <p>
                {lead.details.city} · {lead.details.category} ·{" "}
                {lead.details.link} · {lead.details.units} · {lead.details.age}
              </p>
              <p style={{ whiteSpace: "pre-wrap" }}>{lead.message}</p>
              <div className="founderPair">
                <div>
                  <b>Acesso do parceiro</b>
                  <p>{lead.email}</p>
                  <p>
                    {lead.invited
                      ? "Enviado ao Resend em " + lead.invited
                      : "Convite por e-mail pendente"}
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          "Confirmou o responsável? Enviar nova chave para " +
                            lead.email +
                            "? Isso substitui qualquer acesso anterior.",
                        )
                      )
                        run(
                          "founderInvite",
                          { email: lead.email },
                          "Convite aceito pelo Resend.",
                        );
                    }}
                  >
                    {lead.invited
                      ? "Reenviar convite"
                      : "Enviar acesso por e-mail"}{" "}
                    ↗
                  </button>
                </div>
                <div>
                  <b>Parceiros Fundadores</b>
                  {trial?.finish && trial.begin ? (
                    <>
                      <p>
                        {short(trial.begin)} a {short(trial.finish)}
                      </p>
                      <strong>
                        {trial.begin > data.day
                          ? "Agendado"
                          : days > 0
                            ? days === 1
                              ? "Último dia"
                              : days + " dias restantes"
                            : "Período encerrado"}
                      </strong>
                      <progress
                        aria-label="Dias decorridos"
                        max={duration}
                        value={Math.max(0, Math.min(duration, duration - days))}
                      />
                      <p>
                        {trial.issued} participações · {trial.redeemed} resgates · {duration} dias de piloto
                      </p>
                      {free && duration < 90 && trial.status==="approved" && <>
                        <p>Revisão mensal · prorrogue com aceite de 5 dias antes a 7 dias após o fim, até 90 dias no total. A data do sorteio não muda.</p>
                        {days<=6 && days>=-6 && <button type="button" disabled={busy} onClick={()=>{
                          if(confirm("O parceiro aceitou prorrogar até "+short(dateAdd(trial.finish!,30))+" sem cobrança?")) void run("founderExtend",{agreed:true,until:trial.finish},"Piloto prorrogado por 30 dias.")
                        }}>Prorrogar por 30 dias</button>}
                      </>}
                    </>
                  ) : (
                    <p>
                      30 dias grátis a partir do início do desafio. Sem
                      renovação automática.
                    </p>
                  )}
                  {lead.paid && (
                    <b>Plano pago a partir de {short(lead.paid)}</b>
                  )}
                </div>
              </div>
            </>
          )}
          {!p.active ? (
            <p>Ative o parceiro no cadastro abaixo para publicar.</p>
          ) : free && trial && !trial.finish ? (
            <p>
              {trial.status === "pending"
                ? "Desafio enviado para análise. Os 30 dias começam na aprovação."
                : "Aguardando ajustes do parceiro."}
            </p>
          ) : free && trial ? (
            <details>
              <summary>Converter para plano pago</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  run(
                    "founderPaid",
                    {
                      cents: Math.round(Number(f.get("price")) * 100),
                      agreed: f.has("agreed"),
                    },
                    "Plano registrado. Crie a próxima campanha quando desejar.",
                  );
                }}
              >
                <p>
                  A nova cota vale após o período gratuito. A cobrança é feita
                  fora da MOVVA.
                </p>
                <label>
                  Cota mensal em reais
                  <input
                    required
                    name="price"
                    min="0.01"
                    max="999999.99"
                    type="number"
                    step="0.01"
                  />
                </label>
                <label>
                  <input name="agreed" type="checkbox" required /> O parceiro
                  aceitou o valor e a continuidade.
                </label>
                <button className="cta" disabled={busy}>
                  Confirmar plano pago
                </button>
              </form>
            </details>
          ) : (
            <details key={data.slots.length + ":" + selected}>
              <summary>
                Criar desafio {free ? "gratuito · 30 dias" : "patrocinado"}
              </summary>
              <form onSubmit={publish}>
                <label>
                  Nome do desafio na MOVVA
                  <input
                    name="title"
                    required
                    minLength={3}
                    maxLength={90}
                    placeholder="Ex. Cuide de Você"
                  />
                </label>
                <label>
                  Convite para participar
                  <textarea
                    required
                    minLength={8}
                    maxLength={300}
                    name="proposal"
                  />
                </label>
                <div className="founderPair">
                  <DateField
                    name="start"
                    label="Início da campanha"
                    defaultValue={min}
                    min={min}
                    required
                    onDate={setStart}
                  />
                  {free ? (
                    <div>
                      <b>Último dia do período grátis</b>
                      <p>{until && short(until)}</p>
                    </div>
                  ) : (
                    <DateField
                      name="end"
                      label="Último dia (até 31 dias)"
                      required
                      min={start || min}
                      max={start ? dateAdd(start, 30) : undefined}
                    />
                  )}
                </div>
                <label>
                  Banner opcional · 1200 × 460 px · até 8 MB
                  <input
                    type="file"
                    name="file"
                    accept="image/jpeg,image/png,image/webp"
                  />
                </label>
                <DrawFields benefit={p.benefit} />
                {lead && /sorteio/i.test(lead.message.split("\n")[0]) && (
                  <p>
                    O pedido menciona sorteio. Só ative essa opção se já recebeu
                    a confirmação dos prêmios.
                  </p>
                )}
                <p>
                  Patrocinado por {p.name}. A campanha entra no app na data
                  inicial. As adesões e os cupons terminam no último dia.
                </p>
                <button className="cta" disabled={busy}>
                  Publicar desafio
                </button>
              </form>
            </details>
          )}
          <a href="#campanhas">Gerenciar campanhas e sorteios ↗</a>
          {busy && <p role="status">Processando…</p>}
          {msg && <p role="status">{msg}</p>}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </section>
  );
}
