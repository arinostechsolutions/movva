const name = "movva-v7";
const assets = [
  "/movva.svg?v=5",
  "/movva-loading.svg?v=5",
  "/favicon.svg?v=5",
  "/favicon.ico?v=5",
  "/maskable.png?v=5",
  "/orla.webp",
  "/180.png?v=5",
  "/192.png?v=5",
  "/512.png?v=5",
  "/offline.html",
];
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(name)
      .then(async (c) => {
        await c.addAll(assets);
        await c.add(new Request("/m", { cache: "reload" })).catch(() => {});
      })
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("movva-") && k !== name)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
// No celular, a primeira tentativa às vezes cai com a internet funcionando. Só depois de insistir é falta de conexão.
async function insist(req) {
  for (const wait of [0, 300, 1200]) {
    if (wait) await new Promise((done) => setTimeout(done, wait));
    try {
      return await fetch(req.url, { credentials: "same-origin", redirect: "manual", cache: wait ? "reload" : "default" });
    } catch {}
  }
  throw new Error("sem conexão");
}
self.addEventListener("fetch", (event) => {
  const req = event.request,
    u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== location.origin) return;
  // O app do celular guarda a última página para abrir sem internet, como no iPhone.
  if (req.mode === "navigate" && (u.pathname === "/m" || u.pathname === "/m/"))
    event.respondWith(
      insist(req)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            // Guardar a cópia não pode atrapalhar a abertura.
            event.waitUntil(caches.open(name).then((c) => c.put("/m", copy)).catch(() => {}));
          }
          return response;
        })
        .catch(async () => (await caches.match("/m")) || caches.match("/offline.html")),
    );
  else if (req.mode === "navigate")
    event.respondWith(insist(req).catch(() => caches.match("/offline.html")));
  else if (
    assets.includes(u.pathname + u.search) ||
    u.pathname.startsWith("/m/a/") ||
    u.pathname.startsWith("/clima/") ||
    u.pathname.startsWith("/_next/static/")
  )
    event.respondWith(
      caches.open(name).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const response = await fetch(req);
        if (response.ok) await c.put(req, response.clone());
        return response;
      }),
    );
});
