"use client";

import { useState } from "react";

const ideas = [
  [
    "Cafeteria",
    "Café da Orla",
    "10% de desconto no café da manhã para quem apresentar o cupom no balcão.",
  ],
  [
    "Moda",
    "Loja Horizonte",
    "Sorteio de dois vales-compras para usar na loja, com um ganhador por vale.",
  ],
  [
    "Academia",
    "Espaço Movimento",
    "Cupom para uma aula experimental e sorteio de uma mensalidade.",
  ],
];

export default function CampaignExample() {
  const [active, select] = useState(0);
  const [, brand, offer] = ideas[active];
  return (
    <section className="pitchIdeas">
      <h2>Como ficaria no seu negócio?</h2>
      <div role="group" aria-label="Exemplos por segmento">
        {ideas.map(([name], i) => (
          <button
            key={name}
            type="button"
            aria-pressed={active === i}
            onClick={() => select(i)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="pitchPreview">
        <small>Exemplo de campanha</small>
        <strong>5 km na orla</strong>
        <div aria-live="polite" aria-atomic="true">
          Patrocinado por <b>{brand}</b>
          <p>{offer}</p>
        </div>
      </div>
    </section>
  );
}
