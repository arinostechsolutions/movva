const name = "movva-v6";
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
      .then((c) => c.addAll(assets))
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
self.addEventListener("fetch", (event) => {
  const req = event.request,
    u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== location.origin) return;
  // O app do celular guarda a última página para abrir sem internet, como no iPhone.
  if (req.mode === "navigate" && (u.pathname === "/m" || u.pathname === "/m/"))
    event.respondWith(
      fetch(req)
        .then(async (response) => {
          if (response.ok) await (await caches.open(name)).put("/m", response.clone());
          return response;
        })
        .catch(async () => (await caches.match("/m")) || caches.match("/offline.html")),
    );
  else if (req.mode === "navigate")
    event.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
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
