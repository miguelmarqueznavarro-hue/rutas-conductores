const C = "rutas-v10";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
// Siempre pide al servidor la versión más reciente de la página (salvo las librerías pesadas de lib/);
// si no hay conexión, usa la última copia guardada.
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const fresco = !u.pathname.includes("/lib/");
  e.respondWith(fetch(e.request, fresco ? { cache: "no-store" } : undefined).then(r => {
    const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)); return r;
  }).catch(() => caches.match(e.request)));
});
