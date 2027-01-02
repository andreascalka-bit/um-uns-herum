// Essen, Kultur am Abend und Praktisches. Berlin und Kapstadt: data/orte-*.json (Overture Maps), sonst OpenStreetMap über Photon.
const Orte = (() => {
  // Die Reihenfolge steckt in den ids und in tools/orte.py, deshalb nur hinten anfügen
  const CATS = [
    ['essen', 'Restaurants', 'Restaurant', ['amenity:restaurant', 'amenity:fast_food']],
    ['cafe', 'Cafés', 'Café', ['amenity:cafe']],
    ['kino', 'Kino', 'Kino', ['amenity:cinema']],
    ['theater', 'Theater', 'Theater', ['amenity:theatre']],
    ['konzert', 'Konzerte', 'Konzertort', ['amenity:music_venue']],
    ['hotel', 'Hotels', 'Unterkunft', ['tourism:hotel', 'tourism:guest_house']],
    ['geld', 'Geld', 'Bank', ['amenity:atm', 'amenity:bank']],
    ['apotheke', 'Apotheken', 'Apotheke', ['amenity:pharmacy']],
    ['klinik', 'Kliniken', 'Krankenhaus', ['amenity:hospital']],
    ['tanken', 'Tanken', 'Tankstelle', ['amenity:fuel']],
    ['parken', 'Parken', 'Parkplatz', ['amenity:parking']],
    ['taxi', 'Taxi', 'Taxi', ['amenity:taxi']]
  ];
  const ART = {
    essen: { a: 'Afrikanisch', f: 'Fisch', g: 'Steak & Grill', i: 'Italienisch & Pizza', s: 'Asiatisch & Sushi', n: 'Indisch', o: 'Orientalisch', d: 'Deutsch', b: 'Burger & Imbiss', v: 'Vegetarisch' },
    cafe: { c: 'Cafés', f: 'Frühstück', e: 'Eis', s: 'Süßes' },
    hotel: { h: 'Hotels', p: 'Pensionen', o: 'Hostels' },
    geld: { a: 'Geldautomaten', b: 'Banken' }
  };
  const ONE = { cafe: { c: 'Café', f: 'Frühstück', e: 'Eisdiele', s: 'Süßes' }, hotel: { h: 'Hotel', p: 'Pension', o: 'Hostel' }, geld: { a: 'Geldautomat', b: 'Bank' } };
  const FUN = ['essen', 'cafe', 'kino', 'theater', 'konzert'];   // gehören zu „Alles“, Praktisches nur in die eigene Rubrik
  const at = id => CATS.findIndex(c => c[0] === id), has = id => at(id) >= 0;
  const BASE = 2e15, STEP = 3e14, catOf = id => id <= -BASE ? CATS[Math.floor((-id - BASE) / STEP)]?.[0] : null;
  const label = p => ONE[p.cat]?.[p.art2] || ART[p.cat]?.[p.art2] || CATS[at(p.cat)]?.[2] || '';
  const filters = (cat, city) => Object.entries(ART[cat] || {}).filter(([k]) => !(k === 'd' && city === 'Kapstadt'));
  const filter = (list, on) => on.length ? list.filter(p => on.includes(p.art2)) : list;
  const unpack = (j, cat, city) => j.rows.map(r => { const p = { id: -(BASE + at(cat) * STEP + r[0]), name: r[1], lat: r[2], lon: r[3], cat, ort: true, art2: r[4], city }; if (r[5]) p.addr = r[5]; if (r[6]) p.tel = r[6]; if (r[7]) p.web = r[7]; return p; });
  const osm = (p, cat, tag) => { const { kind, flags, ...q } = p; return { ...q, cat, ort: true, text: '', art2: { 'amenity:fast_food': 'b', 'amenity:atm': 'a', 'amenity:bank': 'b', 'tourism:hotel': 'h', 'tourism:guest_house': 'p', 'amenity:cafe': 'c' }[tag] || '' }; };
  const SAFE = 'Öffnungszeiten kenne ich hier nicht. Schaut vor dem Losgehen bei Google Maps nach.';
  function text(p) {
    const kap = p.city === 'Kapstadt';
    if (p.cat === 'klinik') return 'Nicht jedes Haus hat eine Notaufnahme. Im Notfall zuerst die 112 wählen.' + (kap ? ' Den Rettungswagen erreicht ihr dort auch unter 10177.' : '');
    if (p.cat === 'geld') return kap ? 'Nehmt am besten tagsüber einen Automaten in einer Bank oder einem Einkaufszentrum, und lasst euch von niemandem helfen.' : p.art2 === 'a' ? 'Geldautomat.' : SAFE;
    if (p.cat === 'taxi') return 'Am besten vorher anrufen.' + (kap ? ' In Kapstadt sind Uber und Bolt meist einfacher.' : '');
    if (p.cat === 'tanken') return kap ? 'In Südafrika tankt das Personal für euch. Ein kleines Trinkgeld ist üblich.' : 'Tankstelle.';
    if (p.cat === 'parken') return 'Preise und Höhenbegrenzung stehen vor Ort.';
    if (p.cat === 'hotel') return 'Freie Zimmer und Preise seht ihr bei Google Maps oder auf der Webseite.';
    return (p.cat === 'essen' && p.art2 ? `Küche: ${label(p)}. ` : '') + SAFE;
  }
  // Ein Knopf über der Liste, der wirklich weiterhilft
  function extra(cat, city) {
    if (cat === 'klinik' && city) return ['tel:112', 'Notruf 112 anrufen'];
    if (cat === 'taxi' && city) return ['https://m.uber.com/ul/', 'Uber öffnen'];
    if (cat === 'konzert') return { Kapstadt: ['https://www.bandsintown.com/c/cape-town-south-africa', 'Konzerte in Kapstadt bei Bandsintown'], Berlin: ['https://www.bandsintown.com/c/berlin-germany', 'Konzerte in Berlin bei Bandsintown'] }[city] || null;
    return null;
  }
  // Ketten stehen weiter hinten: Im Urlaub sucht ihr eher das Lokale als die nächste Filiale
  const CHAIN = /^(kfc|kentucky|mc ?donald|mccaf|burger king|subway|domino|steers|wimpy|debonairs|roman's pizza|king pie|hungry lion|pedros|nando|chicken licken|fishaways|panarottis|pizza hut|mugg (&|and) bean|spur\b|starbucks|dunkin|krispy kreme|seattle coffee|vida e caff|wild bean|milky lane|nordsee|le crobag|backwerk|hallo pizza|joey's pizza|call a pizza|schäfer's|espresso house|coffee fellows|balzac|vapiano|burgerme$|tim hortons|five guys)/i;
  const far = (p, m) => m + ((p.cat === 'essen' || p.cat === 'cafe') && CHAIN.test(p.name) ? 2500 : 0);
  const file = (city, cat) => `data/orte-${city.toLowerCase()}-${cat}.json`;
  return { CATS, FUN, has, catOf, label, filters, filter, unpack, osm, text, extra, far, file };
})();
if (typeof module !== 'undefined') module.exports = Orte;
