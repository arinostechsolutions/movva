// No celular, a entrada do site abre o app em "/m", com as mesmas telas do iPhone.
// Convites de amigo e de embaixador também abrem lá. Comunidade e desafio também abrem lá. Prova e ?web=1 continuam no site.
// O app do iPhone também abre páginas do site numa janela interna, que não pode ser desviada:
// ela se identifica por não ter "Safari" no navegador nem estar instalada na tela inicial.
function openPhoneApp() {
  try {
    const ua = navigator.userAgent, phone = /iPhone|iPod/.test(ua) || (/Android/.test(ua) && /Mobile/.test(ua));
    if (location.pathname !== "/" || !phone || /bot|crawl|spider|lighthouse/i.test(ua) || self !== top) return;
    const installed = (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (/iPhone|iPod/.test(ua) && !installed && !/Safari\/|Instagram|FBAN|FBAV|musical_ly|Bytedance|TikTok|Barcelona|LinkedInApp|Twitter|Pinterest|Snapchat|WhatsApp/.test(ua)) return;
    const query = new URLSearchParams(location.search), club = query.get("equipe"), goal = query.get("desafio");
    if ((club || goal) && !query.has("web")) return location.replace("/m?" + (club ? "comunidade=" + encodeURIComponent(club) : "desafio=" + encodeURIComponent(goal || "")) + location.hash);
    const own = [...new URLSearchParams(location.search).keys()].some((k) => !/^(utm_\w+|fbclid|gclid|igsh|igshid|ttclid|gad_\w+|gbraid|wbraid|_t|_r|entrar|amigo|convite)$/.test(k));
    if (!own) location.replace("/m" + location.search);
  } catch {}
}
export const phoneApp = `(${openPhoneApp})()`;
