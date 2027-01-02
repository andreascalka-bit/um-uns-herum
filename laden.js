// Einkaufen: Supermärkte, Discounter, kleine Läden und Einkaufszentren. Daten aus data/laden-*.json (Overture Maps), sonst OpenStreetMap über Photon.
const Laden = (() => {
  const ART = { h: 'Sehr großer Markt', s: 'Supermarkt', d: 'Discounter', l: 'Kleiner Laden', m: 'Einkaufszentrum' };
  const FILTER = [
    ['super', 'Große Supermärkte', p => 'hs'.includes(p.art)],
    ['discount', 'Discounter', p => p.art === 'd'],
    ['zentrum', 'Einkaufszentren', p => p.art === 'm'],
    ['klein', 'Kleine Läden', p => p.art === 'l']
  ];
  // Grobe Vergleiche, damit man die Ketten in Südafrika einordnen kann
  const KETTE = {
    'Checkers Hyper': 'Sehr großer Markt, neben Lebensmitteln auch Haushalt und mehr. Am ehesten wie Kaufland.',
    'Checkers': 'Großer Supermarkt mit Frischetheken und Fertiggerichten. Am ehesten wie EDEKA oder REWE.',
    'Pick n Pay Hypermarket': 'Sehr großer Markt, neben Lebensmitteln auch Haushalt und mehr. Am ehesten wie Kaufland.',
    'Pick n Pay': 'Klassischer großer Supermarkt mit breitem Sortiment. Am ehesten wie REWE.',
    'Pick n Pay Express': 'Kleine Ausgabe von Pick n Pay, oft an der Tankstelle. Am ehesten wie REWE To Go.',
    'Woolworths': 'Gute Lebensmittel und Fertiggerichte, eher gehoben. Hat nichts mit dem deutschen Woolworth zu tun. Manche Filialen führen vor allem Kleidung.',
    'Food Lover’s Market': 'Schwerpunkt auf Obst, Gemüse und Frischem, oft mit Theken zum Mitnehmen.',
    'Shoprite': 'Großer, günstiger Supermarkt. Preislich eher wie Lidl oder Kaufland.',
    'Usave': 'Kleiner Discounter von Shoprite mit Grundbedarf.', 'Boxer': 'Discounter mit Grundbedarf.',
    'Superspar': 'Die große Ausgabe von SPAR, mit breitem Sortiment.', 'SPAR': 'Supermarkt im Viertel, je nach Inhaber unterschiedlich groß.', 'Kwikspar': 'Die kleine Ausgabe von SPAR für das Nötigste.',
    'Makro': 'Großmarkt, am ehesten wie METRO. Fragt vorher, ob ihr eine Kundenkarte braucht.', 'OK Foods': 'Supermarkt im Viertel.', 'OK Minimark': 'Kleiner Laden für das Nötigste.'
  };
  const label = p => ART[p.art] || 'Laden';
  const text = p => (p.city === 'Kapstadt' && KETTE[p.kette]) || { h: 'Sehr großer Markt mit breitem Sortiment.', s: 'Supermarkt.', d: 'Discounter.', l: 'Kleiner Laden.', m: 'Viele Geschäfte unter einem Dach.' }[p.art];
  const unpack = (j, city) => j.rows.map(r => { const p = { id: r[0], name: r[1], lat: r[2], lon: r[3], cat: 'laden', art: r[4], kette: r[5], city }; if (r[6]) p.addr = r[6]; if (r[7]) p.web = r[7]; return p; });
  const osm = p => { const { kind, flags, ...q } = p; return { ...q, cat: 'laden', text: '', art: /\b(express|to go|mini|kwik)/i.test(p.name) ? 'l' : /^(aldi|lidl|penny|netto|norma|dia|biedronka)\b/i.test(p.name) ? 'd' : /\b(hyper|kaufland|carrefour|auchan)/i.test(p.name) ? 'h' : 's' }; };
  const filter = (list, on) => { const f = FILTER.filter(x => on.includes(x[0])); return f.length ? list.filter(p => f.some(x => x[2](p))) : list; };
  // Kleine Läden rücken nach hinten, damit oben die Märkte mit großer Auswahl stehen
  const far = (p, m) => m + ({ l: 1500, d: 150 }[p.art] || 0);
  const FILE = { Berlin: 'data/laden-berlin.json', Kapstadt: 'data/laden-kapstadt.json' };
  return { FILTER, FILE, label, text, unpack, osm, filter, far };
})();
if (typeof module !== 'undefined') module.exports = Laden;
