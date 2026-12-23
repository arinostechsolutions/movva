import { discount } from "../../lib/discount";
import { DateField } from "../Calendar";
import Loader from "../Loader";
import { useState, useRef } from "react";
import { Trophy, UsersRound } from "lucide-react";
import {
  api,
  Slot,
  Participant,
  Result,
  placements,
  ticketLabel,
} from "../../lib/shared";
import { DrawInfo } from "../DrawInfo";

export function DrawFields({
  slot,
  benefit,
}: {
  slot?: Slot;
  benefit: string;
}) {
  const g = slot?.giveaway;
  const live = slot?.status === "approved";
  const locked = live && g ? (g.winnerCount ?? 1) : 0;
  const offer = live && discount(slot.benefit);
  const [awards, setAwards] = useState<Record<number, string>>({});
  const [shown, setShown] = useState(Math.max(20, g?.prizes?.length ?? 0));
  const [quantity, setQuantity] = useState(String(g?.winnerCount ?? 1));
  const [coupon, toggle] = useState(slot ? !!slot.benefit : !!benefit);
  const [enabled, set] = useState(!!g);
  return (
    <div className="drawFields">
      <b>Benefícios da campanha</b>
      {live && slot.walk_goal && <p>Cupom após 5 dias de caminhada</p>}
      {!live && coupon && !enabled && <label className="row"><input type="checkbox" name="walkGoal" defaultChecked={slot?.walk_goal}/>Liberar cupom após 5 dias de caminhada pelo app (5 min por dia, sem sorteio)</label>}
      {live ? (
        <>
          {slot.benefit && <p>Cupom atual · {slot.benefit}</p>}
          {offer && (
            <label>
              Aumentar desconto ({offer.unit})
              <input
                type="number"
                name="amount"
                min={offer.amount}
                max={offer.max}
                step="0.01"
                inputMode="decimal"
                defaultValue={offer.amount}
              />
              <small>
                As condições e os códigos existentes serão mantidos.
              </small>
            </label>
          )}
        </>
      ) : (
        <>
          <label className="row">
            <input
              type="checkbox"
              name="couponEnabled"
              checked={coupon}
              onChange={(e) => toggle(e.target.checked)}
            />{" "}
            Cupom
          </label>
          {coupon && (
            <label>
              Oferta e condições
              <input
                required
                minLength={3}
                maxLength={160}
                name="benefit"
                defaultValue={slot?.benefit || benefit}
              />
            </label>
          )}
        </>
      )}
      {coupon && <details className="tierOffers" open={!!slot?.extras?.founder || !!slot?.extras?.ambassador}>
        <summary>Benefícios extras por grupo</summary>
        <p>Os extras se somam ao cupom. Quem pertence aos dois grupos recebe ambos, independentemente do selo exibido. Depois de publicados, ficam garantidos até o fim da campanha.</p>
        {(["founder","ambassador"] as const).map(tier=><label key={tier}>
          {tier==="founder"?"Membros fundadores":"Embaixadores ativos"}
          <input name={tier+"Extra"} maxLength={130} defaultValue={slot?.extras?.[tier]} readOnly={live && !!slot?.extras?.[tier]} placeholder="Ex. Um brinde na retirada" />
        </label>)}
      </details>}
      {live && (slot.closed || slot.outcome) ? (
        <p>Sorteio encerrado. Os prêmios e o resultado ficam protegidos.</p>
      ) : (
        <>
          {locked ? (
            <>
              <input type="hidden" name="prizeEnabled" value="on" />
              <p>
                Você pode acrescentar colocações. Os prêmios já publicados e o
                prazo ficam mantidos.
              </p>
            </>
          ) : (
            <label className="row">
              <input
                type="checkbox"
                name="prizeEnabled" disabled={live && slot.walk_goal}
                checked={enabled}
                onChange={(e) => set(e.target.checked)}
              />
              {live ? "Adicionar sorteio" : "Sorteio"}
            </label>
          )}
          {live && !g && enabled && (
            <p>
              Quem já participa entra automaticamente, mesmo que já tenha usado
              o cupom.
            </p>
          )}
          {!enabled && !coupon && <span>Escolha pelo menos um benefício.</span>}
          {enabled && (
            <>
              <div className="quantity">
                <label htmlFor="winnerCount">Quantidade de ganhadores</label>
                <div>
                  <button
                    type="button"
                    aria-label="Diminuir quantidade"
                    disabled={+quantity <= (locked || 1)}
                    onClick={() => setQuantity(String(+quantity - 1))}
                  >
                    −
                  </button>
                  <input
                    id="winnerCount"
                    name="winnerCount"
                    type="number"
                    inputMode="numeric"
                    required
                    min={locked || 1}
                    max={100000}
                    step={1}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label="Aumentar quantidade"
                    disabled={+quantity >= 100000}
                    onClick={() => setQuantity(String(+quantity + 1))}
                  >
                    +
                  </button>
                </div>
                <div>
                  {[1, 3, 5, 10].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={n < locked}
                      aria-pressed={+quantity === n}
                      onClick={() => setQuantity(String(n))}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              {Array.from(
                {
                  length: Math.max(
                    0,
                    Math.min(Math.floor(+quantity || 0), shown),
                  ),
                },
                (_, i) => (
                  <label key={i}>
                    Prêmio do {i + 1}º lugar
                    <input
                      name="prize"
                      readOnly={i < locked}
                      required
                      minLength={3}
                      maxLength={120}
                      value={awards[i] ?? g?.prizes?.[i] ?? g?.prize ?? ""}
                      onChange={(e) =>
                        setAwards({ ...awards, [i]: e.target.value })
                      }
                      placeholder={
                        i === 0 ? "Ex. Kit de corrida" : "Ex. Vale-compras"
                      }
                    />
                  </label>
                ),
              )}
              {+quantity > shown && (
                <>
                  <button type="button" onClick={() => setShown(shown + 20)}>
                    Personalizar mais colocações
                  </button>
                  <label>
                    <input name="repeatPrize" type="checkbox" required />{" "}
                    Repetir o prêmio do 1º lugar do {shown + 1}º ao {quantity}º
                    lugar
                  </label>
                </>
              )}
              <p>
                Os números são selecionados do último lugar até o 1º, sem
                repetir ganhadores. Se faltarem participantes, os primeiros
                lugares têm prioridade.
              </p>
              {locked ? (
                <input type="hidden" name="deadline" value={g?.deadline} />
              ) : (
                <DateField
                  time
                  label="Encerramento das inscrições no sorteio (Brasília)"
                  name="deadline"
                  required
                  defaultValue={g?.deadline}
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
export function DrawPanel({ slot }: { slot: Slot }) {
  const [people, list] = useState<Participant[]>(),
    [result, save] = useState<Result | null | undefined>(slot.outcome),
    [busy, wait] = useState(false),
    [error, say] = useState(""),
    [filter, search] = useState("");
  const [revealed, reveal] = useState<number | null>(null);
  const [closed, setClosed] = useState(false);
  const winner = useRef<HTMLDivElement>(null);
  const { id, giveaway: g } = slot;
  async function load(draw = false) {
    wait(true);
    say("");
    try {
      if (draw) {
        const outcome = await api("merchantDraw", { id });
        save(outcome);
        reveal(outcome.descending ? 1 : null);
        requestAnimationFrame(() =>
          winner.current?.scrollIntoView({ block: "center" }),
        );
      }
      const data = await api("merchantRoster", { id });
      setClosed(data.closed);
      list(data.people);
      save(data.outcome);
    } catch (e: any) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  const tickets = result ? placements(result, g) : [];
  const displayed = tickets.slice(0, revealed ?? tickets.length);
  const won = new Set(displayed.map((w) => w.ticket));
  const aliases = new Map(people?.map((p) => [p.ticket, p.name]));
  const eligible = people?.filter((p) => p.eligible).length;
  const visible = people?.filter((p) =>
    (ticketLabel(p.ticket) + " " + p.name)
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  return (
    <div className="drawPanel">
      <DrawInfo slot={slot} />
      {result && (
        <div ref={winner} role="status" className="drawWinner">
          <Trophy />
          <span>
            {tickets.length === 1
              ? "Número sorteado"
              : tickets.length + " ganhadores"}
          </span>
          <div className="winnerList">
            {displayed.map(({ rank, ticket, prize }) => (
              <div key={ticket}>
                <b>
                  {rank}º lugar · {prize}
                </b>
                <strong>{ticketLabel(ticket)}</strong>
                <span>{aliases.get(ticket) ?? slot.winners?.[ticket]}</span>
              </div>
            ))}
          </div>
          {displayed.length < tickets.length && (
            <button
              type="button"
              className="cta"
              onClick={() => {
                reveal(displayed.length + 1);
                requestAnimationFrame(() => {
                  const box = winner.current?.querySelector(".winnerList");
                  if (box) box.scrollTop = box.scrollHeight;
                });
              }}
            >
              Revelar {tickets[displayed.length].rank}º lugar
            </button>
          )}
          <small>
            {result.count} na apuração ·{" "}
            {new Date(result.at).toLocaleString("pt-BR", {
              timeZone: "America/Sao_Paulo",
            })}{" "}
            (Brasília)
          </small>
        </div>
      )}
      <button
        className="row rosterButton"
        disabled={busy}
        onClick={() => load()}
      >
        <UsersRound size={18} />
        {busy ? (
          <Loader size="inline" label="Consultando inscritos" />
        ) : people ? (
          "Atualizar inscritos"
        ) : g ? (
          "Ver inscritos e sorteio"
        ) : (
          "Ver inscritos"
        )}
      </button>
      {error && <p role="alert">{error}</p>}
      {people && (
        <>
          <b>
            {people.length} com número {g && " · " + eligible + " no sorteio"}
          </b>
          {!!people.length && (
            <>
              <input
                type="search"
                aria-label="Buscar inscrito"
                placeholder="Buscar por número ou apelido"
                value={filter}
                onChange={(e) => search(e.target.value)}
              />
              <div className="roster">
                {visible?.map((p) => (
                  <div key={p.ticket}>
                    <b>{ticketLabel(p.ticket)}</b>
                    <span>{p.name}</span>
                    {won.has(p.ticket) ? (
                      <Trophy aria-label="Sorteado" size={18} />
                    ) : g && !p.eligible ? (
                      <small>Só cupom</small>
                    ) : null}
                  </div>
                ))}
                {!visible?.length && <p>Nenhum resultado.</p>}
              </div>
            </>
          )}
          {g && !result && (
            <>
              <p>
                {!closed
                  ? "Após o encerramento, atualize os inscritos para sortear."
                  : !eligible
                    ? "Aguardando participantes elegíveis."
                    : `Serão contempladas ${Math.min(eligible, g.winnerCount ?? 1)} de ${eligible} inscrições. A busca não altera o resultado. A apuração é definitiva.`}
              </p>
              <button
                className="cta"
                disabled={busy || !eligible || !closed}
                onClick={() => load(true)}
              >
                <Trophy size={18} />
                {g.prizes && eligible
                  ? "Sortear · " +
                    Math.min(eligible, g.winnerCount ?? 1) +
                    "º lugar"
                  : "Apurar sorteio"}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
