import { useEffect, useState } from "react";
import { states } from "../lib/event-place";

// Estado e cidade do cadastro. A lista só é baixada quando o formulário aparece.
export default function HomeFields({ uf = "", city = "" }: { uf?: string; city?: string }) {
  const [state, pick] = useState(uf),
    [town, choose] = useState(city),
    [cities, load] = useState<Record<string, string[]>>();
  useEffect(() => {
    fetch("/cidades.json").then((r) => r.json()).then(load, () => {});
  }, []);
  return (
    <>
      <label>
        Estado
        <select name="uf" required value={state} onChange={(e) => { pick(e.target.value); choose(""); }}>
          <option value="">Escolha o estado</option>
          {Object.entries(states).map(([k, name]) => <option key={k} value={k}>{name}</option>)}
        </select>
      </label>
      <label>
        Cidade
        <select name="homeCity" required disabled={!state} value={town} onChange={(e) => choose(e.target.value)}>
          <option value="">{state && !cities ? "Carregando cidades" : "Escolha a cidade"}</option>
          {(cities?.[state] ?? (town ? [town] : [])).map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <p className="fine">Usamos para mostrar provas perto de você e buscar parcerias na sua cidade.</p>
    </>
  );
}
