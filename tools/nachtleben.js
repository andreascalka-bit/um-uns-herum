// Macht aus einer Overpass-Antwort (out tags center) die kompakten Dateien in data/.
// Aufruf: NODE_PATH=<Ordner mit opening_hours> node tools/nachtleben.js <roh.json> <ziel.json> <de|za>
// Abfrage: nwr[amenity~"^(bar|pub|nightclub|biergarten|music_venue)$"][name]; nwr[leisure=dance][name]; nwr[live_music=yes][name]
const fs = require('fs'), path = require('path'), Hours = require('opening_hours');
const Logic = require('../logic.js');
const ALL_BARS = new Function(fs.readFileSync(path.join(__dirname, '../bars.js'), 'utf8') + ';return ALL_BARS')();
const [, , src, dst, cc] = process.argv;
const KIND = { nightclub: 'c', bar: 'b', pub: 'k', biergarten: 'g', music_venue: 'm' };
const mon = new Date(2027, 1, 1), sun = new Date(2027, 1, 8), min = d => Math.round((d - mon) / 6e4);
const plans = [], planNo = new Map(); let bad = 0, season = 0;
function plan(text) {
  if (!text) return -1;
  if (/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|week|easter|SH)\b/.test(text)) { season++; return -1; }
  try {
    const it = new Hours(text, { address: { country_code: cc, state: cc === 'de' ? 'Berlin' : 'Western Cape' } }).getOpenIntervals(mon, sun);
    const w = it.filter(x => !x[2] || /open end/i.test(x[3] || '')).map(x => [min(x[0]), min(x[1])]);
    for (let i = w.length - 1; i > 0; i--) if (w[i][0] <= w[i - 1][1]) { w[i - 1][1] = Math.max(w[i - 1][1], w[i][1]); w.splice(i, 1); }
    if (!w.length) return -1;
    // Über das Wochenende hinaus: letzter Abschnitt geht in den Montag über
    if (w.length > 1 && w[0][0] === 0 && w.at(-1)[1] >= 10080) { w.at(-1)[1] = 10080 + w[0][1]; w.shift(); }
    const key = JSON.stringify(w.flat()); if (!planNo.has(key)) { planNo.set(key, plans.length); plans.push(w.flat()); } return planNo.get(key);
  } catch { bad++; return -1; }
}
const yes = v => v && v !== 'no', web = u => { try { const x = new URL(/^https?:/.test(u) ? u : 'https://' + u); return /^https?:$/.test(x.protocol) ? x.href.slice(0, 160) : ''; } catch { return ''; } };
// Zusätze: r Raucher, n Nichtraucher, k Karte, b nur bar, e Essen, w eigenes Bier, 1 ab 18, 2 ab 21
const extra = t => {
  const card = ['cards', 'credit_cards', 'debit_cards', 'girocard'].map(k => t['payment:' + k]);
  return [/^(yes|dedicated)$/.test(t.smoking || '') ? 'r' : /^(no|outside)$/.test(t.smoking || '') ? 'n' : '', card.some(yes) ? 'k' : card.includes('no') ? 'b' : '', yes(t.food) || t.cuisine ? 'e' : '', yes(t.microbrewery) ? 'w' : '', t.min_age === '18' ? '1' : t.min_age === '21' ? '2' : ''].join('');
};
const rows = [], top = {}, seen = [];
for (const e of JSON.parse(fs.readFileSync(src)).elements) {
  const t = e.tags, c = e.center || e, name = t.name.trim().slice(0, 80);
  if (Logic.NOCLUB.test(name) || t['dance:teaching'] === 'yes' || yes(t['lgbtq:cruising']) || t.access === 'private' || /schule|school|studio|verein/i.test(t.leisure === 'dance' ? name : '')) continue;
  const kind = KIND[t.amenity] || (t.leisure === 'dance' ? 'd' : 'm');
  const flags = [yes(t.outdoor_seating) || kind === 'g' || yes(t.beer_garden) ? 'o' : '', t.indoor_seating === 'no' || (kind === 'g' && !yes(t.indoor_seating)) ? 'x' : '',
    yes(t.live_music) || kind === 'm' ? 'l' : '', yes(t.cocktails) || t.bar === 'cocktail' || yes(t['drink:cocktail']) || /cocktail/i.test(name) ? 'a' : '', yes(t.fee) ? 'f' : '',
    ['primary', 'only', 'yes'].includes(t.lgbtq) || yes(t.gay) ? 'q' : '', yes(t.rooftop) || /rooftop|dachterrasse|sky ?bar/i.test(name) ? 'r' : ''].join('');
  const addr = [[t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '), [t['addr:postcode'], t['addr:city']].filter(Boolean).join(' ')];
  const row = [Logic.osmId({ node: 'N', way: 'W', relation: 'R' }[e.type], e.id), name, +c.lat.toFixed(5), +c.lon.toFixed(5), kind, flags, addr[0] ? addr.filter(Boolean).join(', ') : '', plan(t.opening_hours), web(t.website || t['contact:website'] || t.url || ''), extra(t)];
  const p = { name, lat: c.lat, lon: c.lon }, hit = ALL_BARS.find(b => Logic.same(b, p));
  if (hit) { top[hit.id] = top[hit.id] || row.slice(4, 6).concat(row.slice(7)); continue; }
  if (seen.some(s => Math.abs(s.lat - p.lat) < .003 && Logic.same(s, p))) continue;
  seen.push(p); rows.push(row);
}
fs.writeFileSync(dst, JSON.stringify({ stand: '2026-12-28', plans, top, rows }));
const n = f => rows.filter(f).length;
console.log(dst, rows.length, 'Orte,', Object.keys(top).length, 'ausgewählte ergänzt, mit Zeiten', n(r => r[7] >= 0), 'unlesbar', bad, 'saisonal', season, 'draußen', n(r => r[5].includes('o')), 'live', n(r => r[5].includes('l')), 'Cocktail', n(r => r[5].includes('a')), Math.round(fs.statSync(dst).size / 1024) + ' KB');
console.log(top);
