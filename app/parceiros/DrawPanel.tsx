import { DateField } from "../Calendar";
import Loader from "../Loader";
import { useState, useRef } from "react";
import { Trophy, UsersRound } from "lucide-react";
import {
  api,
  Slot,
  Participant,
  Result,
  ticketsOf,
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
  const [quantity, setQuantity] = useState(String(g?.winnerCount ?? 1));
  const [coupon, toggle] = useState(slot ? !!slot.benefit : !!benefit);
  const [enabled, set] = useState(!!g);
  return (
    <div className="drawFields">
      <b>Benefícios da campanha</b>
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
      <label className="row">
        <input
          type="checkbox"
          name="prizeEnabled"
          checked={enabled}
          onChange={(e) => set(e.target.checked)}
        />
        Sorteio
      </label>
      {!enabled && !coupon && <span>Escolha pelo menos um benefício.</span>}
      {enabled && (
        <>
          <div className="quantity">
            <label htmlFor="winnerCount">Quantidade de ganhadores</label>
            <div>
              <button
                type="button"
                aria-label="Diminuir quantidade"
                disabled={+quantity <= 1}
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
                min={1}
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
                  aria-pressed={+quantity === n}
                  onClick={() => setQuantity(String(n))}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <label>
            Prêmio por ganhador
            <input
              name="prize"
              required
              minLength={3}
              maxLength={120}
              defaultValue={g?.prize}
              placeholder="Ex. Kit de corrida"
            />
          </label>
          <p>
            Use apenas com autorização prévia e regulamento compatível. A partir
            do primeiro prêmio da Federal, a apuração segue os números elegíveis
            em ordem crescente, voltando ao início após 99999. Cada conta pode
            ganhar uma vez. Se faltarem inscritos, todos os elegíveis ganham.
          </p>
          <label>
            Certificado de autorização SPA/MF
            <input name="certificate" required defaultValue={g?.certificate} />
          </label>
          <label>
            Link público do regulamento
            <input
              type="url"
              name="rules"
              required
              placeholder="https://"
              defaultValue={g?.rules}
            />
          </label>
          <DateField
            time
            label="Encerramento das inscrições no sorteio (Brasília)"
            name="deadline"
            required
            defaultValue={g?.deadline}
          />
          <DateField
            label="Dia da extração da Loteria Federal"
            name="extraction"
            required
            defaultValue={g?.extraction}
          />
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
  const winner = useRef<HTMLDivElement>(null);
  const { id, giveaway: g } = slot;
  async function load(draw = false) {
    wait(true);
    say("");
    try {
      if (draw) {
        save(await api("merchantDraw", { id }));
        requestAnimationFrame(() =>
          winner.current?.scrollIntoView({ block: "center" }),
        );
      }
      const data = await api("merchantRoster", { id });
      list(data.people);
      save(data.outcome);
    } catch (e: any) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  const tickets = result ? ticketsOf(result) : [];
  const won = new Set(tickets);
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
            {tickets.map((n) => (
              <div key={n}>
                <strong>{ticketLabel(n)}</strong>{" "}
                <b>{aliases.get(n) ?? slot.winners?.[n]}</b>
              </div>
            ))}
          </div>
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
                {!slot.federal
                  ? "Aguardando o registro da extração pela equipe MOVVA."
                  : !eligible
                    ? "Aguardando participantes elegíveis."
                    : `Serão contempladas ${Math.min(eligible, g.winnerCount ?? 1)} de ${eligible} inscrições. A busca não altera o resultado. A apuração é definitiva.`}
              </p>
              <button
                className="cta"
                disabled={busy || !eligible || !slot.federal}
                onClick={() => load(true)}
              >
                <Trophy size={18} />
                Apurar sorteio
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
