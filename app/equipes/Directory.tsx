"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight, Plus, UsersRound } from "lucide-react";
import { api } from "../../lib/shared";
import Loader from "../Loader";
import "./teams.css";

export type Team = {
  id: string;
  name: string;
  city: string;
  mine: boolean;
  members: number;
  access: "approval" | "private" | "public";
  leader: string;
  invited: boolean;
  kind: string;
  institution: string;
  founding: boolean;
  approved: boolean | null;
  cover: string;
  photo: string;
};
export function Banner({ team }: { team: Team }) {
  return (
    <div className="teamCover">
      {team.cover && <img loading="lazy" alt="" src={team.cover} />}
      <span>
        {team.photo ? (
          <img loading="lazy" alt="" src={team.photo} />
        ) : (
          <UsersRound />
        )}
      </span>
    </div>
  );
}
export default function Directory() {
  const [data, set] = useState<{
      create: boolean;
      items: Team[];
      more: boolean;
    }>(),
    [page, go] = useState(0),
    [search, find] = useState(""),
    [error, say] = useState("");
  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () => {
        say("");
        api("teamList", { page, search })
          .then((r) => {
            if (live) set(r);
          })
          .catch((e) => {
            if (live) say(e.message);
          });
      },
      search ? 250 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [page, search]);
  return (
    <div className="teams">
      <div className="teamRow">
        <h2>MOVVA Comunidades</h2>
        {data?.create && (
          <a className="teamAdd" href="/equipes?nova">
            <Plus size={17} />
            Criar comunidade
          </a>
        )}
      </div>
      <input
        type="search"
        placeholder="Buscar comunidade, instituição ou cidade"
        aria-label="Buscar comunidade"
        maxLength={80}
        value={search}
        onChange={(e) => {
          find(e.target.value);
          go(0);
        }}
      />
      {error ? (
        <p>{error}</p>
      ) : !data ? (
        <Loader size="section" />
      ) : (
        <>
          <div className="teamGrid">
            {data.items.map((t) => (
              <a key={t.id} className="teamCard" href={"/equipes?id=" + t.id + (t.mine ? "&gestao=1" : "")}>
                <Banner team={t} />
                <section>
                  <div className="teamKicker">
                    {t.mine
                      ? "Você administra"
                      : t.approved
                        ? "Minha comunidade"
                        : t.approved === false
                          ? "Pedido enviado"
                          : t.city}
                  </div>
                  {t.founding && <span className="foundingCommunity">Comunidade Fundadora</span>}
                  <div className="teamRow">
                    <h3>{t.name}</h3>
                    <ArrowUpRight />
                  </div>
                  <small>{[t.kind,t.institution].filter(Boolean).join(" · ")}</small>
                  <p>{t.invited?"Convite recebido":t.access==="private"?"Privada":t.access==="public"?"Pública":"Por aprovação"} · {t.members} {t.members===1?"membro":"membros"}</p>
                  <p>Por {t.leader}</p>
                  {(t.mine || t.approved !== null) && <p>{t.city}</p>}
                </section>
              </a>
            ))}
          </div>
          {!data.items.length && (
            <p>
              {search
                ? "Nenhuma comunidade encontrada."
                : "Ainda não há comunidades cadastradas."}
            </p>
          )}
          <div className="teamRow">
            {page > 0 && <button onClick={() => go(page - 1)}>Anterior</button>}
            {data.more && (
              <button onClick={() => go(page + 1)}>Mais comunidades</button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
