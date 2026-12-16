import { DateField } from "../Calendar";
import { useState, FormEvent } from "react";
import { Data, api } from "../../lib/shared";
import { uniqueComments, topics, overview, tally } from "../../lib/feedback";
import { parseAgent, feedbackDraft, AgentFeedback } from "../../lib/agent";
type Props = { data: Data; reload: () => Promise<void> };
export default function FeedbackEditor({ data, reload }: Props) {
  const [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [raw, write] = useState(""),
    [rows, edit] = useState<number[][]>([]),
    [flags, flag] = useState<number[]>([]);
  const [assisted, setAssisted] = useState(false);
  const lines = uniqueComments(raw);
  function clear() {
    setAssisted(false);
    edit([]);
    flag([]);
    say("");
  }
  async function run(fn: () => Promise<void>) {
    wait(true);
    say("");
    try {
      await fn();
    } catch (err: any) {
      say(err.message);
    } finally {
      wait(false);
    }
  }
  const [selected, pick] = useState("");
  const races = data.events.filter((e) => e.kind === "Prova" && e.organizer);
  const race = races.find((e) => e.id === selected);
  const [batches, setBatches] = useState<AgentFeedback[]>([]),
    [imported, setImported] = useState<AgentFeedback | null>(null),
    [loads, count] = useState(0);
  function load(f: AgentFeedback) {
    const low = (s: string) => s.trim().toLowerCase();
    const same = races.filter((e) => low(e.organizer) === low(f.organizer));
    const match =
      same.find((e) => low(e.title) === low(f.event_title)) ||
      same[0] ||
      races.find((e) => low(e.title) === low(f.event_title));
    if (!match)
      return say(
        "Nenhuma prova com a organizadora " +
          f.organizer +
          ". Cadastre a prova com organizadora antes.",
      );
    const d = feedbackDraft(f);
    pick(match.id);
    write(d.raw);
    edit(d.rows);
    flag([]);
    setAssisted(true);
    setImported(f);
    count(loads + 1);
    say(
      f.flagged.length
        ? f.flagged.length +
            " comentário(s) com acusações ficaram fora do lote. Confira em fontes independentes."
        : "Lote carregado. Revise antes de publicar.",
    );
  }
  function publish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    run(async () => {
      await api("publishFeedback", {
        ...Object.fromEntries(new FormData(form)),
        event: selected,
        organizer: race?.organizer,
        rows,
        raw,
        reviewed: true,
        ai_assisted: assisted,
      });
      form.reset();
      clear();
      write("");
      pick("");
      await reload();
      say("Resumo publicado.");
    });
  }
  return (
    <section>
      <h2>Opiniões sobre as provas</h2>
      <p>
        Escolha uma prova já cadastrada com organizadora. O histórico aparece em
        todas as provas com o mesmo nome de organizadora. Confira se a empresa é
        a mesma.
      </p>
      <form className="panel" onSubmit={publish}>
        <fieldset
          disabled={busy}
          style={{ border: 0, padding: 0, minWidth: 0 }}
        >
          <details>
            <summary>Importar do agente</summary>
            <label>
              JSON gerado pelo agente de eventos
              <textarea
                rows={4}
                onChange={(e) => {
                  try {
                    const out = parseAgent(e.target.value);
                    setBatches(out.feedback);
                    say(out.feedback.length + " lote(s) de opiniões.");
                  } catch {
                    setBatches([]);
                    say(e.target.value ? "JSON inválido." : "");
                  }
                }}
              />
            </label>
            {batches.map((f, i) => (
              <button type="button" key={i} onClick={() => load(f)}>
                {f.edition || f.event_title} · {f.organizer} ·{" "}
                {f.comments.length} comentários
              </button>
            ))}
          </details>
          <label>
            Prova na agenda
            <select
              required
              value={selected}
              onChange={(e) => {
                pick(e.target.value);
                setImported(null);
                write("");
                clear();
              }}
            >
              <option value="">Selecione a prova</option>
              {races.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title} · {e.organizer}
                </option>
              ))}
            </select>
          </label>
          {race && (
            <div key={selected + loads}>
              <label>
                Edição comentada
                <input
                  required
                  name="edition"
                  maxLength={100}
                  minLength={2}
                  defaultValue={imported?.edition || race.title}
                />
              </label>
              <DateField
                label="Data da edição passada"
                required
                max={data.day}
                name="day"
                defaultValue={imported?.day}
              />
              <label>
                Link da postagem pública
                <input
                  type="url"
                  required
                  pattern="https://.+"
                  name="url"
                  maxLength={900}
                  defaultValue={imported?.url}
                />
              </label>
              <label>
                Comentários sem nomes ou contatos, um por linha
                <textarea
                  rows={6}
                  maxLength={7200}
                  value={raw}
                  onChange={(e) => {
                    write(e.target.value);
                    clear();
                  }}
                  required
                />
              </label>
              <p>
                {lines.length} linhas distintas. Use 3 a 20 comentários por
                postagem, até 700 caracteres cada. Inclua opiniões favoráveis e
                desfavoráveis. Remova dados pessoais antes de enviar ao Claude.
              </p>
              <button
                disabled={lines.length < 3 || lines.length > 20}
                type="button"
                onClick={() =>
                  run(async () => {
                    const r = await api("analyzeFeedback", { raw });
                    setAssisted(true);
                    edit(r.rows);
                    flag(r.flags);
                  })
                }
              >
                Classificar com Claude
              </button>
              <button
                type="button"
                disabled={lines.length < 3 || lines.length > 20}
                onClick={() => {
                  clear();
                  edit(lines.map(() => []));
                }}
              >
                Classificar manualmente
              </button>
              {rows.length > 0 && (
                <>
                  <p>
                    Revise os temas. Deixe vazios ataques, acusações de crime,
                    boatos e conteúdo sem relação com a prova. Confira casos
                    graves em fontes independentes.
                  </p>
                  {lines.map((line, i) => (
                    <article className="panel" key={i}>
                      <b>
                        {i + 1}. {line}
                      </b>
                      {flags.includes(i + 1) && (
                        <p>Revisão especial · excluído da sugestão</p>
                      )}
                      {rows[i].map((n) => (
                        <button
                          type="button"
                          key={n}
                          onClick={() =>
                            edit(
                              rows.map((r, j) =>
                                i === j ? r.filter((v) => v !== n) : r,
                              ),
                            )
                          }
                        >
                          {topics[Math.abs(n) - 1][n > 0 ? 1 : 2]} ×
                        </button>
                      ))}
                      <select
                        value=""
                        aria-label={"Adicionar tema à linha " + (i + 1)}
                        onChange={(e) => {
                          const n = +e.target.value;
                          if (n)
                            edit(
                              rows.map((r, j) =>
                                i === j ? [...new Set([...r, n])] : r,
                              ),
                            );
                        }}
                      >
                        <option value="">Adicionar tema</option>
                        {topics.map(([label, good, bad], k) => (
                          <optgroup key={label} label={label}>
                            <option value={k + 1}>{good}</option>
                            <option value={-k - 1}>{bad}</option>
                          </optgroup>
                        ))}
                      </select>
                    </article>
                  ))}
                  <h3>Prévia das menções</h3>
                  {overview([
                    {
                      counts: tally(rows),
                      id: "",
                      day: "",
                      edition: "",
                      organizer: "",
                      sample: lines.length,
                      url: null,
                    },
                  ]).map((m) => (
                    <div key={m.code}>
                      {m.total} × {m.text}
                    </div>
                  ))}
                  <label>
                    <input
                      type="checkbox"
                      required
                      key={JSON.stringify(rows)}
                    />{" "}
                    Conferi a fonte, a organizadora e os temas. Somente as
                    contagens e os dados da postagem serão salvos.
                  </label>
                  <button className="cta">Publicar resumo</button>
                </>
              )}
            </div>
          )}
        </fieldset>
      </form>
      {msg && <p role="status">{msg}</p>}
      <details>
        <summary>Postagens publicadas ({data.feedback?.length || 0})</summary>
        {data.feedback?.map((p) => (
          <article key={p.id} className="panel">
            {p.organizer} · {p.edition} · {p.day} · {p.sample} comentários{" "}
            {p.url && (
              <a href={p.url} target="_blank" rel="noreferrer">
                Fonte
              </a>
            )}
            <button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    "Retirar este resumo de todas as provas da organizadora?",
                  )
                )
                  run(async () => {
                    await api("withdrawFeedback", { id: p.id });
                    await reload();
                    say("Resumo retirado.");
                  });
              }}
            >
              Retirar resumo
            </button>
          </article>
        ))}
      </details>
    </section>
  );
}
