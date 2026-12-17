import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { api } from "../lib/shared";
import "./ambassador-strip.css";

type Highlight = { code: string; name: string; photo: string };

export default function AmbassadorStrip() {
  const [people, setPeople] = useState<Highlight[]>([]);
  useEffect(() => {
    let active = true;
    api("ambSpotlight")
      .then(result => { if (active) setPeople(result.people); })
      .catch(() => {}); // A agenda continua disponível sem os destaques.
    return () => { active = false; };
  }, []);
  if (!people.length) return null;
  return (
    <section className="ambStrip" aria-label="Embaixadores MOVVA">
      <a href="/embaixadores">
        <h2>Quem movimenta a região</h2>
        <span>Ver todos <ArrowUpRight size={16} /></span>
      </a>
      <div>
        {people.map(p => (
          <a key={p.code} href={"/embaixadores?perfil=" + p.code + "&origem=radar"} aria-label={"Ver perfil de " + p.name}>
            <span>{p.photo ? <img loading="lazy" src={p.photo} alt="" /> : p.name[0]}</span>
            <strong>{p.name.split(" ")[0]}</strong>
          </a>
        ))}
      </div>
    </section>
  );
}
