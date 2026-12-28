{
const $ = id => document.getElementById(id);
const API = 'https://en.wikipedia.org/w/api.php', API_DE = 'https://de.wikipedia.org/w/api.php';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

let pos = null;            // echter Standort
let center = null;         // Punkt, um den gesucht wird
let tab = 'near', radius = load('radius', 10000), cat = 'alle';
let near = [], state = 'idle', run = 0, current = null, mapMoved = false;
let saved = load('saved', []);
const info = new Map();    // pageid -> {thumb, file, de, desc (englisch, für die Einordnung), text (deutsch, für die Anzeige)}
const picks = [...HIGHLIGHTS, ...ALL_BARS].map(h => ({ ...h, top: true }));
const capeTown = picks.filter(p => p.city !== 'Berlin');
const pickById = new Map(picks.map(t => [t.id, t]));
let noClubs = false;       // Club-Suche zuletzt fehlgeschlagen?
let own = false;           // wird um den eigenen Standort gesucht?

async function api(base, params) {
  const url = base + '?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', ...params });
  for (let i = 0; ; i++) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
    try {
      const res = await fetch(url, { signal: ctl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      if (j.error) throw new Error(j.error.code);
      return j;
    } catch (e) {
      if (i >= 2) throw e;
      await new Promise(r => setTimeout(r, 1200 * (i + 1)));
    } finally { clearTimeout(timer); }
  }
}

// Clubs an jedem Ort. Der Dienst ist kostenlos und geteilt: ein Versuch pro Gegend, Standort nur auf etwa 1 km genau.
const areas = new Map();
async function clubs(c) {
  const lat = c.lat.toFixed(2), lon = c.lon.toFixed(2), key = lat + ',' + lon;
  if (!areas.has(key)) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}&radius=10&limit=50&osm_tag=amenity:nightclub&lang=de`, { signal: ctl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      areas.set(key, Logic.clubs(await res.json(), ALL_BARS));
    } finally { clearTimeout(timer); }
  }
  return areas.get(key);
}

// Deutsche Kurzbeschreibungen. Fehlen sie, steht dort nur die Rubrik statt englischem Text.
async function german(ids) {
  const byTitle = new Map(ids.map(i => [info.get(i)?.de, i]).filter(x => x[0]));
  if (!byTitle.size) return;
  const j = await api(API_DE, { titles: [...byTitle.keys()].join('|'), prop: 'description' });
  for (const p of j.query?.pages || []) { const d = info.get(byTitle.get(p.title)); if (d) d.text = p.description || ''; }
  draw();
}

async function details(ids) {
  const need = ids.filter(i => i > 0 && !info.has(i));
  for (let i = 0; i < need.length; i += 50) {
    const j = await api(API, { pageids: need.slice(i, i + 50).join('|'), prop: 'description|pageimages|langlinks', piprop: 'thumbnail|name', pithumbsize: '480', pilimit: '50', lllang: 'de', lllimit: '500' });
    for (const p of j.query?.pages || []) info.set(p.pageid, { thumb: p.thumbnail?.source || '', file: p.pageimage || '', de: p.langlinks?.[0]?.title || '', desc: p.description || '' });
    draw();
    german(need.slice(i, i + 50)).catch(() => {});
  }
}

async function search(c) {
  const my = ++run;
  center = c;
  // Handverlesene Ziele stehen sofort da, auch ohne Netz.
  const found = picks.filter(p => Logic.dist(c, p) <= 10000);
  near = found; state = 'loading'; draw(); status('Suche Sehenswertes …');
  noClubs = false;
  const extra = clubs(c).then(l => { if (my === run) { found.push(...l); draw(); } }, () => { if (my === run) noClubs = true; });
  try {
    const j = await api(API, { list: 'geosearch', gscoord: c.lat.toFixed(4) + '|' + c.lon.toFixed(4), gsradius: '10000', gslimit: '500' });
    if (my !== run) return;
    const raw = (j.query?.geosearch || []).map(g => ({ id: g.pageid, en: g.title, name: g.title, lat: g.lat, lon: g.lon }));
    for (let i = 0; i < raw.length; i += 50) {
      const part = raw.slice(i, i + 50);
      await details(part.map(p => p.id));
      if (my !== run) return;
      for (const p of part) {
        if (pickById.has(p.id)) continue;
        const d = info.get(p.id), k = Logic.category(p.en, d?.desc);
        if (k) found.push({ ...p, name: d.de || p.en, cat: k });
      }
      draw();
    }
    await extra;
    if (my !== run) return;
    near = found; state = 'done';
  } catch (e) {
    await extra;
    if (my !== run) return;
    state = 'error';
  }
  draw(); summary();
}

function status(t) { $('status').textContent = t; }
function summary() {
  if (state === 'error') return status('Wikipedia ist gerade nicht erreichbar. Ihr seht nur Clubs und ausgewählte Ziele.');
  if (state !== 'done') return;
  const n = visible().length, where = own ? 'um euch' : 'um diesen Punkt';
  if (tab === 'near') status(`${n} ${n === 1 ? 'Ort' : 'Orte'} im Umkreis von ${radius / 1000} km ${where}` + (noClubs ? '. Weitere Clubs ließen sich gerade nicht laden.' : ''));
}

function locate() {
  if (!navigator.geolocation) return denied('Dieser Browser kann den Standort nicht auslesen.');
  $('locate').disabled = true; status('Standort wird bestimmt …');
  navigator.geolocation.getCurrentPosition(g => {
    $('locate').disabled = false; $('notice').hidden = true;
    pos = { lat: g.coords.latitude, lon: g.coords.longitude };
    store('ok', true); mapMoved = false; $('here').hidden = true;
    own = true; tabTo('near'); search(pos);
  }, e => {
    $('locate').disabled = false;
    if (e.code === 1) { store('ok', false); denied('Der Standort ist für diese App nicht freigegeben.\n\niPhone: Einstellungen, Datenschutz & Sicherheit, Ortungsdienste, „Safari-Websites“ auf „Beim Verwenden“ stellen. Danach die App neu öffnen.\n\nAndroid: In Chrome auf das Symbol links neben der Adresse tippen und den Standort erlauben.\n\nOhne Freigabe könnt ihr die Karte verschieben und „Hier suchen“ tippen.'); }
    else denied('Der Standort ließ sich gerade nicht bestimmen. Versucht es draußen noch einmal, oder verschiebt die Karte und tippt auf „Hier suchen“.');
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 });
}
function denied(t) { status('Kein Standort'); $('notice').textContent = t; $('notice').hidden = false; }

const ref = () => pos || center;
function visible() {
  let a = tab === 'near' ? near.filter(p => Logic.dist(center, p) <= radius) : tab === 'top' ? capeTown : saved;
  if (tab !== 'saved' && cat !== 'alle') a = a.filter(p => p.cat === cat);
  const r = tab === 'near' ? center : ref();
  if (r) a = a.map(p => [Logic.dist(r, p), p]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  return a;
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const catName = id => (Logic.CATS.find(c => c[0] === id) || [])[1] || '';
const safeImg = u => /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(u || '') ? u : '';

function chip(text, on, fn) { const b = el('button', '', text); b.setAttribute('aria-pressed', on); b.onclick = fn; return b; }
function drawFilters() {
  const f = $('filters'), x = f.scrollLeft; f.replaceChildren(); f.hidden = tab === 'saved';
  if (tab === 'near') for (const r of [1000, 3000, 10000]) f.append(chip(r / 1000 + ' km', r === radius, () => { radius = r; store('radius', r); draw(true); summary(); }));
  f.append(chip('Alles', cat === 'alle', () => { cat = 'alle'; draw(true); summary(); }));
  for (const [id, name] of Logic.CATS) f.append(chip(name, cat === id, () => { cat = cat === id ? 'alle' : id; draw(true); summary(); }));
  f.scrollLeft = x;
}

let queued = false, refit = false;
function draw(fit) { refit = refit || !!fit; if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; render(refit); refit = false; }); }
function render(fit) {
  drawFilters();
  $('savedbar').hidden = tab !== 'saved'; $('sharelist').disabled = !saved.length;
  const items = visible(), r = tab === 'near' ? center : ref(), ul = $('list');
  ul.replaceChildren(...items.slice(0, 150).map(p => {
    const li = el('li'), b = el('button'), d = info.get(p.id), src = safeImg(d?.thumb);
    let pic;
    if (src) { pic = el('img', 'pic'); pic.alt = ''; pic.loading = 'lazy'; pic.src = src; pic.onerror = () => { pic.replaceWith(el('span', 'pic ph', p.name[0])); }; }
    else pic = el('span', 'pic ph', p.name[0]);
    const mid = el('span'); mid.append(el('span', 't', p.name), el('span', 's', p.text || (catName(p.cat) + (d?.text ? ' · ' + d.text : ''))));
    b.append(pic, mid, el('span', 'd', r ? Logic.fmt(Logic.dist(r, p)) : ''));
    b.onclick = () => open(p); li.append(b); return li;
  }));
  if (!items.length) {
    const t = tab === 'saved' ? 'Noch nichts gemerkt. Öffnet einen Ort und tippt auf „Merken“.' : tab === 'near' && state === 'loading' ? 'Orte werden geladen …' : tab === 'near' && state === 'done' ? 'Hier ist nichts dabei. Wählt einen größeren Umkreis oder „Alles“.' : tab === 'near' && state === 'error' ? 'Hier steht gerade nichts bereit. Tippt noch einmal auf „Standort“, sobald ihr Netz habt.' : '';
    if (t) { const li = el('li'); li.append(el('p', 'notice', t)); ul.append(li); }
  }
  pins(items, fit);
}

// Karte
const map = L.map('map', { zoomControl: false, attributionControl: true }).setView([-33.98, 18.43], 10);
map.attributionControl.setPrefix('');
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
const layer = L.layerGroup().addTo(map);
function pins(items, fit) {
  layer.clearLayers();
  for (const p of items.slice(0, 150)) L.circleMarker([p.lat, p.lon], { radius: 9, color: '#fff', weight: 2, fillColor: '#c9265f', fillOpacity: 1 }).on('click', () => open(p)).addTo(layer);
  if (pos) L.circleMarker([pos.lat, pos.lon], { radius: 8, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1, interactive: false }).addTo(layer);
  if (!fit) return;
  if (tab === 'near' && center) map.fitBounds(L.latLng(center.lat, center.lon).toBounds(radius * 1.6), { animate: false });
  else if (items.length) map.fitBounds(L.latLngBounds(items.map(p => [p.lat, p.lon])).pad(.1), { animate: false, maxZoom: 14 });
}
map.on('dragend', () => { $('here').hidden = false; });
$('here').onclick = () => { const c = map.getCenter().wrap(); $('here').hidden = true; $('notice').hidden = true; own = false; tabTo('near'); search({ lat: c.lat, lon: c.lng }); };

function tabTo(t) {
  tab = t; cat = 'alle';
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === t));
  if (t !== 'near') details((t === 'top' ? capeTown : saved).map(p => p.id)).catch(() => {});
  if (t === 'top') status('Ausgewählte Ziele in und um Kapstadt'); else if (t === 'saved') status(saved.length === 1 ? '1 gemerkter Ort' : saved.length + ' gemerkte Orte');
  else if (state === 'idle') status('Tippt auf „Standort“, dann seht ihr, was es bei euch gibt.'); else summary();
  draw(true);
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => tabTo(b.dataset.tab));

// Einzelner Ort
const wikiUrl = p => { if (p.src) return p.src; if (Logic.isOsm(p.id)) return Logic.osmUrl(p.id); const de = info.get(p.id)?.de; return de ? 'https://de.wikipedia.org/wiki/' + encodeURIComponent(de) : 'https://en.wikipedia.org/?curid=' + p.id; };
const place = p => p.addr && !Logic.isOsm(p.id) ? encodeURIComponent(`${p.name}, ${p.addr}, ${p.city || 'Cape Town'}`) : `${p.lat},${p.lon}`;
async function open(p) {
  current = p;
  const paint = () => {
    const d = info.get(p.id), src = safeImg(d?.thumb);
    $('d-photo').hidden = !src; if (src) { $('d-img').src = src; $('d-photo').href = 'https://en.wikipedia.org/wiki/File:' + encodeURIComponent(d.file); }
    $('d-credit').textContent = src ? ' · Foto antippen für Urheber und Lizenz' : '';
    $('d-wiki').href = wikiUrl(p); $('d-wiki').textContent = p.src ? 'Empfohlen von ' + new URL(p.src).hostname.replace('www.', '') : Logic.isOsm(p.id) ? 'Eintrag bei OpenStreetMap' : 'Bei Wikipedia weiterlesen';
  };
  $('d-title').textContent = p.name;
  $('d-meta').textContent = [catName(p.cat), ref() ? Logic.fmt(Logic.dist(ref(), p)) + ' Luftlinie' : ''].filter(Boolean).join(' · ');
  $('d-text').textContent = p.text ? p.text + (Logic.isOsm(p.id) ? '\n\nAus OpenStreetMap, nicht von uns ausgewählt. Schaut vorher nach, was dort läuft und ob offen ist.' : '') + (p.addr ? '\n\n' + p.addr + (p.ca ? ' (Punkt auf der Karte ungefähr)' : '') : '') : 'Beschreibung wird geladen …';
  $('d-route').href = `https://www.google.com/maps/dir/?api=1&destination=${place(p)}`;
  mark(); paint(); $('detail').showModal(); $('detail').scrollTop = 0;
  try {
    await details([p.id]); if (current !== p) return; paint();
    if (p.text) return;
    const de = info.get(p.id)?.de;
    const j = await api(de ? API_DE : API, { ...(de ? { titles: de } : { pageids: String(p.id) }), prop: 'extracts', exintro: '1', explaintext: '1', exsentences: '4', redirects: '1' });
    if (current !== p) return;
    const t = j.query?.pages?.[0]?.extract?.trim();
    $('d-text').textContent = t ? (de ? t : t + '\n(Nur auf Englisch vorhanden)') : 'Zu diesem Ort gibt es keine Kurzbeschreibung.';
  } catch { if (current === p && !p.text) $('d-text').textContent = 'Die Beschreibung lässt sich gerade nicht laden.'; }
}
const isSaved = p => saved.some(s => s.id === p.id);
function mark() { $('d-save').textContent = isSaved(current) ? 'Gemerkt ✓' : 'Merken'; }
$('d-save').onclick = () => {
  const p = current;
  saved = isSaved(p) ? saved.filter(s => s.id !== p.id) : [...saved, p.id < 0 ? { ...p } : { id: p.id, name: p.name, lat: p.lat, lon: p.lon, en: p.en || '', cat: p.cat, text: p.text }];
  store('saved', saved); mark(); if (tab === 'saved') tabTo('saved');
};
async function share(title, text) {
  if (navigator.share) { try { await navigator.share({ title, text }); } catch (e) { if (e.name !== 'AbortError') toast('Teilen hat nicht geklappt'); } return; }
  try { await navigator.clipboard.writeText(text); toast('Kopiert'); } catch { toast('Teilen geht in diesem Browser nicht'); }
}
$('d-share').onclick = () => share(current.name, `${current.name}\nhttps://www.google.com/maps/search/?api=1&query=${place(current)}`);
$('sharelist').onclick = () => share('Unsere Merkliste', `Unsere Merkliste: ${saved.map(s => s.name).join(', ')}\n${location.href.split('#')[0]}#liste-${Logic.encode(saved)}`);
$('importlist').onclick = () => { $('p-text').value = ''; $('paste').showModal(); };
function merge(rows) {
  const add = rows.filter((r, i) => (r.id > 0 || pickById.has(r.id) || Logic.isOsm(r.id)) && !isSaved(r) && rows.findIndex(x => x.id === r.id) === i).map(r => ({ ...r, ...(Logic.isOsm(r.id) ? { cat: 'bars', text: Logic.CLUB } : {}), ...(pickById.get(r.id) || {}) }));
  saved = [...saved, ...add]; store('saved', saved); tabTo('saved');
  toast(add.length === 1 ? '1 Ort übernommen' : add.length ? add.length + ' Orte übernommen' : 'Alles schon auf der Liste');
}
$('p-ok').onclick = () => { const r = Logic.decode($('p-text').value); if (!r) return toast('Darin steckt keine Merkliste'); $('paste').close(); merge(r); };

document.querySelectorAll('dialog').forEach(d => {
  d.querySelector('[data-close]').onclick = () => d.close();
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
});
$('detail').addEventListener('close', () => { current = null; });
let tt; function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2600); }

$('locate').onclick = locate;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
const shared = Logic.decode(location.hash);
if (shared) { history.replaceState(null, '', location.pathname); merge(shared); }
else { draw(); if (load('ok', false)) locate(); }
}
