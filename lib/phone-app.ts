// No celular, a entrada do site abre o app em "/m", com as mesmas telas do iPhone.
// Convites de amigo e de embaixador também abrem lá. Links com destino próprio (prova, equipe, desafio) e ?web=1 continuam no site.
// O app do iPhone também abre páginas do site numa janela interna, que não pode ser desviada:
// ela se identifica por não ter "Safari" no navegador nem estar instalada na tela inicial.
function openPhoneApp() {
  try {
    const ua = navigator.userAgent, phone = /iPhone|iPod/.test(ua) || (/Android/.test(ua) && /Mobile/.test(ua));
    if (location.pathname !== "/" || !phone || /bot|crawl|spider|lighthouse/i.test(ua) || self !== top) return;
    const installed = (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (/iPhone|iPod/.test(ua) && !installed && !/Safari\/|Instagram|FBAN|FBAV/.test(ua)) return;
    const own = [...new URLSearchParams(location.search).keys()].some((k) => !/^(utm_\w+|fbclid|gclid|igsh|igshid|ttclid|entrar|amigo|convite)$/.test(k));
    if (!own) location.replace("/m" + location.search);
  } catch {}
}
export const phoneApp = `(${openPhoneApp})()`;
