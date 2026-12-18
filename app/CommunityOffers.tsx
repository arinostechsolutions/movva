"use client";
import { DateField } from "./Calendar";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { publicOrigin } from "../lib/public-links";
import { api, type Data } from "../lib/shared";
export function CommunityOffers({
  data,
  refresh,
  login,
}: {
  data: Data;
  refresh: () => Promise<unknown>;
  login: () => void;
}) {
  const [notice, say] = useState("");
  if (!data.offers?.length) return null;
  return (
    <section>
      <h2>Benefícios da comunidade</h2>
      <p>Mostre a oferta no balcão. Um uso por conta.</p>
      {data.offers.map((o) => (
        <article className="panel" key={o.id}>
          <strong>
            {o.store} · {o.city}
          </strong>
          <p>{o.benefit}</p>
          <p>Até {o.until.split("-").reverse().join("/")}</p>
          <button
            className="moreRadar"
            disabled={o.redeemed}
            onClick={async () => {
              if (!data.profile) return login();
              if (
                !confirm(
                  "O comércio aceitou o benefício? Confirme apenas no balcão. O uso é único.",
                )
              )
                return;
              try {
                await api("offerUse", { id: o.id });
                say("Uso registrado em " + o.store);
                await refresh();
              } catch (e) {
                say((e as Error).message);
              }
            }}
          >
            {o.redeemed
              ? "Benefício usado"
              : data.profile
                ? "Confirmar uso no balcão"
                : "Entrar para usar"}
          </button>
        </article>
      ))}
      <p role="status">{notice}</p>
    </section>
  );
}
export function OfferAdmin({
  data,
  id,
  refresh,
}: {
  data: Data;
  id: string;
  refresh: () => Promise<unknown>;
}) {
  const [notice, say] = useState("");
  const item = data.offers?.find((o) => o.request_id === id);
  async function save(action: string, b: object) {
    try {
      await api(action, b);
      await refresh();
      say("Atualizado.");
    } catch (e) {
      say((e as Error).message);
    }
  }
  return (
    <details>
      <summary>
        {item
          ? "Benefício da comunidade · " + item.uses + " usos"
          : "Publicar benefício gratuito sem exclusividade"}
      </summary>
      {item ? (
        <>
          <p>
            {item.benefit} · até {item.until.split("-").reverse().join("/")}
          </p>
          <QRCodeSVG
            value={publicOrigin + "/?clube=1"}
            size={156}
            marginSize={4}
          />
          <p>QR do Clube para o balcão</p>
          <button
            type="button"
            onClick={() =>
              confirm("Encerrar a oferta de " + item.store + "?") &&
              save("offerStop", { id: item.id })
            }
          >
            Encerrar oferta
          </button>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void save("offerPublish", {
              id,
              benefit: f.get("benefit"),
              until: f.get("until"),
              agreed: f.has("agreed"),
            });
          }}
        >
          <label>
            Oferta pública e condições
            <input required minLength={5} maxLength={200} name="benefit" />
          </label>
          <DateField name="until" label="Validade" min={data.day} required />
          <label>
            <input type="checkbox" required name="agreed" /> O comércio
            autorizou publicar nome, cidade e oferta no Clube. Sem desafio
            patrocinado ou exclusividade.
          </label>
          <button>Publicar no Clube</button>
        </form>
      )}
      <p role="status">{notice}</p>
    </details>
  );
}
