import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Territory } from "../../lib/territory";
import polygon from "../../lib/araruama.json";
import { api } from "../../lib/shared";
import "./mapoffice.css";

type Place = Territory["places"][number];
const actions = [
  "Identificado",
  "Validar",
  "Proposta",
  "Em conversa",
  "Arquivado",
];
const ideas: Record<string, string> = {
  Café: "Teste um café pós-treino com resgate no balcão.",
  Padaria: "Proponha um combo de café da manhã após o treino.",
  Restaurante: "Teste um benefício no almoço após a prova.",
  Farmácia: "Proponha uma ação de proteção solar na orla.",
  Academia: "Teste uma aula experimental para quem participar do desafio.",
  Moda: "Proponha um cupom de vestuário esportivo.",
  Ciclismo: "Sugira uma revisão básica antes do próximo pedal.",
  Hospedagem: "Verifique a possibilidade de saída tardia em dias de prova.",
};
function icon(hq = false) {
  return L.divIcon({
    className: "",
    html: hq ? '<div class="movvaPin">M</div>' : "",
    iconSize: [34, 34],
  });
}
export default function MapOffice({ back }: { back: () => void }) {
  const canvas = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null),
    layer = useRef<L.LayerGroup | null>(null);
  const [data, set] = useState<Territory>(),
    [id, pick] = useState(""),
    [query, search] = useState(""),
    [category, filter] = useState(""),
    [status, stage] = useState(""),
    [mode, tool] = useState(""),
    [pin, locate] = useState<L.LatLng>(),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const boundary = useMemo(
    () =>
      L.polygon(
        polygon[0].map(([x, y]) => [y, x] as L.LatLngTuple),
        { color: "#4c6191", weight: 2, fillOpacity: 0.035, interactive: false },
      ),
    [],
  );
  async function load(input?: object) {
    wait(true);
    try {
      const t: Territory = await api(
        input ? "territoryEdit" : "territory",
        input,
      );
      set(t);
      say(input ? "Alteração salva." : "");
      tool("");
      locate(undefined);
      if (input && mode === "place") {
        filter("");
        stage("");
        search("");
        pick(
          t.places.find((p) => p.lat === pin?.lat && p.lng === pin?.lng)?.id ||
            "",
        );
      }
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    const m = L.map(canvas.current!, {
      minZoom: 9,
      maxZoom: 18,
      scrollWheelZoom: false,
      preferCanvas: true,
      zoomSnap: 0.25,
    }).fitBounds(boundary.getBounds(), { padding: [14, 14] });
    map.current = m;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · IBGE',
      maxZoom: 19,
    })
      .addTo(m)
      .on("tileerror", () =>
        say(
          "Fundo cartográfico indisponível. Pontos e limites continuam acessíveis.",
        ),
      );
    boundary.addTo(m);
    layer.current = L.layerGroup().addTo(m);
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(canvas.current!);
    void load();
    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
    };
  }, [boundary]);
  useEffect(() => {
    const m = map.current!;
    if (!mode) return;
    function click(e: L.LeafletMouseEvent) {
      locate(e.latlng);
      say("");
    }
    m.on("click", click);
    return () => {
      m.off("click", click);
    };
  }, [mode]);
  const visible = useMemo(
    () =>
      data?.places
        .filter(
          (p) =>
            (!category || p.category === category) &&
            (!status ? p.stage !== "Arquivado" : p.stage === status) &&
            p.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
        )
        .sort(
          (a, b) =>
            Number(!!b.study) - Number(!!a.study) ||
            a.name.localeCompare(b.name),
        ) || [],
    [category, status, query, data],
  );
  const chosen = visible.find((p) => p.id === id);
  function select(p: Place) {
    pick(p.id);
    map.current?.setView([p.lat, p.lng], 16, { animate: false });
  }
  useEffect(() => {
    if (!data) return;
    const group = layer.current!.clearLayers();
    for (const p of visible) {
      const label = document.createElement("span");
      label.textContent = p.name;
      L.circleMarker([p.lat, p.lng], {
        radius: id === p.id ? 11 : 7,
        fillColor:
          id === p.id
            ? "#deff19"
            : p.brand
              ? "#9b5fe9"
              : p.study
                ? "#059767"
                : "#2361ce",
        color: "#fff",
        weight: 2,
        fillOpacity: 1,
        interactive: !mode,
        bubblingMouseEvents: false,
      })
        .bindTooltip(label)
        .on("click", () => select(p))
        .addTo(group);
    }
    L.marker(data.headquarters, {
      icon: icon(true),
      title: "Sede virtual MOVVA",
      interactive: !mode,
    })
      .bindTooltip("Abrir escritório")
      .on("click", back)
      .addTo(group);
    if (pin)
      L.circleMarker(pin, {
        radius: 12,
        color: "#111",
        fillColor: "#ffba3a",
        fillOpacity: 1,
        interactive: false,
      }).addTo(group);
  }, [data, visible, id, mode, pin, back]);
  return (
    <div className="territory">
      <div className="atlasTools">
        <button onClick={() => map.current?.fitBounds(boundary.getBounds())}>
          Município
        </button>
        <button
          disabled={!data}
          onClick={() => map.current?.setView(data!.headquarters, 15)}
        >
          Sede virtual
        </button>
        {["office", "place"].map((k) => (
          <button
            key={k}
            disabled={!data || busy}
            aria-pressed={mode === k}
            onClick={() => {
              tool(mode === k ? "" : k);
              locate(undefined);
              say("");
            }}
          >
            {mode === k
              ? "Cancelar"
              : k === "office"
                ? "Mover sede"
                : "+ Mapear negócio"}
          </button>
        ))}
      </div>
      <p role="status">{msg}</p>
      {mode && (
        <form
          className="atlasTools"
          onSubmit={(e) => {
            e.preventDefault();
            if (pin)
              void load({
                mode,
                pin,
                ...Object.fromEntries(new FormData(e.currentTarget)),
              });
          }}
        >
          <span>
            {pin
              ? pin.lat.toFixed(5) + ", " + pin.lng.toFixed(5)
              : "Toque na posição desejada no mapa."}
          </span>
          {mode === "place" && (
            <>
              <input
                name="name"
                required
                minLength={2}
                maxLength={95}
                placeholder="Nome comercial"
              />
              <input
                name="category"
                required
                maxLength={45}
                minLength={2}
                placeholder="Segmento"
              />
            </>
          )}
          <button disabled={!pin || busy}>Confirmar posição</button>
        </form>
      )}
      <div className="atlasGrid">
        <div>
          <div
            ref={canvas}
            className="cityMap"
            aria-label="Mapa comercial de Araruama"
          />
          <p className="legend">
            <span style={{ color: "#659bff" }}>●</span> Mapeado　
            <span style={{ color: "#17c294" }}>●</span> Com pesquisa　
            <span style={{ color: "#b590fa" }}>●</span> Nome de patrocinador
          </p>
          <p>
            {data?.coverage || 0} setores consultados · OpenFreeMap /
            OpenMapTiles / © OpenStreetMap {data?.date} ·{" "}
            <a href="https://www.openstreetmap.org/copyright">ODbL</a>. Limite
            aproximado do IBGE. Confirme endereço e atividade antes de abordar.
          </p>
        </div>
        <div className="leads">
          <small>{visible.length} pontos · Araruama</small>
          <input
            placeholder="Buscar no mapa"
            aria-label="Buscar no mapa"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div className="atlasTools">
            <select
              aria-label="Segmento"
              value={category}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">Segmentos</option>
              {[...new Set(data?.places.map((p) => p.category))]
                .sort()
                .map((c) => (
                  <option key={c}>{c}</option>
                ))}
            </select>
            <select
              aria-label="Etapa"
              value={status}
              onChange={(e) => stage(e.target.value)}
            >
              <option value="">Em aberto</option>
              {actions.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          {chosen ? (
            <>
              <button onClick={() => pick("")}>← Voltar à lista</button>
              <h3>{chosen.name}</h3>
              <small>{chosen.category}</small>
              <p>
                {chosen.brand
                  ? "Confira o cadastro do patrocinador antes de propor outra campanha."
                  : chosen.study?.evidence ||
                    "Sem pesquisa vinculada. Confira se o negócio continua ativo."}
              </p>
              {chosen.id.startsWith("osm-") ? (
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={
                    "https://www.openstreetmap.org/?mlat=" +
                    chosen.lat +
                    "&mlon=" +
                    chosen.lng +
                    "#map=18/" +
                    chosen.lat +
                    "/" +
                    chosen.lng
                  }
                >
                  Ver ponto no OSM ↗
                </a>
              ) : (
                "Ponto manual"
              )}
              {chosen.study && (
                <p>
                  <a href={chosen.study.url} target="_blank" rel="noreferrer">
                    Fonte da pesquisa ↗
                  </a>{" "}
                  · {chosen.study.gap}
                </p>
              )}
              <h4>Próxima ação</h4>
              <p>
                {chosen.study?.next ||
                  ideas[chosen.category] ||
                  "Verifique a afinidade com os corredores e avalie um benefício de estreia."}
              </p>
              <label>
                Etapa comercial{" "}
                <select
                  disabled={busy}
                  value={chosen.stage}
                  onChange={(e) =>
                    load({
                      mode: "stage",
                      id: chosen.id,
                      stage: e.target.value,
                    })
                  }
                >
                  {actions.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <div className="places">
              {visible.map((p) => (
                <button key={p.id} onClick={() => select(p)}>
                  {p.name}
                  <span>
                    {p.category} ·{" "}
                    {p.brand
                      ? "Conferir parceiro"
                      : p.study
                        ? "Com pesquisa"
                        : p.stage}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <p>
        {data?.paused
          ? "Pesquisa de pontos pausada."
          : "Nas buscas de Araruama, o Claude recebe até três sugestões do mapa. A etapa Validar tem prioridade."}{" "}
        Nenhum contato automático.
      </p>
      <details>
        <summary>
          Pesquisas sem ponto confirmado ({data?.unmapped.length || 0})
        </summary>
        {data?.unmapped.map((p, i) => (
          <p key={i}>
            <a href={p.url} rel="noreferrer" target="_blank">
              {p.title}
            </a>{" "}
            · {p.evidence} · {p.next}
          </p>
        ))}
      </details>
    </div>
  );
}
