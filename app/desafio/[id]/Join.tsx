"use client";
import { useEffect } from "react";
import { api } from "../../../lib/shared";
import { channel } from "../../../lib/channels";
import { linkVia, saveLink } from "../../link-intent";

// "Participar" on a shared link: one tap goes straight to the sign-up of this challenge.
export default function Join({
  id,
  sponsored,
}: {
  id: string;
  sponsored: boolean;
}) {
  const via = () => channel(new URLSearchParams(location.search).get("via"));
  // Link previews (WhatsApp, Instagram) do not run scripts, so they are not counted.
  useEffect(() => {
    if (linkVia(id)) return;
    saveLink({ id, via: via() });
    if (sponsored) api("linkVisit", { id, via: via() }).catch(() => {});
  }, [id, sponsored]);
  function join() {
    saveLink({ id, via: linkVia(id) ?? via(), join: true });
    if (sponsored)
      fetch("/api/movva", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "linkTap", id, via: linkVia(id) }),
        keepalive: true,
      }).catch(() => {});
  }
  return (
    <a
      className="cta"
      href={"/?desafio=" + encodeURIComponent(id)}
      onClick={join}
    >
      Participar grátis
    </a>
  );
}
