// App-Dateien und zuletzt geladene Orte bleiben ohne Netz nutzbar. Kartenkacheln werden nicht gespeichert.
const SHELL = 'shell-14', DATA = 'data-1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'logic.js', 'extra.js', 'fonts/mona-sans.woff2', 'fonts/onest.woff2', 'highlights.js', 'bars.js', 'karte.js', 'nachtleben.js', 'infos.js', 'laden.js', 'orte.js', 'wetter.js', 'data/orte-kapstadt-klinik.json', 'data/orte-kapstadt-apotheke.json', 'data/orte-kapstadt-geld.json', 'data/laden-berlin.json', 'data/laden-kapstadt.json', 'bilder.js', 'data/berlin.json', 'data/kapstadt.json', 'vendor/maplibre-gl.js', 'vendor/maplibre-gl.css', 'manifest.webmanifest', 'icon-192.png',
  'bilder/club-1.webp', 'bilder/club-2.webp', 'bilder/club-3.webp', 'bilder/live-1.webp', 'bilder/live-2.webp', 'bilder/live-3.webp', 'bilder/bar-1.webp', 'bilder/bar-2.webp', 'bilder/bar-3.webp', 'bilder/cocktail-1.webp', 'bilder/cocktail-2.webp', 'bilder/cocktail-3.webp', 'bilder/kneipe-1.webp', 'bilder/kneipe-2.webp', 'bilder/kneipe-3.webp', 'bilder/garten-1.webp', 'bilder/garten-2.webp', 'bilder/garten-3.webp', 'bilder/dach-1.webp', 'bilder/dach-2.webp', 'bilder/dach-3.webp', 'bilder/natur-1.webp', 'bilder/natur-2.webp', 'bilder/strand-1.webp', 'bilder/strand-2.webp', 'bilder/kultur-1.webp', 'bilder/kultur-2.webp', 'bilder/geschichte-1.webp', 'bilder/geschichte-2.webp', 'bilder/mehr-1.webp', 'bilder/mehr-2.webp', 'bilder/laden-1.webp', 'bilder/laden-2.webp', 'bilder/essen-1.webp', 'bilder/essen-2.webp', 'bilder/cafe-1.webp', 'bilder/cafe-2.webp', 'bilder/kino-1.webp', 'bilder/theater-1.webp', 'bilder/hotel-1.webp', 'bilder/geld-1.webp', 'bilder/apotheke-1.webp', 'bilder/klinik-1.webp', 'bilder/tanken-1.webp', 'bilder/parken-1.webp', 'bilder/taxi-1.webp'];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== SHELL && n !== DATA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
async function trim(c, max) { const k = await c.keys(); for (const r of k.slice(0, Math.max(0, k.length - max))) await c.delete(r); }
async function netFirst(req, name) {
  const c = await caches.open(name);
  try { const r = await fetch(req); if (r.ok) { await c.put(req, r.clone()); if (name === DATA) await trim(c, 400); } return r; }
  catch (err) { const hit = await c.match(req, { ignoreSearch: name === SHELL }); if (hit) return hit; throw err; }
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin) e.respondWith(netFirst(e.request, SHELL));
  else if (/\.wikipedia\.org$|^photon\.komoot\.io$|^api\.open-meteo\.com$/.test(u.hostname)) e.respondWith(netFirst(e.request, DATA));
});
