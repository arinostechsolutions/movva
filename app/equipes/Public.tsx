import { CalendarDays, MapPin, UsersRound } from "lucide-react";
import { fmt } from "../../lib/shared";
import Join from "./Join";
import "./public.css";

export type Meeting = {
  id: string;
  starts: string;
  place: string;
  campaign?: string;
  purpose?: string;
  upcoming: boolean;
  cancelled: boolean;
};
export type Community = {
  id: string;
  name: string;
  city: string;
  kind: string;
  institution: string;
  story: string;
  leader: string;
  members: number;
  access: "public" | "private" | "approval";
  founding: boolean;
  ambassador: boolean;
  photo: string;
  cover: string;
  gallery: string[];
  tags: string[];
  meetings: Meeting[];
};

const Brand = () => (
  <a className="clubBrand" href="/">
    <img src="/movva.svg?v=5" alt="MOVVA" height={22} />
  </a>
);

export function Missing() {
  return (
    <main className="clubPage">
      <Brand />
      <section className="clubMissing">
        <h1>Comunidade não encontrada</h1>
        <p>O link pode estar incompleto ou a comunidade não existe mais.</p>
        <a className="clubJoin" href="/m">
          Abrir a MOVVA
        </a>
      </section>
    </main>
  );
}

export default function Public({ t }: { t: Community }) {
  const badges = [
    t.founding && "Comunidade Fundadora",
    t.ambassador && "Embaixador MOVVA",
  ].filter(Boolean);
  return (
    <main className="clubPage">
      <Brand />
      <div>
        <div className="clubCover">
          {t.cover && <img src={t.cover} alt="" />}
          <span className="clubFace">
            {t.photo ? <img src={t.photo} alt="" /> : t.name.trim().slice(0, 1).toUpperCase()}
          </span>
        </div>
        <p className="clubKind">{[t.kind, t.institution].filter(Boolean).join(" · ")}</p>
        <h1>{t.name}</h1>
        <p className="clubFacts">
          <span>
            <MapPin size={16} aria-hidden /> {t.city}
          </span>
          <span>
            <UsersRound size={16} aria-hidden /> {t.members} {t.members === 1 ? "membro" : "membros"}
          </span>
        </p>
        <p className="clubLeader">Por {t.leader}</p>
        {badges.length > 0 && (
          <div className="clubBadges">
            {badges.map((b) => (
              <span key={String(b)}>{b}</span>
            ))}
          </div>
        )}
      </div>
      <p className="clubStory">{t.story}</p>
      {t.tags.length > 0 && (
        <div className="clubTags">
          {t.tags.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
      )}
      {t.gallery.length > 0 && (
        <div className="clubGallery" role="group" aria-label="Fotos da comunidade" tabIndex={0}>
          {t.gallery.map((src, i) => (
            <img key={src} src={src} alt={"Foto da comunidade " + (i + 1)} loading="lazy" />
          ))}
        </div>
      )}
      {t.meetings.length > 0 && (
        <section className="clubMeetings">
          <h2>
            <CalendarDays size={19} aria-hidden /> Próximos encontros
          </h2>
          {t.meetings.map((r) => (
            <div key={r.id + r.starts}>
              <b>
                {fmt(r.starts.slice(0, 10), { weekday: "short", day: "numeric", month: "short" })} ·{" "}
                {r.starts.slice(11, 16)}
              </b>
              {r.campaign && <span>{r.campaign}</span>}
              <span>{r.place}</span>
              {r.purpose && <em>{r.purpose}</em>}
            </div>
          ))}
        </section>
      )}
      <Join id={t.id} access={t.access} />
      <a className="clubReport" href="/contato">
        Denunciar comunidade
      </a>
    </main>
  );
}
