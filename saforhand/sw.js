/* Så för hand — offline efter första besöket. */
const CACHE = 'kotten-saforhand-v7';
const ASSETS = [
  "index.html", "app.js", "kotten.js", "kotten/hej-utan.svg", "sma-ljud.js", "larare.html",
  "manifest.webmanifest", "icon-180.png",
  "ljud/lines.js", "ljud/rosten.js"
].concat(Array.from({ length: 29 }, (_, i) => 'ljud/saforhand-' + String(i + 1).padStart(2, '0') + '.mp3'));
self.addEventListener('install', (e) => {
  /* cache: 'reload' – never fill a new version from the browser's HTTP cache */
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Network first, the cache when offline: a returning visitor gets a new version (new voice files)
   on the first visit after an update, not one visit later. */
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(e.request).then((hit) => hit || caches.match('index.html')))
  );
});
