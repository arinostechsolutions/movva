import { useEffect, useState } from "react";
import { api } from "../../lib/shared";
import Applications from "./Applications";
type Panel = {
  communities: {id:string;name:string;city:string;founding:boolean;leader:string}[];
  members: {
    code: string;
    name: string;
    email: string;
    published: boolean;
    active: boolean;
    stage: string;
    visits: number;
    registrations: number;
    entries: number;
    redemptions: number;
  }[];
  ideas: { name: string; message: string; created_at: string }[];
};
export default function AmbAdmin() {
  const [data, set] = useState<Panel>(),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  async function remind(code: string, name: string) {
    if (!confirm("Enviar por e-mail um lembrete para " + name + " finalizar o perfil?")) return;
    wait(true);
    try {
      await api("ambRemind", { code });
      say("Lembrete enviado para " + name + ".");
    } catch (error) {
      say((error as Error).message);
    } finally {
      wait(false);
    }
  }
  async function run(email?: string, active = true) {
    wait(true);
    say("");
    try {
      set(await api(email ? "ambActivate" : "ambAdmin", { email, active }));
      if (email)
        say(
          active
            ? "Acesso ativo. O membro pode abrir o espaço pelo perfil e publicar quando quiser."
            : "Acesso suspenso e perfil retirado da lista.",
        );
    } catch (e: any) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    run();
  }, []);
  return (
    <section className="ambAdmin">
      <h2>Embaixadores</h2>
      <Applications refreshMembers={() => run()} />
      <details>
        <summary>Ativação manual de uma conta existente</summary>
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            run(String(new FormData(e.currentTarget).get("email")));
          }}
        >
          <label>
            E-mail de uma conta MOVVA
            <input
              required
              name="email"
              type="email"
              placeholder="E-mail do membro"
            />
          </label>
          <p>
            Confirme o aceite da pessoa antes de ativar. O perfil começa
            privado. Nenhuma mensagem será enviada.
          </p>
          <button disabled={busy} className="cta">
            Ativar embaixador
          </button>
        </form>
      </details>
      {msg && <p role="status">{msg}</p>}
      {data && (
        <>
          <h3>
            {data.members.filter((m) => m.active).length} ativos ·{" "}
            {data.members.filter((m) => m.published).length} públicos
          </h3>
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                textAlign: "left",
                borderSpacing: 14,
                fontSize: 14,
              }}
            >
              <thead>
                <tr>
                  {[
                    "Membro",
                    "Perfil",
                    "Visitas",
                    "Cadastros",
                    "Adesões",
                    "Resgates",
                    "Acesso",
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.members.map((m) => (
                  <tr key={m.code}>
                    <td>
                      {m.name}
                      <br />
                      {m.email}
                    </td>
                    <td>
                      {m.published ? (
                        <a href={"/embaixadores?perfil=" + m.code + "&origem=admin"}>Perfil publicado</a>
                      ) : m.active ? (
                        <>{m.stage}<br/><button disabled={busy} onClick={() => remind(m.code,m.name)}>Enviar lembrete</button></>
                      ) : (
                        "Suspenso"
                      )}
                    </td>
                    <td>{m.visits}</td>
                    <td>{m.registrations}{m.registrations > 0 && <small> · Primeira indicação feita</small>}</td>
                    <td>{m.entries}</td>
                    <td>{m.redemptions}</td>
                    <td>
                      <button
                        disabled={busy}
                        onClick={() => {
                          if (
                            !m.active ||
                            confirm(
                              "Suspender " + m.name + " e ocultar o perfil?",
                            )
                          )
                            run(m.email, !m.active);
                        }}
                      >
                        {m.active ? "Suspender" : "Reativar"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3>MOVVA Comunidades</h3>
          <p>Conceda o selo de Comunidade Fundadora apenas a projetos confirmados.</p>
          {data.communities.map(c=><article key={c.id} className="panel">
            <a href={"/equipes?id="+c.id}>{c.name} · {c.city}</a>
            <span>Responsável · {c.leader}</span>
            <button disabled={busy} onClick={async()=>{
              if(!confirm((c.founding?"Retirar o selo de ":"Conceder o selo a ")+c.name+"?"))return;
              wait(true);say("");
              try{set(await api("ambFounding",{team:c.id,founding:!c.founding}));say("Selo atualizado.")}
              catch(e){say((e as Error).message)}
              finally{wait(false)}
            }}>{c.founding?"Retirar selo":"Conceder selo"}</button>
          </article>)}
          <h3>Ideias de campanhas</h3>
          {!data.ideas.length && (
            <p>As sugestões dos embaixadores aparecerão aqui.</p>
          )}
          {data.ideas.map((i, j) => (
            <article className="panel" key={j}>
              <strong>
                {i.name} · {new Date(i.created_at).toLocaleDateString("pt-BR")}
              </strong>
              <p>{i.message}</p>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
