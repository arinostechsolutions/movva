"use client";
// Share a challenge: link (WhatsApp, etc.) or a 9:16 image for Stories.
// The Stories image is prepared on the first tap and shared on the second,
// because mobile browsers only allow sharing right after a tap.
import { useState } from "react";
import { Share2, ImageDown } from "lucide-react";

export default function ShareChallenge({
  id,
  title,
}: {
  id: string;
  title: string;
}) {
  const [file, setFile] = useState<File>(),
    [busy, wait] = useState(false),
    [note, say] = useState("");
  // Read on click: location does not exist during server rendering.
  const link = () => location.origin + "/desafio/" + encodeURIComponent(id);
  const text = title + " · desafio grátis na MOVVA";
  async function copy(message: string) {
    try {
      await navigator.clipboard.writeText(link());
      say(message);
    } catch {
      say(link());
    }
  }
  async function shareLink() {
    say("");
    if (navigator.share)
      return navigator.share({ title, text, url: link() }).catch(() => {});
    copy("Link copiado.");
  }
  async function story() {
    say("");
    if (!file) {
      wait(true);
      try {
        const r = await fetch("/desafio/" + encodeURIComponent(id) + "/story");
        if (!r.ok) throw Error();
        setFile(
          new File([await r.blob()], "desafio-movva.png", {
            type: "image/png",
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
    await copy("Link copiado: cole no adesivo de link do story.");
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
      <button type="button" className="counter" data-metric="share" onClick={shareLink}>
        <Share2 />
        Compartilhar
      </button>
      <button type="button" className="counter" disabled={busy} data-metric="story" onClick={story}>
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
