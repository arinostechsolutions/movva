"use client";
import { useEffect, useState } from "react";

// Dentro do app, a janela já tem o botão de fechar. Fora dele, o link leva à MOVVA.
export function insideApp() {
  const ua = navigator.userAgent;
  return self !== top || (/iPhone|iPod/.test(ua) && !/Safari\/|CriOS|FxiOS|Instagram|FBAN|FBAV/.test(ua));
}
export default function OpenApp() {
  const [inside, know] = useState(true);
  useEffect(() => know(insideApp()), []);
  return inside ? null : <a href="/">Abrir a MOVVA</a>;
}
