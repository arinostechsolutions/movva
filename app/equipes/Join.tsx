"use client";
import { useEffect, useState } from "react";

// O código do convite fica depois do # e nunca vai para o servidor. Aqui ele segue para o app.
export default function Join({ id, access }: { id: string; access: string }) {
  const [code, setCode] = useState("");
  useEffect(() => {
    const given = new URLSearchParams(location.hash.slice(1)).get("convite") || "";
    if (/^[a-f0-9-]{36}$/i.test(given)) setCode(given);
  }, []);
  const closed = access === "private" && !code;
  const label = closed
    ? "Abrir na MOVVA"
    : access === "private"
      ? "Aceitar convite"
      : access === "approval"
        ? "Pedir para entrar"
        : "Participar grátis";
  return (
    <div className="clubAction">
      <a className="clubJoin" target="_top" href={"/m?comunidade=" + id + (code ? "#convite=" + code : "")}>
        {label}
      </a>
      <p>
        {closed
          ? "Entrada só por convite. Peça o link a quem administra."
          : "Abre no navegador, sem baixar nada. Use sua conta MOVVA ou crie uma."}
      </p>
    </div>
  );
}
