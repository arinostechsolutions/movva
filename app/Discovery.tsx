import { useState } from "react";
import {
  ArrowRight,
  Check,
  UsersRound,
  CalendarDays,
  Flag,
} from "lucide-react";
import { cities, sports, isCity } from "../lib/shared";

export type Preferences = { city: string; activities: string[] };
const key = "movva:discovery";
export function readPreferences(): Preferences | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    if (value && isCity(value.city) && Array.isArray(value.activities))
      return {
        city: value.city,
        activities: sports.filter((s) => value.activities.includes(s)),
      };
  } catch {
    /* Storage can be disabled. */
  }
}
export function rememberPreferences(value: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    localStorage.setItem("city", value.city);
    return true;
  } catch {
    return false;
  }
}

export default function Discovery({
  initial,
  save,
  finish,
}: {
  initial: Preferences;
  save: (prefs: Preferences) => void;
  finish: (tab: number) => void;
}) {
  const [city, locate] = useState(initial.city);
  const [activities, pick] = useState(initial.activities);
  const [ready, next] = useState(false);
  return (
    <div className="discovery">
      <span className="over">MOVVA / {ready ? "02" : "01"} de 02</span>
      {ready ? (
        <>
          <h2>Por onde começar?</h2>
          <p>Sua seleção dá prioridade aos eventos que combinam com você.</p>
          {(
            [
              [
                3,
                "startEvents",
                CalendarDays,
                "Encontrar eventos",
                "Veja provas, preços e avaliações.",
              ],
              [
                1,
                "startChallenge",
                Flag,
                "Participar de desafios",
                "Descubra metas, cupons e sorteios.",
              ],
              [
                4,
                "startCommunity",
                UsersRound,
                "Conhecer a comunidade",
                "Encontre equipes e embaixadores.",
              ],
            ] as const
          ).map(([id, metric, Icon, title, copy]) => (
            <button
              className="discoverPath"
              key={id}
              data-metric={metric}
              onClick={() => finish(id)}
            >
              <Icon />
              <span>
                <strong>{title}</strong>
                {copy}
              </span>
              <ArrowRight size={18} />
            </button>
          ))}
          <button className="discoverSkip" onClick={() => finish(0)}>
            Voltar ao Radar
          </button>
        </>
      ) : (
        <>
          <h2>Seu ritmo. Sua região.</h2>
          <p>
            Escolha o que quer ver primeiro. Você pode mudar depois em Perfil.
          </p>
          <label>
            Minha cidade
            <select value={city} onChange={(e) => locate(e.target.value)}>
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>O que te movimenta?</legend>
            {sports.map((s) => (
              <button
                key={s}
                aria-pressed={activities.includes(s)}
                onClick={() =>
                  pick((list) =>
                    list.includes(s)
                      ? list.filter((v) => v !== s)
                      : [...list, s],
                  )
                }
              >
                {activities.includes(s) && <Check size={14} />}
                {s}
              </button>
            ))}
          </fieldset>
          <p>
            Preferências deste dispositivo. Sem seleção, mostramos todas as
            modalidades.
          </p>
          <button
            className="cta"
            onClick={(event) => {
              save({ city, activities });
              next(true);
              event.currentTarget.closest("dialog")?.scrollTo(0, 0);
            }}
          >
            Personalizar Radar <ArrowRight size={18} />
          </button>
          <button
            className="discoverSkip"
            data-metric="skipDiscovery"
            onClick={() => finish(0)}
          >
            Agora não
          </button>
        </>
      )}
    </div>
  );
}
