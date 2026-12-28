// App-Dateien und zuletzt geladene Orte bleiben ohne Netz nutzbar. Kartenkacheln werden nicht gespeichert.
const SHELL = 'shell-6', DATA = 'data-1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'logic.js', 'extra.js', 'fonts/mona-sans.woff2', 'fonts/onest.woff2', 'highlights.js', 'bars.js', 'karte.js', 'nachtleben.js', 'data/berlin.json', 'data/kapstadt.json', 'vendor/maplibre-gl.js', 'vendor/maplibre-gl.css', 'manifest.webmanifest', 'icon-192.png'];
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
  else if (/\.wikipedia\.org$|^photon\.komoot\.io$/.test(u.hostname)) e.respondWith(netFirst(e.request, DATA));
});
