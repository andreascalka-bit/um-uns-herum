// Reine Funktionen ohne Oberfläche, damit sie sich testen lassen.
const Logic = (() => {
  const CATS = [
    ['bars', 'Nightlife & Bars', /(?!)/],
    ['natur', 'Natur', /\b(nature|natural|reserve|park|garden|gardens|botanical|forest|mountain|hill|peak|lake|river|waterfall|cave|island|wetlands?|valley|canyon|gorge|cape|headland|promontory|conservation|vlei|zoo|sanctuary|volcano|glacier|geological)\b/i],
    ['strand', 'Strand', /\b(beach|beaches|bay|coast|surf|lagoon|tidal pool)\b/i],
    ['kultur', 'Kultur', /\b(museum|gallery|theatre|theater|opera|concert hall|aquarium|art|arts|planetarium|sculpture|observatory)\b/i],
    ['geschichte', 'Geschichte', /\b(castle|fort|fortress|palace|manor|historic|historical|heritage|monument|memorial|statue|church|cathedral|mosque|synagogue|temple|abbey|chapel|monastery|lighthouse|ruins?|archaeological|mill|city hall|town hall|cenotaph|battery|landmark|tower|house museum)\b/i],
    ['mehr', 'Genuss & Plätze', /\b(square|wine|winery|vineyards?|market|waterfront|pier|harbour|harbor|promenade|cableway|cable car|bridge|brewery|observation|ferris wheel|estate)\b/i],
    ['laden', 'Einkaufen', /(?!)/],
    ...(typeof Orte === 'undefined' ? [] : Orte.CATS.map(c => [c[0], c[1], /(?!)/]))
  ];
  const NO = /\b(schools?|college|university|academy|railway station|metro station|metrorail|bus station|train station|suburb|neighbou?rhood|place in|town in|city in|township|municipality|ward|district of|company|agency|broadcaster|radio|newspaper|television|hospital|clinic|consulate|embassy|diocese|archdiocese|massacre|bombing|murder|shooting|crash|disaster|killing|attack|riots?|fire|earthquake|festival|football club|cricket club|rugby club|golf club|sports|stadium|ground|racecourse|mall|shopping|military base|naval base|prison|constituency|cooperative|consortium|organi[sz]ation|association|government|department|station|airport|power plant|protest|battle|siege|event|person|electoral|cemetery|authority|club|hotel|skyscraper|high-rise|residential area|informal settlement|former theatre|was a theatre|exhibition|institute|group of|logo)\b/i;

  function category(title, desc) {
    const text = title + ' . ' + (desc || '');
    if (NO.test(text)) return null;
    const own = clean(desc || '');
    if (/\bmuseums?\b/i.test(own) && !/garden|house museum|castle|fort/i.test(own)) return 'kultur';
    if (/\bbridge\b/i.test(own)) return 'mehr';
    // Die Beschreibung zählt vor dem Namen, denn "Bertram House" sagt weniger als "museum in Cape Town".
    for (const src of [clean(desc || ''), clean(title)])
      for (const [id, , re] of CATS) if (re.test(src)) return id;
    return null;
  }
  // Wahrzeichen, die in keine Rubrik fallen, etwa Tore, Parlamente oder Fernsehtürme. Nur für die bekanntesten Orte gedacht.
  function famous(title, desc) {
    const d = desc || ''; if (/^\d|\b(company|station|university|district|quarter|borough|club)\b/i.test(d.replace(/opera company/i, 'opera'))) return category(title, d);
    if (/^[^,]*\b(gate|triumphal arch|seat of the .*parliament|crossing point|barrier around|city walls?)\b/i.test(d)) return 'geschichte';
    if (/\b(television|tv|observation|telecommunications) tower\b/i.test(d) || /^([\w-]+ ){0,2}(street|boulevard|avenue|pedestrian zone)\b/i.test(d)) return 'mehr';
    if (/\b(opera|opera house|exhibition space|concert venue|cultural cent(er|re))\b/i.test(d)) return 'kultur';
    return category(title, d);
  }
  // Ortsnamen wie "Cape Town" oder "Hout Bay" am Ende dürfen keine Kategorie auslösen.
  const clean = s => s.replace(/\bCape (Town|Peninsula|Province|Flats)\b/gi, '').replace(/\bWestern Cape\b/gi, '').replace(/\s\([^)]*\)$/, '').replace(/,.*$/, '').replace(/\s(in|on|near|at|of the city of)\s.*$/i, '');

  function dist(a, b) {
    const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2), y = Math.sin((b.lon - a.lon) * r / 2);
    return 12742000 * Math.asin(Math.sqrt(x * x + Math.cos(a.lat * r) * Math.cos(b.lat * r) * y * y));
  }
  function fmt(m) {
    if (m < 1000) return Math.max(10, Math.round(m / 10) * 10) + ' m';
    const km = m / 1000;
    return km.toLocaleString('de-DE', { maximumFractionDigits: km < 10 ? 1 : 0 }) + ' km';
  }
  // Clubs aus OpenStreetMap (über die Photon-Suche). Rotlicht und Karaoke sind dort auch als "nightclub" eingetragen.
  const NOCLUB = /table ?-?dance|lap ?-?dance|strip|gentlem|pussy|swinger|eroti[ck]|escort|bordell|brothel|\bfkk\b|adult|\bktv\b|karaoke|frivol|teazers|mavericks|sauna|event ?location|shisha|hookah/i;
  const norm = s => s.normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\b(club|berlin|bar|cape town)\b/g, '').replace(/ |club$/g, '');
  function same(a, b) {
    const x = norm(a.name), y = norm(b.name);
    if (!x || !y) return false;
    return x === y ? dist(a, b) < 300 : Math.min(x.length, y.length) > 3 && (x.includes(y) || y.includes(x)) && dist(a, b) < 150;
  }
  const TYPES = ['N', 'W', 'R'];
  const osmId = (t, id) => -(id * 4 + TYPES.indexOf(t) + 1000);
  const isOsm = id => id <= -1000;
  function osmUrl(id) { const n = -id - 1000; return `https://www.openstreetmap.org/${['node', 'way', 'relation'][n % 4] || 'node'}/${Math.floor(n / 4)}`; }
  const CLUB = 'Aus OpenStreetMap';
  function clubs(json, known) {
    const out = [];
    for (const f of json?.features || []) {
      const p = f.properties || {}, [lon, lat] = f.geometry?.coordinates || [];
      if (typeof p.name !== 'string' || !p.name || NOCLUB.test(p.name) || !okNum(lat, 90) || !okNum(lon, 180) || !TYPES.includes(p.osm_type) || !Number.isInteger(p.osm_id)) continue;
      const c = { id: osmId(p.osm_type, p.osm_id), name: p.name.slice(0, 120), lat, lon, cat: 'bars', text: [CLUB, p.district || p.city].filter(Boolean).join(' · ') };
      const street = [p.street, p.housenumber].filter(Boolean).join(' '), city = [p.postcode, p.city].filter(Boolean).join(' ');
      if (street) c.addr = [street, city].filter(Boolean).join(', ');
      if (![...known, ...out].some(k => same(k, c))) out.push(c);
    }
    return out;
  }
  const okNum = (n, max) => typeof n === 'number' && isFinite(n) && Math.abs(n) <= max;
  function encode(places) {
    const bytes = new TextEncoder().encode(JSON.stringify(places.map(p => [p.id, p.name, +p.lat.toFixed(5), +p.lon.toFixed(5), p.en || ''])));
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decode(text) {
    const m = /#liste-([\w-]+)/.exec(text);
    if (!m) return null;
    try {
      const raw = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
      const rows = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
      return rows.filter(r => Array.isArray(r) && Number.isInteger(r[0]) && r[0] !== 0 && typeof r[1] === 'string' && okNum(r[2], 90) && okNum(r[3], 180))
        .slice(0, 300).map(r => ({ id: r[0], name: r[1].slice(0, 120), lat: r[2], lon: r[3], en: typeof r[4] === 'string' ? r[4].slice(0, 200) : '' }));
    } catch { return null; }
  }
  return { CATS, CLUB, NOCLUB, norm, same, osmId, category, famous, dist, fmt, clubs, isOsm, osmUrl, encode, decode };
})();
if (typeof module !== 'undefined') module.exports = Logic;
