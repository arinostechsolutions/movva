"use client";
// Share a challenge: link (WhatsApp, etc.) or a 9:16 image for Stories.
// The Stories image is prepared on the first tap and shared on the second,
// because mobile browsers only allow sharing right after a tap.
import { useState } from "react";
import { Share2, ImageDown, Copy } from "lucide-react";
import type { Channel } from "../lib/channels";

export default function ShareChallenge({
  id,
  title,
  via,
  showLink = false,
}: {
  id: string;
  title: string;
  via?: Channel;
  showLink?: boolean;
}) {
  const [file, setFile] = useState<File>(),
    [busy, wait] = useState(false),
    [note, say] = useState("");
  // Always the public address, even when the app is open on the old Railway one.
  const link = (from: Channel) =>
    (process.env.NEXT_PUBLIC_APP_URL || location.origin)
      .trim()
      .replace(/\/$/, "") +
    "/desafio/" +
    encodeURIComponent(id) +
    "?via=" +
    (via ?? from);
  const text = title + " · desafio grátis na MOVVA";
  async function copy(message: string, from: Channel) {
    try {
      await navigator.clipboard.writeText(link(from));
      say(message);
    } catch {
      say(link(from));
    }
  }
  async function shareLink() {
    say("");
    if (navigator.share)
      return navigator.share({ title, text, url: link("app") }).catch(() => {});
    copy("Link copiado.", "app");
  }
  async function story() {
    say("");
    if (!file) {
      wait(true);
      try {
        const r = await fetch("/desafio/" + encodeURIComponent(id) + "/story");
        if (!r.ok) throw Error();
        setFile(
          new File([await r.blob()], "desafio-movva.jpg", {
            type: "image/jpeg",
          }),
        );
        say("Imagem pronta. Toque de novo para enviar.");
      } catch {
        say("Não foi possível gerar a imagem agora.");
      } finally {
        wait(false);
      }
      return;
    }
    // Copy first: the link goes in the story's link sticker.
    await copy("Link copiado: cole na figurinha de link.", "story");
    if (navigator.canShare?.({ files: [file] }))
      return navigator.share({ files: [file], text }).catch(() => {});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <div className="shareRow">
      <button type="button" className="counter" onClick={shareLink}>
        <Share2 />
        Compartilhar
      </button>
      {showLink && (
        <button
          type="button"
          className="counter"
          onClick={() => copy("Link copiado.", "app")}
        >
          <Copy />
          Copiar link
        </button>
      )}
      <button type="button" className="counter" disabled={busy} onClick={story}>
        <ImageDown />
        {busy
          ? "Gerando…"
          : file
            ? "Enviar para Stories"
            : "Imagem para Stories"}
      </button>
      {note && <p className="fine">{note}</p>}
    </div>
  );
}
