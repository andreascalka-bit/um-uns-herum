// Nightlife: Rubriken, Filter und Öffnungszeiten. Reine Funktionen, Daten aus data/*.json (OpenStreetMap) und bars.js.
const Nacht = (() => {
  const KIND = { c: 'Club', b: 'Bar', k: 'Kneipe', g: 'Biergarten', m: 'Livemusik', d: 'Tanzlokal' };
  // Kürzel: o draußen, x kein Innenraum, l Livemusik, a Cocktails, t Tanzen, r Dachterrasse, f Eintritt, q queer
  const OWN = { '-1': 'ba', '-2': 'ba', '-3': 'ba', '-4': 'bal', '-5': 'bat', '-6': 'bao', '-7': 'baor', '-8': 'bao', '-9': 'ba', '-10': 'b', '-11': 'ba', '-12': 'ba', '-13': 'ba', '-14': 'bat', '-15': 'bao', '-16': 'ba', '-17': 'b', '-18': 'ba', '-19': 'ba', '-20': 'baort', '-21': 'bor', '-22': 'c', '-23': 'c', '-24': 'co', '-25': 'bat',
    '-101': 'c', '-102': 'c', '-103': 'c', '-104': 'c', '-105': 'co', '-106': 'co', '-107': 'c', '-108': 'c', '-109': 'co', '-110': 'c', '-111': 'c', '-112': 'c', '-113': 'bt', '-114': 'ba', '-115': 'ba', '-116': 'ba', '-117': 'ba', '-118': 'ba', '-119': 'ba', '-120': 'ba', '-121': 'ba', '-122': 'ba' };
  const has = (p, f) => (p.flags || '').includes(f);
  const dance = p => p.kind === 'c' || p.kind === 'd' || has(p, 't');
  const WHAT = [
    ['highlights', 'Highlights', p => p.top || p.kind === 'c' || p.kind === 'm'],
    ['alles', 'Alles', () => true],
    ['tanzen', 'Tanzen & Clubs', dance],
    ['live', 'Livemusik', p => has(p, 'l') || p.kind === 'm'],
    ['cocktails', 'Cocktails', p => has(p, 'a')],
    ['bars', 'Bars', p => p.kind === 'b'],
    ['kneipen', 'Kneipen', p => p.kind === 'k'],
    ['bier', 'Biergärten', p => p.kind === 'g']
  ];
  const HOW = [
    ['offen', 'Jetzt offen', (p, now) => status(p, now)?.open === true],
    ['frei', 'Meist ohne Eintritt', p => 'bkg'.includes(p.kind) && !has(p, 'f')],
    ['raus', 'Draußen', p => has(p, 'o')],
    ['rein', 'Drinnen', p => !has(p, 'x')],
    ['dach', 'Dachterrasse', p => has(p, 'r')],
    ['queer', 'Queer', p => has(p, 'q')]
  ];
  // Zeiten als Minuten seit Montag 0 Uhr: [auf, zu, auf, zu, …], das Ende darf in die nächste Woche reichen
  const week = d => ((d.getDay() + 6) % 7) * 1440 + d.getHours() * 60 + d.getMinutes();
  const hm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const DAY = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  function status(p, now) {
    if (!p.plan) return null;
    const m = week(now), a = p.plan;
    for (let i = 0; i < a.length; i += 2) for (const n of [m, m + 10080]) if (n >= a[i] && n < a[i + 1]) return { open: true, text: a[i + 1] - a[i] >= 10080 ? 'Rund um die Uhr' : `Offen bis ${hm(a[i + 1])}` };
    let best = 1e9; for (let i = 0; i < a.length; i += 2) best = Math.min(best, (a[i] - m + 10080) % 10080);
    const at = (m + best) % 10080, day = Math.floor(at / 1440), today = Math.floor(m / 1440);
    return { open: false, text: `Öffnet ${day === today && best < 1440 ? '' : DAY[day] + ' '}${hm(at)}` };
  }
  function filter(list, what, how, now) {
    const w = WHAT.filter(x => what.includes(x[0])), h = HOW.filter(x => how.includes(x[0]));
    return list.filter(p => (!w.length || w.some(x => x[2](p))) && h.every(x => x[2](p, now)));
  }
  const label = p => [KIND[p.kind] || 'Nightlife', dance(p) && p.kind === 'b' && 'Tanzen', has(p, 'l') && p.kind !== 'm' && 'Livemusik', has(p, 'r') ? 'Dachterrasse' : has(p, 'o') && p.kind !== 'g' && 'draußen'].filter(Boolean).join(' · ');
  const MORE = { r: 'Rauchen erlaubt', n: 'Drinnen rauchfrei', k: 'Karte möglich', b: 'Nur Barzahlung', e: 'Auch Essen', w: 'Eigenes Bier', 1: 'Ab 18', 2: 'Ab 21' };
  const extras = p => [...(p.more || '')].map(k => MORE[k]).concat(has(p, 'l') && 'Livemusik', has(p, 'o') && 'Draußen sitzen', has(p, 'r') && 'Dachterrasse', has(p, 'q') && 'Queer').filter(Boolean);
  function own(b) { const o = OWN[b.id] || 'b'; return { ...b, kind: o[0], flags: o.slice(1) }; }
  // Datei einer Stadt entpacken und die ausgewählten Bars um Zeiten und Webseite ergänzen
  function unpack(j, picks) {
    for (const p of picks) {
      const t = j.top[p.id]; if (!t) continue;
      p.flags = [...new Set(p.flags + t[1].replace('x', ''))].join(''); if (t[2] >= 0) p.plan = j.plans[t[2]]; if (t[3]) p.web = t[3]; if (t[4]) p.more = t[4];
    }
    return j.rows.map(r => { const p = { id: r[0], name: r[1], lat: r[2], lon: r[3], cat: 'bars', kind: r[4], flags: r[5] }; if (r[6]) p.addr = r[6]; if (r[7] >= 0) p.plan = j.plans[r[7]]; if (r[8]) p.web = r[8]; if (r[9]) p.more = r[9]; return p; });
  }
  const CITY = [
    { file: 'data/berlin.json', box: [52.36, 13.10, 52.66, 13.75], events: 'https://de.ra.co/events/de/berlin', name: 'Berlin' },
    { file: 'data/kapstadt.json', box: [-34.40, 18.28, -33.70, 19.00], events: 'https://de.ra.co/events/za/capetown', name: 'Kapstadt' }
  ];
  const city = c => CITY.find(x => c.lat > x.box[0] && c.lat < x.box[2] && c.lon > x.box[1] && c.lon < x.box[3]);
  return { WHAT, HOW, status, filter, label, extras, own, unpack, city, CITY };
})();
if (typeof module !== 'undefined') module.exports = Nacht;
