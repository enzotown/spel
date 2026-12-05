/* Vrid rätt – offline-cache.
 *
 * index.html och app.js hämtas alltid från nätet först (network-first), så en
 * ny version av spelet når en iPad som redan spelat. Resten (ljud, ikoner)
 * serveras från cachen och fungerar utan nät.
 */
const CACHE = 'kotten-vridratt-v11';
const ASSETS = ["index.html", "app.js", "kotten.js", "kotten/hej-utan.svg", "sma-ljud.js", "larare.html",
  "manifest.webmanifest", "icon-180.png", "icon-512.png",
  "ljud/lines.js", "ljud/rosten.js",
  "ljud/vridratt-01.mp3", "ljud/vridratt-02.mp3", "ljud/vridratt-03.mp3", "ljud/vridratt-04.mp3",
  "ljud/vridratt-05.mp3", "ljud/vridratt-06.mp3", "ljud/vridratt-07.mp3", "ljud/vridratt-08.mp3"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function arFarsk(url) {
  return /\.(html|js|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  if (arFarsk(url)) {
    e.respondWith(
      fetch(e.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(e.request).then((hit) => hit || caches.match('index.html')))
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      }
      return res;
    }))
  );
});
