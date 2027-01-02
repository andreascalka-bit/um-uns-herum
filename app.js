{
const $ = id => document.getElementById(id);
const API = 'https://en.wikipedia.org/w/api.php', API_DE = 'https://de.wikipedia.org/w/api.php';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

let pos = null;            // echter Standort
let center = null;         // Punkt, um den gesucht wird
let tab = 'near', sel = null, heading = null, radius = load('radius', 10000), cat = 'alle';
let near = [], state = 'idle', run = 0, current = null, mapMoved = false;
let saved = load('saved', []);
const info = new Map();    // pageid -> {thumb, file, de, desc (englisch, für die Einordnung), text (deutsch, für die Anzeige)}
const picks = [...HIGHLIGHTS, ...ALL_BARS.map(Nacht.own)].map(h => ({ ...h, top: true }));
let night = [];            // alles fürs Nachtleben, near enthält das Sehenswerte
let what = ['alles'], how = [];
let shops = [], size = [];  // Läden im Umkreis und gewählte Größen
let rub = '', find = '';   // Bereich Suche: gewählte Rubrik und getippter Text
const stock = new Map();   // Rubrik aus Orte -> { run, list }, erst geladen, wenn sie gebraucht wird
const subs = {};           // Rubrik aus Orte -> gewählte Unterarten
const special2 = () => { const c = tab === 'search' ? (find ? '' : rub) : tab === 'saved' ? '' : cat; return Orte.has(c) ? c : ''; };
const party = () => tab === 'search' && rub === 'bars' && !find;
const all = () => tab === 'search' ? rub === 'alle' && !find : tab !== 'saved' && cat === 'alle';   // „Alles“ heißt alles: Sehenswertes und jede Bar
const buys = () => !(tab === 'search' && find) && tab !== 'saved' && (tab === 'search' ? rub : cat) === 'laden';
const nights = () => party() || all() || (tab === 'near' || tab === 'radar') && cat === 'bars';
const pickById = new Map(picks.map(t => [t.id, t]));
let fame = new Map();      // pageid -> Platz unter den bekanntesten Orten im Umkreis, 0 ist der bekannteste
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
async function photon(c, tag) {
  const lat = c.lat.toFixed(2), lon = c.lon.toFixed(2), key = tag + lat + ',' + lon;
  if (!areas.has(key)) areas.set(key, (async () => {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}&radius=10&limit=50&osm_tag=${tag.includes(':') ? tag : 'amenity:' + tag}&lang=de`, { signal: ctl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const kind = { nightclub: 'c', bar: 'b', pub: 'k', biergarten: 'g' }[tag];
      return Logic.clubs(await res.json(), ALL_BARS).map(p => ({ ...p, kind, flags: kind === 'g' ? 'ox' : '' }));
    } finally { clearTimeout(timer); }
  })().catch(e => { areas.delete(key); throw e; }));
  return areas.get(key);
}
// Berlin und Kapstadt liegen fertig bei der App, sonst kommen Clubs von Photon und Bars erst, wenn jemand sie auswählt.
const cities = new Map();
async function loadCity(t) {
  if (cities.has(t.file)) return;
  const res = await fetch(t.file); if (!res.ok) throw new Error('HTTP ' + res.status); cities.set(t.file, Nacht.unpack(await res.json(), picks));
}
async function nightlife(c) {
  const t = Nacht.city(c); if (!t) return photon(c, 'nightclub');
  await loadCity(t);
  return cities.get(t.file).filter(p => Logic.dist(c, p) <= 10000);
}
const markets = new Map();
async function loadMarket(t) {
  if (!markets.has(t.name)) { const res = await fetch(Laden.FILE[t.name]); if (!res.ok) throw new Error('HTTP ' + res.status); markets.set(t.name, Laden.unpack(await res.json(), t.name)); }
  return markets.get(t.name);
}
const market = async c => { const t = Nacht.city(c); return t ? (await loadMarket(t)).filter(p => Logic.dist(c, p) <= 10000) : (await photon(c, 'shop:supermarket')).map(Laden.osm); };
const packs = new Map();
function pack(t, c) {
  const k = Orte.file(t.name, c);
  if (!packs.has(k)) packs.set(k, fetch(k).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(j => Orte.unpack(j, c, t.name)).catch(e => { packs.delete(k); throw e; }));
  return packs.get(k);
}
// Lädt die Rubriken, die gerade zu sehen sind, je Gegend einmal
function need(extra) {
  if (!center) return;
  const c = center, my = run, t = Nacht.city(c), one = special2();
  for (const id of extra || (one ? [one] : all() ? Orte.FUN : [])) {
    const old = stock.get(id); if (old?.run === my) continue;
    const s = { run: my, list: (old?.list || []).filter(p => Logic.dist(c, p) <= 10000), busy: true }; stock.set(id, s);
    (async () => {
      let l = [];
      if (t) l = (await pack(t, id)).filter(p => Logic.dist(c, p) <= 10000);
      else for (const tag of Orte.CATS.find(x => x[0] === id)[3]) l.push(...(await photon(c, tag)).map(p => Orte.osm(p, id, tag)));
      s.list = l;
    })().catch(() => { s.bad = true; if (my === run && special2() === id) toast(catName(id) + ' ließen sich gerade nicht laden'); }).finally(() => { s.busy = false; if (my === run) { draw(); summary(); } });
  }
}
// Für „Alles“: was schon als Bar oder Club drinsteht, erscheint nicht noch einmal als Restaurant oder Café
let funFor = [], funList = [];
function fun() {
  const k = [night, night.length, ...Orte.FUN.map(id => stock.get(id)?.list)]; if (k.length === funFor.length && k.every((x, i) => x === funFor[i])) return funList;
  const by = new Map(); for (const p of night) { const n = Logic.norm(p.name); by.has(n) ? by.get(n).push(p) : by.set(n, [p]); }
  funFor = k; return funList = k.slice(2).flatMap(l => l || []).filter(p => !by.get(Logic.norm(p.name))?.some(q => Logic.dist(p, q) < 300));
}
const stocked = id => {
  const l = stock.get(id)?.list || []; if (id !== 'konzert') return l;
  return [...l, ...night.filter(p => p.kind === 'm' && !l.some(q => Logic.same(p, q)))];
};
async function moreBars() {
  const c = center, my = run; if (!c || Nacht.city(c)) return;
  const need = new Set(); for (const w of party() ? what : ['alles']) for (const t of { alles: ['bar', 'pub', 'biergarten'], bars: ['bar'], kneipen: ['pub'], bier: ['biergarten'], cocktails: ['bar'] }[w] || []) need.add(t);
  for (const t of need) try { const l = await photon(c, t); if (my !== run) return; const ids = new Set(night.map(p => p.id)); night.push(...l.filter(p => !ids.has(p.id))); draw(); summary(); } catch { toast('Bars ließen sich gerade nicht laden'); return; }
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
  // Was schon geladen ist und noch im Umkreis liegt, bleibt stehen, damit nichts flackert.
  const close = l => l.filter(p => Logic.dist(c, p) <= 10000), found = close(picks), keepOf = l => close(l).filter(p => !pickById.has(p.id));
  const add = (l, more) => { const ids = new Set(l.map(p => p.id)); l.push(...more.filter(p => !ids.has(p.id))); };
  const bars = found.filter(p => p.cat === 'bars'); add(bars, keepOf(night)); add(found, keepOf(near));
  near = found; night = bars; shops = close(shops); state = 'loading'; draw(); status('Suche Sehenswertes …');
  noClubs = false;
  const buy = market(c).then(l => { if (my !== run) return; shops = l; draw(); summary(); }, () => { if (my === run && buys()) toast('Läden ließen sich gerade nicht laden'); });
  const extra = nightlife(c).then(l => { if (my !== run) return; add(night, l); draw(); summary(); if (nights()) moreBars(); }, () => { if (my === run) noClubs = true; });
  try {
    // Einmal die nächsten Orte und einmal die bekanntesten im ganzen Umkreis. In Großstädten reichen die nächsten 500 nur wenige Straßen weit.
    const geo = more => api(API, { list: 'geosearch', gscoord: c.lat.toFixed(4) + '|' + c.lon.toFixed(4), gsradius: '10000', ...more });
    const [j, best] = await Promise.all([geo({ gslimit: '500' }), geo({ gslimit: '150', gssort: 'relevance' }).catch(() => null)]);
    if (my !== run) return;
    const star = best?.query?.geosearch || [], known = new Set(star.map(g => g.pageid)); fame = new Map(star.map((g, i) => [g.pageid, i]));
    const raw = [...star, ...(j.query?.geosearch || []).filter(g => !known.has(g.pageid))].map(g => ({ id: g.pageid, en: g.title, name: g.title, lat: g.lat, lon: g.lon }));
    for (let i = 0; i < raw.length; i += 50) {
      const part = raw.slice(i, i + 50);
      await details(part.map(p => p.id));
      if (my !== run) return;
      for (const p of part) {
        if (pickById.has(p.id)) continue;
        const d = info.get(p.id), k = (known.has(p.id) ? Logic.famous : Logic.category)(p.en, d?.desc);
        if (k) add(found, [{ ...p, name: d.de || p.en, cat: k }]);
      }
      draw();
    }
    await extra; await buy;
    if (my !== run) return;
    near = found; state = 'done';
  } catch (e) {
    await extra;
    if (my !== run) return;
    state = 'error';
  }
  draw(); summary();
}

function status(t) { const e = $('status'); if (e.textContent === t) return; e.textContent = t; move(e, [{ opacity: .15 }, { opacity: 1 }], 380); }
function summary() {
  const ort = special2();
  if (ort && center) { const n = visible().length, s = stock.get(ort); return status(s?.busy && !n ? catName(ort) + ' werden geladen …' : `${catName(ort)}: ${n.toLocaleString('de-DE')} im Umkreis von ${radius / 1000} km`); }
  if (tab === 'search' && find) { const n = visible().length; return status(n ? `${n} Treffer für „${find}“` : `Nichts gefunden für „${find}“`); }
  if (tab === 'search' && !rub) return status('Wonach ist euch?');
  if (state === 'error' && !party() && !buys()) return status('Wikipedia ist gerade nicht erreichbar. Ihr seht nur Clubs und ausgewählte Ziele.');
  if (party() && center) { const n = visible().length; return status(`Nachtleben: ${n} ${n === 1 ? 'Ort' : 'Orte'} im Umkreis von ${radius / 1000} km` + (noClubs ? '. Mehr ließ sich gerade nicht laden.' : '')); }
  if (state !== 'done') return;
  const n = visible().length, where = own ? ' um euch' : '';
  if (tab !== 'saved') status(`${tab === 'search' ? catName(rub) + ': ' : ''}${n} ${buys() ? n === 1 ? 'Laden' : 'Läden' : n === 1 ? 'Ort' : 'Orte'} im Umkreis von ${radius / 1000} km${tab === 'search' ? '' : where}` + (noClubs ? '. Weitere Clubs ließen sich gerade nicht laden.' : ''));
}

function locate() {
  if (!navigator.geolocation) return denied('Dieser Browser kann den Standort nicht auslesen.');
  $('locate').disabled = true; $('locate').classList.add('busy'); status('Standort wird bestimmt …');
  navigator.geolocation.getCurrentPosition(g => {
    $('locate').disabled = false; $('locate').classList.remove('busy'); $('notice').hidden = true;
    pos = { lat: g.coords.latitude, lon: g.coords.longitude };
    store('ok', true); away(false);
    own = true; sunline(); if (tab !== 'radar' && tab !== 'search') tabTo('near'); store('last', { lat: +pos.lat.toFixed(2), lon: +pos.lon.toFixed(2) }); search(pos);
  }, e => {
    $('locate').disabled = false; $('locate').classList.remove('busy');
    if (e.code === 1) { store('ok', false); denied('Der Standort ist für diese App nicht freigegeben.\n\niPhone: Einstellungen, Datenschutz & Sicherheit, Ortungsdienste, „Safari-Websites“ auf „Beim Verwenden“ stellen. Danach die App neu öffnen.\n\nAndroid: In Chrome auf das Symbol links neben der Adresse tippen und den Standort erlauben.\n\nOhne Freigabe könnt ihr die Karte verschieben und „Hier suchen“ tippen.'); }
    else denied('Der Standort ließ sich gerade nicht bestimmen. Versucht es draußen noch einmal, oder verschiebt die Karte und tippt auf „Hier suchen“.');
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 });
}
function denied(t) { snap(1); if (tab === 'radar') tabTo('near'); status('Kein Standort'); $('notice').textContent = t; $('notice').hidden = false; }

const ref = () => pos || center;
function visible() {
  if (tab === 'search' && find) return hits();
  const one = special2(); let a = tab === 'saved' ? saved : (party() ? night : buys() ? Laden.filter(shops, size) : one ? Orte.filter(stocked(one), subs[one] || []) : [...near.filter(p => p.cat !== 'bars'), ...night, ...shops, ...(all() ? fun() : [])]).filter(p => Logic.dist(center, p) <= radius);
  if (party()) a = Nacht.filter(a, what, how, new Date());
  else if (one) ;
  else if (tab === 'search') a = rub === 'top' ? a.filter(special) : rub && rub !== 'alle' ? a.filter(p => p.cat === rub) : a;
  else if (tab !== 'saved' && cat !== 'alle') a = a.filter(p => p.cat === cat);
  const r = tab === 'saved' ? ref() : center;
  const big = buys(); if (r) a = a.map(p => [p.ort ? Orte.far(p, Logic.dist(r, p)) : big ? Laden.far(p, Logic.dist(r, p)) : Logic.dist(r, p), p]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  // Besondere Orte: die bekanntesten zuerst, der Rest nach Entfernung
  if (tab === 'search' && rub === 'top') a = a.map(p => [fameOf(p), p]).sort((x, y) => x[0] - y[0]).slice(0, 40).map(x => x[1]);
  return a;
}
const fameOf = p => p.top ? (fame.get(p.id) ?? 40) / 3 : fame.get(p.id) ?? 999;
// Kennt Wikipedia gerade keine Rangfolge, zählen unsere Auswahl und Orte mit Foto
const special = p => p.cat !== 'bars' && (p.top || (fame.size ? fame.has(p.id) : !!info.get(p.id)?.thumb));

// Suche nach Namen: alles Geladene, die Auswahl und die Listen der Städte, das Nächste zuerst
const words = new WeakMap(), hay = p => { let t = words.get(p); if (t == null) words.set(p, t = plain([p.name, p.en, p.addr, sort(p)].filter(Boolean).join(' '))); return t; };
const plain = t => t.toLowerCase().replace(/ß/g, 'ss').normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
function hits() {
  const w = plain(find).split(/\s+/).filter(Boolean), seen = new Set(), r = ref();
  const a = [...night, ...near, ...shops, ...[...stock.values()].flatMap(s => s.list), ...picks, ...[...cities.values()].flat(), ...[...markets.values()].flat()].filter(p => { if (seen.has(p.id)) return false; seen.add(p.id); const t = hay(p); return w.every(x => t.includes(x)); });
  const rank = p => plain(p.name).startsWith(w[0]) ? 0 : plain(p.name).includes(w[0]) ? 1 : 2;
  return a.map(p => [rank(p), r ? Logic.dist(r, p) : 0, p]).sort((x, y) => (r && x[1] > 1e5) - (r && y[1] > 1e5) || x[0] - y[0] || x[1] - y[1]).slice(0, 60).map(x => x[2]);
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const svg = (tag, at, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); if (text != null) e.textContent = text; return e; };
const icon = c => { const s = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); s.append(svg('path', { d: Extra.ICONS[c] || Extra.ICONS.mehr })); return s; };
const look = p => ({ c: 'club', d: 'club', m: 'live', k: 'kneipe', g: 'kneipe' })[p.kind] || p.cat;
const catName = id => ({ alle: 'Alles', top: 'Besonderes', wetter: 'Wetter' })[id] || (Logic.CATS.find(c => c[0] === id) || [])[1] || '';
const safeImg = u => /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(u || '') ? u : '';
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const soft = fn => document.startViewTransition && !calm.matches ? document.startViewTransition(fn) : (fn(), null);

// Weiche Übergänge: bewegen, ausblenden, Kopie zum Verblassen stehen lassen
function move(e, frames, ms = 420, more) { return calm.matches || !e.animate ? null : e.animate(frames, { duration: ms, easing: 'cubic-bezier(.3,0,.15,1)', ...more }); }
function ghost(e) {
  if (calm.matches || !e.offsetParent) return;
  const box = e.offsetParent, g = e.cloneNode(true); g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); g.classList.add('geist'); g.inert = true; g.setAttribute('aria-hidden', 'true');
  Object.assign(g.style, { position: 'absolute', left: e.offsetLeft + 'px', top: e.offsetTop + 'px', width: e.offsetWidth + 'px', height: e.offsetHeight + 'px', margin: 0, zIndex: 5, pointerEvents: 'none' });
  box.append(g); move(g, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.97)' }], 280, { fill: 'forwards' }).onfinish = () => g.remove();
}
function show(e, on) {
  if (on === !e.hidden) return; if (!on) ghost(e); e.hidden = !on;
  if (on) move(e, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 460);
}
// Knopfreihe auffrischen: bekannte Knöpfe bleiben stehen, die helle Fläche wandert von der alten zur neuen Auswahl
function row(box, chips) {
  const old = new Map([...box.querySelectorAll('button')].map(b => [b.dataset.k, b])), was = old.size;
  const now = chips.map(n => {
    const k = n.dataset.k || n.textContent, o = old.get(k); n.dataset.k = k; if (!o) return n;
    if (o.textContent !== n.textContent) { o.replaceChildren(...n.childNodes); move(o, [{ opacity: .3 }, { opacity: 1 }], 320); }
    for (const a of ['aria-pressed', 'aria-label']) if (n.hasAttribute(a)) o.setAttribute(a, n.getAttribute(a)); o.onclick = n.onclick; return o;
  });
  const have = [...box.querySelectorAll('button')], same = have.length === now.length && have.every((b, i) => b === now[i]);
  if (!same) { have.forEach(b => { if (!now.includes(b)) b.remove(); }); now.forEach(b => { const neu = !b.parentNode; box.append(b); if (neu && was) move(b, [{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'none' }], 380); }); }
  const lights = box.lights ||= new Map(), on = new Map(now.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => [b.dataset.k, b]));
  const free = [...lights].filter(([k]) => !on.has(k)); free.forEach(([k]) => lights.delete(k));
  const place = (l, b) => Object.assign(l.style, { left: b.offsetLeft + 'px', top: b.offsetTop + 'px', width: b.offsetWidth + 'px', height: b.offsetHeight + 'px' });
  for (const [k, b] of on) {
    let l = lights.get(k); if (!l && free.length) l = free.shift()[1];
    if (!l) { l = el('i', 'licht'); l.setAttribute('aria-hidden', 'true'); place(l, b); if (was) move(l, [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'none' }], 320); }
    lights.set(k, l); if (l.parentNode !== box) box.prepend(l); if (b.offsetWidth) place(l, b);
  }
  free.forEach(([, l]) => { const a = move(l, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.7)' }], 260, { fill: 'forwards' }); if (a) a.onfinish = () => l.remove(); else l.remove(); });
}
// Angetippten Knopf ganz ins Bild holen
addEventListener('click', e => { const t = e.target.closest?.('.chips button, #rubs button'); if (t) requestAnimationFrame(() => requestAnimationFrame(() => { const b = t.closest('#rubs') || !t.isConnected ? document.querySelector('#filters [aria-pressed=true]') : t, c = b?.parentNode; if (c) c.scrollTo({ left: b.offsetLeft - (c.clientWidth - b.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' }); })); });
function chip(text, on, fn, c) { const b = el('button', '', text); if (c) b.prepend(icon(c)); b.setAttribute('aria-pressed', on); b.onclick = fn; return b; }
function drawFilters() {
  const f = $('filters'), h = $('how'), one = [], two = []; const ort = special2(), link = ort && Orte.extra(ort, center && Nacht.city(center)?.name); need(); show(h, party() || buys() || !!ort && Orte.filters(ort).length > 0);
  if (link) { const a = $('tonight'); a.href = link[0]; a.textContent = link[1]; if (link[0].startsWith('tel')) a.removeAttribute('target'); else a.target = '_blank'; } if (!party()) show($('tonight'), !!link);
  show($('finder'), tab === 'search'); if (tab !== 'search' || !find) show($('orte'), false); $('clear').hidden = !find; show($('rubs'), tab === 'search' && !rub && !find);
  show(f, tab !== 'saved' && !(tab === 'search' && (!rub || !!find))); if (f.hidden) return;
  const again = () => { draw(true); summary(); };
  if (tab === 'search') { const b = chip('Rubriken', false, () => { rub = ''; $('scroll').scrollTop = 0; again(); }), a = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); a.append(svg('path', { d: 'M15 5 8 12l7 7' })); b.prepend(a); b.removeAttribute('aria-pressed'); b.setAttribute('aria-label', 'Zurück zu den Rubriken'); b.className = 'back'; one.push(b); }
  const far = chip(radius / 1000 + ' km', true, () => { radius = { 1000: 3000, 3000: 10000 }[radius] || 1000; store('radius', radius); again(); });
  far.className = 'dist'; far.removeAttribute('aria-pressed'); far.setAttribute('aria-label', `Umkreis ${radius / 1000} km, tippen zum Ändern`); far.dataset.k = 'dist'; one.push(far);
  if (party()) {
    // Obere Reihe: mehrere Rubriken zusammen möglich. Untere Reihe: grenzt weiter ein.
    for (const [id, name] of Nacht.WHAT) one.push(chip(name, what.includes(id), () => {
      if (id === 'highlights' || id === 'alles') what = [id];
      else { what = what.filter(w => w !== 'highlights' && w !== 'alles'); what = what.includes(id) ? what.filter(w => w !== id) : [...what, id]; if (!what.length) what = ['alles']; }
      again(); moreBars();
    }));
    for (const [id, name] of Nacht.HOW) two.push(chip(name, how.includes(id), () => { how = how.includes(id) ? how.filter(w => w !== id) : [...how, id]; again(); }));
    const t = center && Nacht.city(center); show($('tonight'), !!t); if (t) { $('tonight').target = '_blank'; $('tonight').href = t.events; $('tonight').textContent = `Partys in ${t.name} bei Resident Advisor`; }
  } else if (tab === 'search') {
    for (const id of ['alle', 'top', 'bars', ...RUB.slice(3).map(r => r[0]), ...MINI.flatMap(g => g[1])].filter(x => x !== 'wetter')) one.push(chip(catName(id), rub === id, () => { rub = id; again(); if (nights()) moreBars(); }, id === 'alle' ? '' : id));
  }
  else {
    one.push(chip('Alles', cat === 'alle', () => { cat = 'alle'; again(); moreBars(); }));
    for (const [id, name] of Logic.CATS) one.push(chip(name, cat === id, () => { cat = cat === id ? 'alle' : id; again(); if (nights()) moreBars(); }, id));
  }
  if (buys()) for (const [id, name] of Laden.FILTER) two.push(chip(name, size.includes(id), () => { size = size.includes(id) ? size.filter(x => x !== id) : [...size, id]; again(); }));
  if (ort) for (const [id, name] of Orte.filters(ort, center && Nacht.city(center)?.name)) { const on = subs[ort] ||= []; two.push(chip(name, on.includes(id), () => { subs[ort] = on.includes(id) ? on.filter(x => x !== id) : [...on, id]; again(); })); }
  row(f, one); row(h, two);
}
// Bild zu einem Ort: echtes Foto von Wikipedia oder Wikimedia, sonst ein Stimmungsfoto passend zur Art
function photo(p) {
  const d = info.get(p.id), own = safeImg(d?.thumb); if (own) return { src: own, file: d.file, page: 'https://en.wikipedia.org/wiki/File:' };
  const w = Bilder.ORT[p.id]; if (w) return { src: Bilder.url(p.id), file: w.replace(/^!/, ''), page: 'https://commons.wikimedia.org/wiki/File:' };
  return mood(p);
}
function mood(p) {
  const has = f => (p.flags || '').includes(f), k = has('r') ? 'dach' : p.kind === 'b' && has('a') ? 'cocktail' : ({ c: 'club', d: 'club', m: 'live', b: 'bar', k: 'kneipe', g: 'garten' })[p.kind] || (p.cat === 'bars' ? 'bar' : p.art === 'm' ? 'mehr' : p.cat);
  if (k === 'konzert') return { ...Bilder.mood('live', p.lat, p.lon), mood: true };
  const m = { ...Bilder.mood(k, p.lat, p.lon), mood: true };
  // Gleiche Kette, gleiches Bild, damit sich die Läden in der Liste unterscheiden
  if (k === 'laden') m.src = `bilder/laden-${p.art === 'l' || /^(Checkers|Woolworths|Food|REWE|Lidl|PENNY|Alnatura|NORMA)/.test(p.kette || '') ? 2 : 1}.webp`;
  return m;
}
function picture(p) {
  const box = el('span', 'pic'), i = el('img'), ph = photo(p);
  i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.src = ph.src; i.classList.toggle('flip', !!ph.flip);
  i.onerror = () => { if (ph.mood) i.remove(); else { const m = mood(p); i.onerror = () => i.remove(); i.src = m.src; i.classList.toggle('flip', m.flip); } };
  box.append(icon(look(p)), i); return box;
}
// Pfeil in Richtung des Ortes. Mit Kompass dreht er sich mit.
function arrow(p) {
  const s = svg('svg', { viewBox: '0 0 24 24', class: 'arrow', 'aria-hidden': 'true' }), b = Extra.bearing(pos, p);
  s.append(svg('path', { d: 'M12 2.5 18.5 21 12 16.5 5.5 21z' })); s.dataset.b = b; s.style.rotate = b - (heading || 0) + 'deg'; return s;
}

const euro = n => '€€€'.slice(0, n);
const sort = p => p.ort ? Orte.label(p) : p.art ? Laden.label(p) : p.kind ? [Nacht.label(p), euro(Info.get(p)?.level || 0)].filter(Boolean).join(' · ') : catName(p.cat) || 'Gemerkt';
// Die Rubriken als große Kacheln
const RUB = [['alle', 'Alles', 'mehr-2'], ['top', 'Besondere Orte', 'natur-2'], ['bars', 'Nightlife', 'club-2'], ['essen', 'Restaurants', 'essen-1'], ['cafe', 'Cafés', 'cafe-1'], ['laden', 'Einkaufen', 'laden-1']];
// Darunter kompakt mit Symbol, nach Anlass geordnet statt nach Alphabet
const MINI = [['Entdecken', ['natur', 'strand', 'kultur', 'geschichte', 'mehr', 'kino', 'theater', 'konzert']], ['Praktisch', ['hotel', 'geld', 'apotheke', 'klinik', 'tanken', 'parken', 'taxi', 'wetter']]];
const pick = id => { if (id === 'wetter') return weather(); rub = id; $('scroll').scrollTop = 0; if (!center) locate(); draw(true); summary(); if (nights()) moreBars(); };
$('rubs').append(...RUB.map(([id, name, pic]) => {
  const b = el('button', 'tile'), box = el('span', 'pic'), i = el('img'), mid = el('span', 'mid'); i.src = `bilder/${pic}.webp`; i.alt = ''; box.append(i); mid.append(el('span', 't', name)); b.append(box, mid);
  b.onclick = () => pick(id); return b;
}), ...MINI.flatMap(([name, ids]) => {
  const g = el('div', 'syms'); g.append(...ids.map(id => { const b = el('button', 'sym'), i = el('i'); i.append(icon(id)); b.append(i, el('span', '', id === 'mehr' ? 'Plätze' : catName(id))); b.onclick = () => pick(id); return b; }));
  return [el('h3', '', name), g];
}));
// Anderen Ort eintippen: unter dem Suchfeld erscheinen passende Städte und Viertel
let ask = 0;
async function towns() {
  const box = $('orte'), q = find, my = ++ask; if (q.length < 3) { box.replaceChildren(); return show(box, false); }
  await new Promise(r => setTimeout(r, 450)); if (my !== ask) return;
  try {
    const at = ref(), res = await fetch('https://photon.komoot.io/api/?' + new URLSearchParams({ q, limit: 6, lang: 'de', osm_tag: 'place', ...(at ? { lat: at.lat.toFixed(1), lon: at.lon.toFixed(1) } : {}) })); if (!res.ok) throw 0;
    const seen = new Set(), l = ((await res.json()).features || []).map(f => ({ name: f.properties?.name, where: [f.properties?.state, f.properties?.country].filter(x => x && x !== f.properties.name)[0] || '', lon: f.geometry?.coordinates?.[0], lat: f.geometry?.coordinates?.[1] })).filter(f => f.name && Number.isFinite(f.lat) && Number.isFinite(f.lon) && !seen.has(f.name + f.where) && seen.add(f.name + f.where)).slice(0, 4);
    if (my !== ask) return;
    box.replaceChildren(...l.map(f => { const b = el('button'), i = icon('hier'); b.append(i, el('span', '', f.name), el('small', '', f.where)); b.onclick = () => goTo(f); return b; })); show(box, !!l.length);
  } catch { if (my === ask) show(box, false); }
}
function goTo(f) {
  ask++; $('q').value = find = ''; $('q').blur(); show($('orte'), false); own = false; away(false); $('notice').hidden = true;
  rub = rub || 'alle'; toast('Ihr seht jetzt ' + f.name); if (step === 2) snap(1); search({ lat: f.lat, lon: f.lon }); draw(true);
}
// Wetter für die Mitte der Suche
async function weather() {
  const c = center || pos; if (!c) return locate();
  const d = $('wetter'), b = $('w-box'), city = Nacht.city(c)?.name; b.replaceChildren(el('p', '', 'Wetter wird geladen …')); $('w-title').textContent = own ? 'Wetter bei euch' : 'Wetter dort'; if (!d.open) d.showModal();
  try {
    const res = await fetch(Wetter.url(c)); if (!res.ok) throw 0; const j = await res.json(), n = j.current, t = j.daily, sky = (c, day) => { const s = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); s.append(svg('path', { d: Wetter.draw(c, day) })); return s; }, grad = x => Math.round(x) + '°';
    const now = el('div', 'w-now'), side = el('div'); side.append(el('b', '', Wetter.word(n.weather_code)), el('span', '', `Gefühlt ${grad(n.apparent_temperature)} · Wind ${Math.round(n.wind_speed_10m)}, Böen ${Math.round(n.wind_gusts_10m)} km/h`), el('span', '', `UV heute ${Math.round(t.uv_index_max[0])}, ${Wetter.uv(t.uv_index_max[0])}`)); now.append(sky(n.weather_code, n.is_day), el('strong', '', grad(n.temperature_2m)), side);
    const hours = el('div', 'w-hours'); j.hourly.time.forEach((h, i) => { const x = el('div'); x.append(el('span', '', i ? h.slice(11, 13) + ' Uhr' : 'Jetzt'), sky(j.hourly.weather_code[i], j.hourly.is_day[i]), el('b', '', grad(j.hourly.temperature_2m[i])), el('small', '', (j.hourly.precipitation_probability[i] ?? 0) + ' %')); hours.append(x); });
    const days = el('div', 'w-days'), lo = Math.min(...t.temperature_2m_min), hi = Math.max(...t.temperature_2m_max), k = 100 / Math.max(1, hi - lo);
    t.time.forEach((s, i) => { const x = el('div'), bar = el('i'), f = el('u'); f.style.left = (t.temperature_2m_min[i] - lo) * k + '%'; f.style.right = (hi - t.temperature_2m_max[i]) * k + '%'; bar.append(f); x.append(el('span', '', Wetter.day(s, i)), sky(t.weather_code[i], 1), el('small', '', (t.precipitation_probability_max[i] ?? 0) + ' %'), el('span', 'lo', grad(t.temperature_2m_min[i])), bar, el('b', '', grad(t.temperature_2m_max[i]))); days.append(x); });
    const tip = Wetter.tip(j, city); b.replaceChildren(now, ...(tip ? [el('p', 'w-tip', tip)] : []), hours, days, el('p', 'note', 'Prozent: Regenwahrscheinlichkeit. Daten: Open-Meteo.com')); move(b, [{ opacity: 0 }, { opacity: 1 }], 380);
  } catch { b.replaceChildren(el('p', '', 'Das Wetter lässt sich gerade nicht laden. Versucht es gleich noch einmal.')); }
}
$('q').oninput = () => { find = $('q').value.trim(); if (find.length < 2) find = ''; draw(); summary(); towns(); };
$('q').onfocus = () => { if (!wide.matches) snap(2); need(Orte.FUN); Promise.allSettled([...Nacht.CITY.map(loadCity), ...Nacht.CITY.map(loadMarket)]).then(() => { if (find) { draw(); summary(); } }); };
$('q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('q').blur(); } };
$('clear').onclick = () => { $('q').value = find = ''; towns(); draw(true); summary(); $('q').focus(); };
// Vorderseite einer Karte: Foto oder Symbol, Rubrik, Name, Entfernung
function face(b, p, r) {
  const mid = el('span', 'mid'), far = el('span', 'd', r ? Logic.fmt(Logic.dist(r, p)) : ''); if (pos) far.prepend(arrow(p));
  mid.append(el('span', 's', sort(p)), el('span', 't', p.name), far);
  const h = p.plan && Nacht.status(p, new Date()); if (h) far.append(el('span', h.open ? 'open' : 'shut', h.text)); b.append(picture(p), mid);
}
function heart(p) {
  const b = el('button', 'heart'), s = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); s.append(svg('path', { d: 'M12 20.5S3 15 3 8.8A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 9 2.300C21 15 12 20.5 12 20.5z'.replace(/(\.\d)00/g, '$1') }));
  const show = () => { b.setAttribute('aria-pressed', isSaved(p)); b.setAttribute('aria-label', `${p.name} ${isSaved(p) ? 'von der Merkliste nehmen' : 'merken'}`); };
  b.append(s); show(); b.onclick = e => { e.stopPropagation(); keep(p); show(); }; return b;
}

// Kartenstapel: die oberste Karte folgt dem Finger, wegwischen legt sie nach hinten
let pileKey = '', pile = [], held = false;
function place3(now) {
  pile.forEach((c, i) => {
    c.style.transition = now ? 'none' : ''; c.style.zIndex = 20 - i; c.inert = i > 0;
    c.style.transform = `translateY(${-Math.min(i, 3) * 15}px) scale(${1 - Math.min(i, 3) * .065})`; c.style.opacity = i > 3 ? 0 : 1; c.style.setProperty('--dim', Math.min(i, 3) * .22);
  });
}
function stackDraw(items, r) {
  if (held) return;
  const box = $('stack'), key = items.map(p => p.id + (info.get(p.id)?.thumb ? 'f' : '')).join() + (r ? r.lat + ',' + r.lon : '');
  show(box, !!items.length); if (key === pileKey) { pile.forEach(c => c.querySelector('.heart').setAttribute('aria-pressed', saved.some(s => s.id === +c.dataset.id))); return; } if (pileKey && items.length) ghost(box); pileKey = key;
  pile = items.map(p => {
    const c = el('div', 'sheetcard'), b = el('button', 'tile'); face(b, p, r);
    if (p.text) b.querySelector('.t').after(el('span', 'say', p.text));
    c.dataset.id = p.id; c.append(b, heart(p)); swipe(c, b, p); return c;
  });
  box.replaceChildren(...pile); place3(true); if (pile.length) move(box, [{ opacity: 0 }, { opacity: 1 }], 380);
}
function swipe(c, b, p) {
  let from = null, dx = 0, moved = false, v = 0, last = 0;
  c.onpointerdown = e => { if (pile[0] !== c) return; from = [e.clientX, e.clientY]; last = e.clientX; dx = v = 0; moved = false; };
  c.onpointermove = e => {
    if (!from) return;
    dx = e.clientX - from[0]; v = .6 * v + .4 * (e.clientX - last); last = e.clientX;
    if (!moved && Math.abs(dx) > 7) { moved = held = true; c.setPointerCapture(e.pointerId); }
    if (!moved) return;
    c.style.transition = 'none'; c.style.transform = `translate(${dx}px,${Math.abs(dx) * -.05}px) rotate(${dx / 22}deg)`;
    const k = Math.min(1, Math.abs(dx) / 160);
    pile.slice(1).forEach((n, i) => { const at = Math.min(i + 1, 3) - k; n.style.transition = 'none'; n.style.transform = `translateY(${-at * 15}px) scale(${1 - at * .065})`; n.style.setProperty('--dim', at * .22); if (i === 3) n.style.opacity = k; });
  };
  const end = e => {
    if (!from) return; from = null; if (!moved) return; held = false;
    if (e.type === 'pointerup' && (Math.abs(dx) > 80 || Math.abs(v) > 7)) {
      const side = Math.sign(Math.abs(v) > 7 ? v : dx); c.style.transition = 'transform .26s ease-in'; c.style.transform = `translate(${side * innerWidth}px,-20px) rotate(${side * 22}deg)`;
      pile.push(pile.shift()); const rest = pile; pile = rest.slice(0, -1); place3(); pile = rest;
      setTimeout(() => place3(), calm.matches ? 0 : 250);
    } else place3();
  };
  c.onpointerup = end; c.onpointercancel = end;
  b.onclick = () => { if (!moved) open(p, b); moved = false; };
}

let queued = false, refit = false, more = false;
$('scroll').addEventListener('scroll', () => { const e = $('scroll'); if (more && !queued && e.scrollHeight - e.scrollTop - e.clientHeight < 1200) { limit += 100; draw(); } }, { passive: true });
let limit = 100;           // so viele Kacheln stehen in der Liste, beim Scrollen kommen weitere dazu
function draw(fit) { if (fit) limit = 100; refit = refit || !!fit; if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; render(refit); refit = false; }); }
// Kacheln der Liste: bleibende rutschen an ihren neuen Platz, neue tauchen auf, alte verblassen
let tiles = new Map();
function cards(ul, items, r) {
  const view = $('scroll').getBoundingClientRect(), seen = b => b.bottom > view.top && b.top < innerHeight, before = new Map();
  for (const [id, t] of tiles) before.set(id, t.li.getBoundingClientRect());
  const next = new Map(), fresh = [];
  items.forEach(p => {
    const h = p.plan && Nacht.status(p, new Date()), key = [p.name, photo(p).src, r ? Logic.fmt(Logic.dist(r, p)) : '', !!pos, h?.text, isSaved(p)].join('|'), o = tiles.get(p.id);
    if (o && o.key === key) { o.li.querySelectorAll('.arrow').forEach(a => { a.dataset.b = Extra.bearing(pos, p); a.style.rotate = a.dataset.b - (heading || 0) + 'deg'; }); return next.set(p.id, o); }
    const li = el('li'), b = el('button', 'tile'); face(b, p, r); b.onclick = () => open(p, b); li.append(b, heart(p)); next.set(p.id, { li, key }); if (!o) fresh.push(p.id);
  });
  for (const [id, t] of tiles) if (!next.has(id) && seen(before.get(id))) ghost(t.li);
  const lis = [...next.values()].map(t => t.li); ul.querySelectorAll(':scope>.leer').forEach(x => x.remove());
  if (lis.length !== ul.children.length || lis.some((l, i) => ul.children[i] !== l)) ul.replaceChildren(...lis, ...ul.querySelectorAll(':scope>.geist'));
  tiles = next; if (calm.matches) return;
  let n = 0; for (const [id, t] of next) {
    const a = t.li.getBoundingClientRect(), b = before.get(id); if (!seen(a) && !(b && seen(b))) continue;
    if (fresh.includes(id)) move(t.li, [{ opacity: 0, transform: 'translateY(22px) scale(.95)' }, { opacity: 1, transform: 'none' }], 480, { delay: Math.min(n++, 6) * 35, fill: 'backwards' });
    else if (b && (Math.abs(a.left - b.left) > 1 || Math.abs(a.top - b.top) > 1)) move(t.li, [{ transform: `translate(${b.left - a.left}px,${b.top - a.top}px)` }, { transform: 'none' }], 480);
  }
}
function render(fit) {
  drawFilters();
  $('savedbar').hidden = tab !== 'saved'; $('sharelist').disabled = !saved.length;
  const items = visible(), grid = tab === 'search' && !rub && !find;
  if (tab === 'radar') { radarDraw(items); mapTo(items, fit); return; }
  const r = tab === 'saved' ? ref() : center, ul = $('list');
  const top = tab === 'saved' || grid || find && tab === 'search' ? [] : items.filter(p => p.top || info.get(p.id)?.thumb).slice(0, 6), pile = top.length > 2 ? top : [];
  stackDraw(pile, r);
  const rest = (grid ? [] : items).filter(p => !pile.includes(p)); more = rest.length > limit; cards(ul, rest.slice(0, limit), r);
  if (!items.length && !grid) {
    const t = tab === 'search' && find ? 'Versucht einen anderen Namen oder eine Art wie „Kneipe“ oder „Museum“. Ich suche unter den Orten in eurer Nähe und den Bars, Clubs und Läden in Berlin und Kapstadt.' : tab === 'saved' ? 'Noch nichts gemerkt. Öffnet einen Ort und tippt auf „Merken“.' : state === 'loading' || stock.get(special2())?.busy ? 'Orte werden geladen …' : state === 'done' ? ((buys() && size.length) || subs[special2()]?.length ? 'Davon gibt es hier nichts. Wählt einen größeren Umkreis oder weniger Filter.' : party() && how.some(h => h !== 'rein' && h !== 'frei') && !Nacht.city(center) ? 'Öffnungszeiten, draußen und ähnliche Angaben kenne ich bisher nur für Berlin und Kapstadt.' : 'Hier ist nichts dabei. Wählt einen größeren Umkreis oder weniger Filter.') : state === 'error' ? 'Hier steht gerade nichts bereit. Tippt noch einmal auf das Fadenkreuz an der Karte, sobald ihr Netz habt.' : 'Gebt euren Standort frei, oder verschiebt die Karte und tippt auf „Hier suchen“.';
    const li = el('li', 'leer'), n = el('div', 'notice', t); li.append(n); move(li, [{ opacity: 0 }, { opacity: 1 }], 400); if (state === 'idle' && tab !== 'saved' && !find) { const b = el('button', 'go', 'Standort verwenden'); b.onclick = locate; n.append(b); } ul.append(li);
  }
  mapTo(items, fit);
}

// Karte: MapLibre zeichnet Vektoren, deshalb bleibt sie in jeder Größe scharf. Ohne WebGL läuft die App ohne Karte weiter.
let map = null;
try {
  const at = load('last', { lat: -33.98, lon: 18.43 });
  map = new maplibregl.Map({ container: 'map', style: KARTE, center: [at.lon, at.lat], zoom: 10.5, pitch: 42, maxPitch: 60, attributionControl: false, dragRotate: true, fadeDuration: 200 });
  map.addControl(new maplibregl.AttributionControl({ compact: false }), 'top-right');
  map.touchZoomRotate.enable(); map.on('error', () => {});
} catch { map = null; }
const wide = matchMedia('(min-width:800px)');
let pinned = [], meMark = null;
const marks = new Map();   // id -> Marker, damit Bleibendes stehen bleibt und nur Neues auftaucht
function pins(items) {
  pinned = items;
  // Orte bekommen ein Symbol, solange Platz ist, sonst einen Punkt. So verdecken sie sich nicht.
  // Gezeichnet wird nur der sichtbare Ausschnitt. Beim Verschieben und Heranzoomen tauchen die übrigen auf.
  const me = pos && map.project([pos.lon, pos.lat]), taken = me ? [me] : [], now = new Set(), W = innerWidth + 50, H = innerHeight + 50; let n = 0;
  const far = (l, at, d) => l.every(t => Math.abs(t.x - at.x) > d || Math.abs(t.y - at.y) > d || Math.hypot(t.x - at.x, t.y - at.y) > d);
  const large = [], small = [], cells = new Set();
  for (const p of items) { const at = map.project([p.lon, p.lat]); if (at.x < -50 || at.y < -50 || at.x > W || at.y > H) continue; if (far(taken, at, 38)) { taken.push(at); large.push(p); } else if (small.length < 400) { const k = Math.round(at.x / 9) * 1e4 + Math.round(at.y / 9); if (!cells.has(k)) { cells.add(k); small.push({ p, at }); } } }
  const bigs = new Set(large.slice(0, 160)); [...bigs, ...small.slice(0, Math.max(40, 200 - bigs.size)).map(x => x.p)].forEach((p, i) => {
    now.add(p.id);
    const big = bigs.has(p);
    let m = marks.get(p.id);
    if (!m) {
      const b = el('button', 'pin weg'), dot = el('i'); dot.append(icon(look(p))); b.append(dot); b.setAttribute('aria-label', p.name);
      m = { b, mark: new maplibregl.Marker({ element: b }).setLngLat([p.lon, p.lat]).addTo(map) }; marks.set(p.id, m);
      dot.style.transitionDelay = Math.min(n++, 14) * 22 + 'ms'; b.offsetWidth; setTimeout(() => { dot.style.transitionDelay = ''; }, 900);
    }
    clearTimeout(m.out); m.out = 0; m.b.inert = false; m.b.onclick = e => { e.stopPropagation(); open(p, m.b); };
    m.b.classList.toggle('dot', !big); m.b.classList.remove('weg'); m.b.style.zIndex = big ? 400 - i : 1;
  });
  for (const [id, m] of marks) if (!now.has(id) && !m.out) { m.b.classList.add('weg'); m.b.inert = true; m.out = setTimeout(() => { m.mark.remove(); marks.delete(id); }, calm.matches ? 0 : 520); }
  if (!pos) return;
  if (!meMark) { const m = el('div', 'me'); m.append(el('i')); meMark = new maplibregl.Marker({ element: m }).setLngLat([pos.lon, pos.lat]).addTo(map); }
  meMark.setLngLat([pos.lon, pos.lat]);
}
function mapTo(items, fit) {
  if (!map) return; pins(items);
  if (!fit) return;
  // Freie Fläche zwischen Kopf und Liste: dort sitzt die Mitte
  const w = innerWidth, h = innerHeight, free = wide.matches ? { l: 452, r: w, t: 0, b: h } : { l: 0, r: w, t: 104, b: h - Math.min(h * .62, shown()) };
  const move = { offset: [(free.l + free.r - w) / 2, (free.t + free.b - h) / 2], pitch: 42, bearing: 0, duration: calm.matches ? 0 : 900 };
  if (tab !== 'saved' && center) {
    const mpp = radius * .55 / (Math.min(free.r - free.l, 700) / 2);
    map.easeTo({ ...move, center: [center.lon, center.lat], zoom: Math.log2(78271.5 * Math.cos(center.lat * Math.PI / 180) / mpp) });
  } else if (items.length) {
    const box = new maplibregl.LngLatBounds(); items.forEach(p => box.extend([p.lon, p.lat]));
    map.fitBounds(box, { padding: { left: free.l + 30, right: 30, top: free.t + 20, bottom: h - free.b + 20 }, maxZoom: 15.5, pitch: 42, bearing: 0, duration: move.duration });
  }
}
map?.on('moveend', () => pins(pinned));
// „Hier suchen“ gibt es nur, wenn die Karte verschoben wurde und die Liste unten ist. Beim Verschieben macht die Liste von selbst Platz.
map?.on('dragstart', () => { away(true); if (!wide.matches && step) snap(0); });
$('here').onclick = () => {
  // Mitte der sichtbaren Karte, nicht der von der Liste verdeckten Fläche
  const w = innerWidth, h = innerHeight, c = map.unproject(wide.matches ? [(w + 452) / 2, h / 2] : [w / 2, (90 + h - Math.min(shown(), h * .62)) / 2]).wrap();
  away(false); $('notice').hidden = true; own = false; if (tab !== 'search') tabTo('near'); search({ lat: c.lat, lon: c.lng });
};

// Liste zum Hochziehen: 0 = klein, 1 = halb, 2 = groß
let step = 1, offset = 0;
const sheet = $('sheet');
const stops = () => { const h = sheet.offsetHeight; return [h - 150, Math.round(Math.max(h * .26, h - 482)), 0]; };
const shown = () => sheet.offsetHeight - offset;
function moveSheet(y) { offset = y; document.body.style.setProperty('--y', y + 'px'); buttons(); }
// Knöpfe auf der Karte weichen, sobald die Liste nach oben kommt
function buttons() { const s = stops(); $('here').classList.toggle('weg', !mapMoved || !wide.matches && offset < (s[0] + s[1]) / 2); $('locate').classList.toggle('weg', !wide.matches && offset < s[1] * .7); }
function away(on) { mapMoved = on; buttons(); }
function snap(i, now) { step = i; if (now) document.body.classList.add('drag'); moveSheet(wide.matches ? 0 : stops()[i]); if (now) requestAnimationFrame(() => document.body.classList.remove('drag')); }
{
  let from = null, moved = false, last = 0, speed = 0;
  const g = $('grip');
  g.onpointerdown = e => { if (wide.matches) return; from = { y: e.clientY, o: offset }; moved = false; last = e.clientY; speed = 0; g.setPointerCapture(e.pointerId); };
  g.onpointermove = e => {
    if (!from) return;
    const dy = e.clientY - from.y; if (Math.abs(dy) > 5) moved = true;
    speed = .6 * speed + .4 * (e.clientY - last); last = e.clientY;
    if (moved) { document.body.classList.add('drag'); moveSheet(Math.max(0, Math.min(stops()[0], from.o + dy))); }
  };
  const end = () => {
    if (!from) return; from = null; document.body.classList.remove('drag'); if (!moved) return;
    const s = stops(), goal = offset + speed * 14; snap(s.reduce((b, y, i) => Math.abs(y - goal) < Math.abs(s[b] - goal) ? i : b, 0));
  };
  g.onpointerup = end; g.onpointercancel = end;
  g.onclick = () => { if (!moved) snap(step === 2 ? 1 : step + 1); moved = false; };
}
addEventListener('resize', () => { snap(step, true); map?.resize(); });
// Fotos im Detail bleiben beim Scrollen etwas zurück
$('detail').addEventListener('scroll', () => { $('detail').style.setProperty('--par', Math.min(200, $('detail').scrollTop) * .4 + 'px'); });

// Sonnenzeiten für den eigenen Standort
const hm = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
function sunline() {
  if (!pos) return;
  const now = Date.now(), a = [-1, 0, 1].map(d => Extra.sun(now + d * 864e5, pos.lat, pos.lon)).filter(Boolean);
  const next = a.flatMap(s => [[s.rise, 'Sonnenaufgang'], [s.set, 'Sonnenuntergang']]).filter(x => x[0] > now).sort((x, y) => x[0] - y[0])[0];
  if (!next) return;
  const m = Math.round((next[0] - now) / 6e4), rest = m < 60 ? `${m} Min` : `${Math.floor(m / 60)} Std ${m % 60 ? m % 60 + ' Min' : ''}`.trim();
  $('sun').replaceChildren(el('b', '', `${next[1]} ${hm(next[0])}`), el('span', '', `in ${rest}`)); $('sun').hidden = false;
  document.documentElement.dataset.sky = next[1] === 'Sonnenaufgang' ? 'nacht' : m < 75 ? 'abend' : 'tag';
}
setInterval(sunline, 60000);

// Radar: Orte nach Richtung und Entfernung. Mit Kompass dreht sich die Scheibe mit dem Handy.
let blips = [], spin = null, compass = false;
function radarDraw(items) {
  const g = $('dial'), here = own && pos ? pos : center;
  g.replaceChildren(); spin = svg('g', { id: 'spin' }); g.append(spin);
  for (const r of [31, 62, 93]) spin.append(svg('circle', { r, class: 'ring' }));
  for (let a = 0; a < 360; a += 10) spin.append(svg('line', { y1: -93, y2: a % 30 ? -90.5 : -87, transform: `rotate(${a})`, class: 'tick' }));
  ['N', 'O', 'S', 'W'].forEach((t, i) => spin.append(svg('text', { x: [0, 77, 0, -77][i], y: [-77, 0, 77, 0][i], class: i ? 'wind' : 'wind north' }, t)));
  g.append(svg('path', { d: 'M0-7 5 6 0 3-5 6z', class: 'self' }));
  if (!here) { blips = []; $('cards').replaceChildren(el('p', 'notice', 'Tippt oben auf „Standort“, dann zeigt das Radar, was um euch herum liegt.')); $('ahead').textContent = ''; return; }
  // Alles ungefiltert wären hier nur die nächsten Imbisse und Läden. Die gibt es auf dem Radar über ihren eigenen Filter
  if (cat === 'alle') items = items.filter(p => !p.art && !['essen', 'cafe'].includes(p.cat));
  // Wurzel-Skala, damit nahe Orte nicht in der Mitte zusammenkleben
  const next = items.slice(0, 40), reach = Math.min(radius, Math.max(300, ...next.map(p => Logic.dist(here, p))));
  blips = next.map(p => {
    const b = Extra.bearing(here, p), r = Math.max(11, Math.sqrt(Math.min(1, Logic.dist(here, p) / reach)) * 90), x = Math.sin(b * Math.PI / 180) * r, y = -Math.cos(b * Math.PI / 180) * r;
    const c = svg('circle', { cx: x, cy: y, r: 3.6, class: 'blip' }); spin.append(c); return { p, b, x, y, c };
  });
  if (!blips.some(q => q.p.id === sel)) sel = blips[0]?.p.id ?? null;
  $('cards').replaceChildren(...(blips.length ? blips.map(q => {
    const b = el('button', 'card'), pic = picture(q.p), mid = el('span', 'mid'); b.dataset.id = q.p.id;
    mid.append(el('span', 't', q.p.name), el('span', 's', `${Logic.fmt(Logic.dist(here, q.p))} nach ${Extra.wind(q.b)}`)); b.append(pic, mid);
    b.onclick = () => { if (sel === q.p.id) open(q.p, pic); else choose(q.p.id, true); }; return b;
  }) : [el('p', 'notice', state === 'loading' ? 'Orte werden geladen …' : 'Hier ist nichts dabei. Stellt den Umkreis größer oder wählt „Alles“.')]));
  choose(sel, true, true); turnRadar();
}
function choose(id, scroll, now) {
  sel = id;
  for (const q of blips) q.c.classList.toggle('on', q.p.id === id);
  for (const c of $('cards').children) { const on = c.dataset.id === String(id); c.classList.toggle('on', on); if (on && scroll) $('cards').scrollTo({ left: c.offsetLeft - ($('cards').clientWidth - c.offsetWidth) / 2, behavior: now || calm.matches ? 'auto' : 'smooth' }); }
}
let settle = 0;
$('cards').addEventListener('scroll', () => { clearTimeout(settle); settle = setTimeout(() => {
  const box = $('cards'), m = box.scrollLeft + box.clientWidth / 2; let best = null, d = 1e9;
  for (const c of box.children) if (c.dataset.id) { const x = Math.abs(c.offsetLeft + c.offsetWidth / 2 - m); if (x < d) { d = x; best = c; } }
  if (best) choose(+best.dataset.id);
}, 90); });
$('dial').addEventListener('click', e => {
  const m = $('dial').getScreenCTM(); if (!m || !blips.length) return;
  const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), a = (heading || 0) * Math.PI / 180, x = q.x * Math.cos(a) - q.y * Math.sin(a), y = q.x * Math.sin(a) + q.y * Math.cos(a);
  const hit = blips.map(b => [Math.hypot(b.x - x, b.y - y), b]).sort((s, t) => s[0] - t[0])[0]; if (hit[0] < 22) choose(hit[1].p.id, true);
});
function turnRadar() {
  spin?.setAttribute('transform', `rotate(${-(heading || 0)})`);
  spin?.querySelectorAll('.wind').forEach(t => t.setAttribute('transform', `rotate(${heading || 0} ${t.getAttribute('x')} ${t.getAttribute('y')})`));
  if (!blips.length) return;
  if (heading == null) { $('ahead').textContent = 'Oben ist Norden'; return; }
  const q = blips.filter(b => Math.abs(Extra.turn(b.b, heading)) < 12)[0];
  if (q && q.p.id !== facing) choose(q.p.id, true); facing = q?.p.id;
  $('ahead').textContent = q ? `Vor euch: ${q.p.name}` : `Ihr schaut nach ${Extra.wind(heading)}`;
}
let turning = false, facing;
function onTurn(e) {
  const h = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : e.absolute && e.alpha != null ? 360 - e.alpha : null;
  if (h == null || !isFinite(h)) return;
  heading = heading == null ? h : (heading + Extra.turn(h, heading) * .25 + 360) % 360;
  if (turning) return; turning = true;
  requestAnimationFrame(() => { turning = false; if (tab === 'radar') turnRadar(); else document.querySelectorAll('.arrow').forEach(a => { a.style.rotate = a.dataset.b - heading + 'deg'; }); });
}
async function startCompass() {
  if (compass || !window.DeviceOrientationEvent) return;
  try { if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') return; } catch { return; }
  compass = true;
  addEventListener('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', onTurn);
}

// Überrasch uns
let rolling = false;
$('dice').onclick = async () => {
  if (rolling) return; barTo(2);
  let a = visible(); if (!a.length) { barTo(barHome()); return toast(center ? 'Hier ist gerade nichts zum Auslosen' : 'Gebt zuerst euren Standort frei'); }
  const good = a.filter(p => p.top || info.get(p.id)?.thumb); if (good.length > 2) a = good;
  const goal = a[Math.floor(Math.random() * a.length)];
  if (calm.matches || a.length < 3) { barTo(barHome()); return open(goal, $('dice')); }
  rolling = true; $('dice').classList.add('spin'); $('roll').hidden = false;
  for (let i = 0; i < 15; i++) { $('rollname').textContent = i === 14 ? goal.name : a[Math.floor(Math.random() * a.length)].name; $('rollname').classList.toggle('hit', i === 14); await new Promise(r => setTimeout(r, i === 14 ? 520 : 45 + i * i)); }
  $('roll').hidden = true; $('dice').classList.remove('spin'); rolling = false; barTo(barHome()); open(goal, $('dice'));
};

// Flüssige Menüleiste: Beim Tippen springt die Kugel im Bogen zum Ziel, die Leiste glättet sich und gibt bei der Landung nach. Mit dem Finger rollt sie mit.
const bar = document.querySelector('nav'), tabs = [...bar.querySelectorAll('button')];
let bx = 0, bv = 0, goal = 0, busy = false, before = 0;
let lift = 0, dent = 1, hop = null; // Höhe der Kugel, Tiefe der Mulde (0 = glatt), laufender Sprung
const barHome = () => Math.max(0, tabs.findIndex(b => b.dataset.tab === tab));
const mid = i => (i + .5) * bar.clientWidth / 5;
function barDraw() {
  const W = bar.clientWidth, w = 50, fast = Math.min(1, Math.abs(bv) / 1800), d = 35 * dent * (1 - .45 * fast), x = bx, y = 14;
  bar.querySelector('#wave path').setAttribute('d', `M-60 ${y}H${x - w}C${x - w * .5} ${y} ${x - w * .62} ${y + d} ${x} ${y + d}S${x + w * .5} ${y} ${x + w} ${y}H${W + 60}V200H-60Z`);
  $('ball').style.transform = `translate(${x - 26}px,${fast * 13 + lift}px) scale(${1 + fast * .22},${1 - fast * .2})`;
  tabs.forEach((b, i) => { const k = Math.max(0, 1 - Math.abs(mid(i) - x) / 40) * Math.max(0, Math.min(1, dent)); b.firstElementChild.style.transform = `translateY(${-17 * k + fast * 13 * k + Math.max(0, lift) * k}px) scale(${1 + .1 * k})`; b.classList.toggle('up', k > .5); });
}
function barTick(t) {
  let dt = Math.min(.032, (t - before) / 1000 || .016); before = t;
  for (let n = 0; n < 4; n++) { bv += ((goal - bx) * 330 - bv * 21) * dt / 4; bx += bv * dt / 4; }
  if (hop) { busy = false; return; }
  if (Math.abs(goal - bx) < .3 && Math.abs(bv) < 4) { bx = goal; bv = 0; busy = false; } else requestAnimationFrame(barTick);
  barDraw();
}
function barMove(x) { hop = null; lift = 0; dent = 1; goal = x; if (calm.matches) { bx = x; bv = 0; barDraw(); } else if (!busy) { busy = true; before = performance.now(); requestAnimationFrame(barTick); } }
function barTo(i) {
  const x = mid(i); if (calm.matches || Math.abs(x - bx) < 3) return barMove(x);
  if (hop && goal === x) return;
  hop = { from: bx, low: lift, deep: dent, t: performance.now() }; goal = x; bv = 0; busy = false; requestAnimationFrame(barHop);
}
function barHop(now) {
  if (!hop) return;
  const t = Math.min(1, Math.max(0, now - hop.t) / 720), a = Math.min(1, t / .58), e = a < .5 ? 2 * a * a : 1 - 2 * (1 - a) ** 2, u = Math.max(0, t - .5) / .5;
  bx = hop.from + (goal - hop.from) * e;
  lift = t < .58 ? hop.low * (1 - a) - 38 * Math.sin(Math.PI * a) : 9 * Math.exp(-7 * (t - .58)) * Math.sin((t - .58) / .42 * Math.PI * 2) * (1 - t) * 2;
  dent = t < .16 ? hop.deep * (1 - t / .16) : u ? 1 - Math.exp(-5.5 * u) * Math.cos(9 * u) * (1 - u * u) : 0;
  if (t === 1) { hop = null; lift = 0; dent = 1; bx = goal; } else requestAnimationFrame(barHop);
  barDraw();
}
{
  let from = null, slid = false;
  bar.onpointerdown = e => { from = e.clientX; slid = false; };
  bar.onpointermove = e => { if (from == null) return; if (!slid && Math.abs(e.clientX - from) > 8) { slid = true; bar.setPointerCapture(e.pointerId); } if (slid) barMove(Math.max(mid(0), Math.min(mid(4), e.clientX - bar.getBoundingClientRect().left))); };
  bar.onpointerup = e => { if (from == null) return; from = null; if (!slid) return; const b = tabs[Math.max(0, Math.min(4, Math.floor((e.clientX - bar.getBoundingClientRect().left) / bar.clientWidth * 5)))]; setTimeout(() => { slid = false; if (b.dataset.tab === tab) barTo(barHome()); else b.click(); }); };
  bar.onpointercancel = () => { from = null; slid = false; barTo(barHome()); };
  bar.addEventListener('click', e => { if (slid) { e.stopPropagation(); e.preventDefault(); } }, true);
}
addEventListener('resize', () => { hop = null; lift = 0; dent = 1; bx = goal = mid(barHome()); bv = 0; barDraw(); });


let leaving = null;
function radarShow(on) {
  const e = $('radar'); if (on) { leaving?.cancel(); leaving = null; if (e.hidden) { e.hidden = false; move(e, [{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], 460); } return; }
  if (e.hidden || leaving) return; leaving = move(e, [{ opacity: 1 }, { opacity: 0 }], 320); if (!leaving) { e.hidden = true; return; }
  leaving.onfinish = () => { e.hidden = true; leaving = null; };
}
function tabTo(t) {
  const change = t !== tab, back = tab;
  tab = t; cat = change ? 'alle' : cat;
  document.body.dataset.tab = t; barTo(barHome());
  document.querySelectorAll('nav [data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === t));
  radarShow(t === 'radar');
  if (change) $('scroll').scrollTop = 0;
  if (t === 'radar') { $('radar').prepend($('filters')); snap(0); cat = change && back === 'search' && Logic.CATS.some(c => c[0] === rub) ? rub : cat; } else { $('finder').after($('filters')); }
  if (t === 'saved') details(saved.map(p => p.id)).catch(() => {});
  if (nights()) moreBars();
  if (t === 'saved') status(saved.length === 1 ? '1 gemerkter Ort' : saved.length + ' gemerkte Orte');
  else if (state === 'idle') status(t === 'search' ? 'Wonach ist euch?' : 'Was gibt es bei euch in der Nähe?'); else summary();
  draw(true);
}
document.querySelectorAll('nav [data-tab]').forEach(b => b.onclick = () => {
  const t = b.dataset.tab;
  if (t === 'radar') startCompass();
  if (t === 'radar' && !center) locate();
  // Noch einmal auf „In der Nähe“: zurück zum eigenen Standort. Auf „Suche“: zurück zu den Rubriken.
  if (t === 'near' && (!own || t === tab)) locate();
  if (t === 'search' && t === tab) { rub = find = $('q').value = ''; towns(); $('scroll').scrollTop = 0; }
  const change = t !== tab; tabTo(t); if (change && t !== 'radar' && step === 0) snap(1);
});

// Einzelner Ort
const wikiUrl = p => { if (p.src) return p.src; if (Logic.isOsm(p.id)) return Logic.osmUrl(p.id); const de = info.get(p.id)?.de; return de ? 'https://de.wikipedia.org/wiki/' + encodeURIComponent(de) : 'https://en.wikipedia.org/?curid=' + p.id; };
const place = p => p.addr && !Logic.isOsm(p.id) ? encodeURIComponent(`${p.name}, ${p.addr}, ${p.city || 'Cape Town'}`) : `${p.lat},${p.lon}`;
function facts(p) {
  const r = ref(), rows = [['Rubrik', p.kind ? Nacht.label(p) : sort(p)]];
  if (r) {
    const m = Logic.dist(r, p); rows.push([own || pos ? 'Entfernung' : 'Vom Kartenpunkt', Logic.fmt(m)], ['Richtung', Extra.wind(Extra.bearing(r, p))]);
    if (pos && m < 5000) rows.push(['Zu Fuß', 'ca. ' + Math.max(1, Math.round(m * 1.3 / 80)) + ' Min']);
  }
  const h = p.plan && Nacht.status(p, new Date()); if (h) rows.push([h.open ? 'Jetzt offen' : 'Gerade zu', h.text.replace('Offen bis', 'Bis')]);
  $('d-meta').replaceChildren(...rows.map(([k, v]) => { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); return d; }));
}
// Musik, Preisgefühl und Besonderheiten. Ohne Angaben bleibt der Block weg.
function feel(p) {
  const d = Info.get(p), more = p.kind ? Nacht.extras(p) : [], box = $('d-info'); box.replaceChildren(); box.hidden = !d && !more.length; if (box.hidden) return;
  const row = (k, v) => { const x = el('div', 'line'); x.append(el('span', 'k', k), el('span', 'v', v)); box.append(x); };
  if (d?.level) { const x = el('div', 'price'), b = el('b', '', euro(d.level)); b.append(el('i', '', '€€€'.slice(d.level))); b.setAttribute('aria-hidden', 'true'); x.append(b, el('span', '', 'Preise: ' + d.word)); box.append(x); }
  if (d?.music) row('Musik', d.music);
  if (d?.entry) row('Eintritt', d.entry);
  if (d?.drinks) row('Drinks', d.drinks);
  if (more.length) { const t = el('div', 'tags'); more.forEach(m => t.append(el('span', '', m))); box.append(t); }
  if (d?.level) box.append(el('p', 'note', d.own ? 'Grobe Schätzung, Stand Dezember 2026.' : 'Übliche Preise für diese Art von Laden in der Stadt, nicht für diesen einzeln geprüft.'));
}
const mapsUrl = p => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([p.name, p.addr || (p.kind ? '' : p.en && p.en !== p.name ? p.en : ''), p.addr && /\d{5}/.test(p.addr) ? '' : p.city || Nacht.city(p)?.name || `${p.lat},${p.lon}`].filter(Boolean).join(', '));

// Die Ansicht wächst langsam aus der angetippten Kachel und schrumpft beim Schließen dorthin zurück
let from = null, grow = null;
function frames() {
  const d = $('detail'), t = from?.isConnected && from.offsetParent ? from.getBoundingClientRect() : null, W = d.offsetWidth, H = d.offsetHeight, x = d.offsetLeft, y = d.offsetTop, end = getComputedStyle(d).borderRadius;
  if (!t || t.bottom < 0 || t.top > innerHeight) return [{ transform: 'translateY(90px) scale(.94)', opacity: 0, clipPath: `inset(0 0 0 0 round ${end})` }, { transform: 'none', opacity: 1, clipPath: `inset(0 0 0 0 round ${end})` }];
  const k = t.width / W, cut = Math.max(0, H - t.height / k), round = parseFloat(getComputedStyle(from).borderTopLeftRadius) || 0;
  return [{ transform: `translate(${t.left - x}px,${t.top - y}px) scale(${k})`, clipPath: `inset(0 0 ${cut}px 0 round ${Math.min(round, t.width / 2) / k}px)` }, { transform: 'none', clipPath: `inset(0 0 0px 0 round ${end})` }];
}
function openUp(pic) {
  const d = $('detail'); from = pic?.closest('.pin,.tile,.card') || pic || null;
  if (!d.open) d.showModal(); d.scrollTop = 0; if (calm.matches) return;
  grow?.cancel(); d.classList.add('grow'); grow = d.animate(frames(), { duration: 820, easing: 'cubic-bezier(.5,0,.12,1)', fill: 'backwards' });
  grow.onfinish = () => d.classList.remove('grow');
}
function closeUp() {
  const d = $('detail'); if (!d.open || d.classList.contains('shrink')) return; if (calm.matches) return d.close();
  grow?.cancel(); d.classList.remove('grow'); d.classList.add('shrink'); d.scrollTo({ top: 0 });
  grow = d.animate(frames().reverse(), { duration: 520, easing: 'cubic-bezier(.45,0,.15,1)', fill: 'forwards' });
  grow.onfinish = () => { d.close(); d.classList.remove('shrink'); grow.cancel(); grow = null; };
}

async function open(p, pic) {
  current = p; $('d-img').dataset.bad = '';
  const paint = () => {
    const ph = $('d-img').dataset.bad ? mood(p) : photo(p);
    if ($('d-img').getAttribute('src') !== ph.src) $('d-img').src = ph.src;
    $('d-img').classList.toggle('flip', !!ph.flip); $('d-mood').hidden = !ph.mood; $('d-img').alt = ph.mood ? '' : 'Foto bei Wikimedia öffnen';
    if (ph.mood) $('d-photo').removeAttribute('href'); else $('d-photo').href = ph.page + encodeURIComponent(ph.file);
    $('d-credit').textContent = ph.mood ? 'Bild oben: Illustration, nicht der Ort selbst' : 'Foto antippen für Urheber und Lizenz';
    const over = (p.art || p.ort) && p.id <= -7e14; $('d-tel').hidden = !p.tel; if (p.tel) $('d-tel').href = 'tel:' + p.tel; $('d-wiki').href = over ? 'https://docs.overturemaps.org/attribution/' : wikiUrl(p); $('d-wiki').textContent = over ? 'Kartendaten: Overture Maps' : p.src ? 'Empfohlen von ' + new URL(p.src).hostname.replace('www.', '') : Logic.isOsm(p.id) ? 'Eintrag bei OpenStreetMap' : 'Bei Wikipedia weiterlesen';
  };
  $('d-img').onerror = () => { if (!$('d-img').dataset.bad) { $('d-img').dataset.bad = 1; paint(); } };
  $('d-title').textContent = p.name; facts(p); feel(p);
  $('d-text').textContent = p.ort ? Orte.text(p) + (p.addr ? '\n\n' + p.addr : '') : p.art ? Laden.text(p) + '\n\nÖffnungszeiten kenne ich hier nicht. Schaut vor dem Losgehen bei Google Maps nach.' + (p.addr ? '\n\n' + p.addr : '') : p.text || p.kind ? (Logic.isOsm(p.id) ? 'Aus OpenStreetMap, nicht von uns ausgewählt. Schaut vorher nach, was dort läuft und ob offen ist.' : p.text) + (p.addr ? '\n\n' + p.addr + (p.ca ? ' (Punkt auf der Karte ungefähr)' : '') : '') : 'Beschreibung wird geladen …';
  $('d-route').href = `https://www.google.com/maps/dir/?api=1&destination=${place(p)}`; $('d-maps').href = mapsUrl(p);
  $('d-web').hidden = !/^https?:/.test(p.web || ''); if (p.web) $('d-web').href = p.web;
  mark(); paint(); openUp(pic);
  try {
    await details([p.id]); if (current !== p) return; paint();
    if (p.text || p.kind || p.art || p.ort) return;
    const de = info.get(p.id)?.de;
    const j = await api(de ? API_DE : API, { ...(de ? { titles: de } : { pageids: String(p.id) }), prop: 'extracts', exintro: '1', explaintext: '1', exsentences: '4', redirects: '1' });
    if (current !== p) return;
    const t = j.query?.pages?.[0]?.extract?.trim();
    $('d-text').textContent = t ? (de ? t : t + '\n(Nur auf Englisch vorhanden)') : 'Zu diesem Ort gibt es keine Kurzbeschreibung.';
  } catch { if (current === p && !p.text && !p.kind && !p.art && !p.ort) $('d-text').textContent = 'Die Beschreibung lässt sich gerade nicht laden.'; }
}

const isSaved = p => saved.some(s => s.id === p.id);
function keep(p) {
  saved = isSaved(p) ? saved.filter(s => s.id !== p.id) : [...saved, p.id < 0 ? { ...p } : { id: p.id, name: p.name, lat: p.lat, lon: p.lon, en: p.en || '', cat: p.cat, text: p.text }];
  store('saved', saved); toast(isSaved(p) ? 'Gemerkt' : 'Nicht mehr gemerkt'); if (tab === 'saved') tabTo('saved');
}
function mark() { $('d-save').textContent = isSaved(current) ? 'Gemerkt ✓' : 'Merken'; }
$('d-save').onclick = () => { keep(current); mark(); draw(); };
async function share(title, text) {
  if (navigator.share) { try { await navigator.share({ title, text }); } catch (e) { if (e.name !== 'AbortError') toast('Teilen hat nicht geklappt'); } return; }
  try { await navigator.clipboard.writeText(text); toast('Kopiert'); } catch { toast('Teilen geht in diesem Browser nicht'); }
}
$('d-share').onclick = () => share(current.name, `${current.name}\nhttps://www.google.com/maps/search/?api=1&query=${place(current)}`);
$('sharelist').onclick = () => share('Unsere Merkliste', `Unsere Merkliste: ${saved.map(s => s.name).join(', ')}\n${location.href.split('#')[0]}#liste-${Logic.encode(saved)}`);
$('importlist').onclick = () => { $('p-text').value = ''; $('paste').showModal(); };
function merge(rows) {
  const add = rows.filter((r, i) => (r.id > 0 || pickById.has(r.id) || Logic.isOsm(r.id)) && !isSaved(r) && rows.findIndex(x => x.id === r.id) === i).map(r => ({ ...r, ...(Logic.isOsm(r.id) ? { ...(Orte.catOf(r.id) ? { cat: Orte.catOf(r.id), ort: true, city: Nacht.city(r)?.name } : r.id <= -7e14 ? { cat: 'laden', art: 's' } : { cat: 'bars', kind: 'b', flags: '' }), ...[...cities.values(), ...markets.values()].flat().find(q => q.id === r.id) } : {}), ...(pickById.get(r.id) || {}) }));
  saved = [...saved, ...add]; store('saved', saved); tabTo('saved');
  toast(add.length === 1 ? '1 Ort übernommen' : add.length ? add.length + ' Orte übernommen' : 'Alles schon auf der Liste');
}
$('p-ok').onclick = () => { const r = Logic.decode($('p-text').value); if (!r) return toast('Darin steckt keine Merkliste'); $('paste').close(); Promise.allSettled(r.some(x => x.id <= -7e14) ? Nacht.CITY.map(loadMarket) : []).then(() => merge(r)); };

document.querySelectorAll('dialog').forEach(d => {
  const shut = d.id === 'detail' ? closeUp : () => d.close();
  d.querySelector('[data-close]').onclick = shut;
  d.addEventListener('click', e => { if (e.target === d) shut(); });
  d.addEventListener('cancel', e => { e.preventDefault(); shut(); });
});
$('detail').addEventListener('close', () => { current = null; });
let tt; function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2600); }

$('locate').onclick = locate;
snap(1, true); bx = goal = mid(0); barDraw();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
const shared = Logic.decode(location.hash);
if (shared) { history.replaceState(null, '', location.pathname); merge(shared); }
else { draw(); if (load('ok', false)) locate(); }
}
