import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import type { Partner, Slot } from "../../lib/shared";
import { challengeNames } from "../../lib/challenge-names";
import { DrawFields } from "./DrawPanel";
import "./composer.css";

export default function Composer({
  partner,
  slot,
}: {
  partner: Partner;
  slot?: Slot;
}) {
  const live = slot?.status === "approved";
  const ideas = challengeNames(partner.name);
  const [name, setName] = useState(slot?.title || ideas[0]);
  const [invite, setInvite] = useState(slot?.proposal || "");
  const [image, preview] = useState("");
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image);
    },
    [image],
  );
  return (
    <>
      <div className="campaignPreview" aria-label="Prévia do desafio">
        <img src={image || slot?.banner || "/orla.webp"} alt="" />
        <div>
          <small>PRÉVIA DO DESAFIO</small>
          <h2>{name.trim() || "Seu desafio"}</h2>
          {invite.trim() && <p>{invite}</p>}
          <span>
            Patrocinado por <b>{partner.name}</b>
          </span>
        </div>
      </div>
      {!live && (
        <>
          <label>
            Nome do desafio
            <input
              name="title"
              required
              minLength={3}
              maxLength={90}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div className="brandIdeas">
            <span>
              <Sparkles size={15} /> Escolha uma ideia ou escreva seu próprio
              nome
            </span>
            {ideas.map((idea, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={name === idea}
                onClick={() => setName(idea)}
              >
                {idea}
              </button>
            ))}
          </div>
        </>
      )}
      <label>
        Convite para participar
        <textarea
          name="proposal"
          required
          minLength={8}
          maxLength={300}
          rows={3}
          value={invite}
          onChange={(e) => setInvite(e.target.value)}
          placeholder="Ex. Convide alguém para caminhar 20 minutos na orla esta semana."
        />
      </label>
      <label>
        Banner opcional · 1200 × 460 px · até 8 MB
        <input
          type="file"
          name="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            preview(
              file && file.size <= 8388608 ? URL.createObjectURL(file) : "",
            );
          }}
        />
      </label>
      <DrawFields slot={slot} benefit={partner.benefit} />
    </>
  );
}
