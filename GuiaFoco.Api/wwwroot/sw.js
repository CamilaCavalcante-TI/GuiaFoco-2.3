// GuiaFoco — service worker simples: permite instalar como app e abrir a tela mesmo com internet fraca.
// Os dados (API) sempre vêm do servidor; só os arquivos do site ficam guardados.
const CACHE = "guiafoco-v2-3";
const ARQUIVOS = [
  "celular.html", "css/celular.css", "js/config.js", "js/guiafoco-api.js", "js/jogos.js", "js/celular.js",
  "img/logo-icone.png", "img/mascote.png", "img/logo-guiafoco.png",
  "img/icon-192.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  // Rede primeiro (sempre a versão mais nova); se falhar, usa a cópia guardada.
  e.respondWith(
    fetch(e.request)
      .then((r) => { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); return r; })
      .catch(() => caches.match(e.request))
  );
});
