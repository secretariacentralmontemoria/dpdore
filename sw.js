/* =====================================================================
   DPDORE — Service worker (aplicação instalável e utilizável sem rede)
   - Pré-carrega os ficheiros da aplicação na instalação.
   - Ficheiros do próprio site: «stale-while-revalidate» (abre logo da cache
     e actualiza em segundo plano).
   - Tipos de letra externos (Google Fonts): guardados à medida que são usados.
   - Os dados dos utilizadores NÃO passam por aqui: ficam no navegador
     (IndexedDB / localStorage) e nas cópias de segurança.
   Para publicar uma nova versão, altere VERSION.
   ===================================================================== */
'use strict';

const VERSION = 'dpdore-v10.1.0';
const CACHE = `${VERSION}-app`;
const FONTS = `${VERSION}-fonts`;

const CORE = [
  './', 'index.html', 'manifest.webmanifest',
  'css/styles.css',
  'js/vendor/chart.min.js', 'js/vendor/xlsx.full.min.js', 'js/vendor/jszip.min.js', 'js/vendor/pptxgen.min.js',
  'js/data/seed.js', 'js/app.js', 'js/modules/implementacao.js', 'js/pwa.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('dpdore-') && ![CACHE, FONTS].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/** Responde com a cache e actualiza-a em segundo plano. */
const staleWhileRevalidate = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreSearch: true });
  const network = fetch(request).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) cache.put(request, res.clone());
    return res;
  }).catch(() => null);
  return cached || (await network) || (request.mode === 'navigate' ? cache.match('index.html') : Response.error());
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(request, CACHE));
  } else if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    event.respondWith(staleWhileRevalidate(request, FONTS));
  }
});
