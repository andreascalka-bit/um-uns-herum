"""Macht aus einem Auszug von Overture Maps (Thema places) die Dateien data/laden-*.json.
Aufruf: python3 tools/laden.py <auszug.json>  (Liste mit names, taxonomy, confidence, addresses, websites, bbox, city)
Zeile: [id, Name, lat, lon, Art, Kette, Adresse, Webseite]
Art: h sehr großer Markt, s Supermarkt, d Discounter, l kleiner Laden, m Einkaufszentrum"""
import json, math, re, sys, zlib
from collections import Counter
R = json.load(open(sys.argv[1])); I = re.I
KETTEN = {
 'kap': [
  ('Checkers Hyper', 'h', r'^checkers hyper'), ('Checkers', 's', r'^checkers\b|^shoprite checkers'), ('Pick n Pay Hypermarket', 'h', r'^pick ?[n\'&]+ ?pay hyper'),
  ('Pick n Pay Express', 'l', r'^pick ?[n\'&]+ ?pay (express|local|mini)'), ('Pick n Pay', 's', r'^pick ?[n\'&]+ ?pay'), ('Woolworths', 's', r'^woolworths'),
  ('Food Lover’s Market', 's', r'^food lover|^fruit ?(&|and) ?veg city(?! hold)'), ('Shoprite', 's', r'^shoprite'), ('Usave', 'd', r'^u-?save'), ('Boxer', 'd', r'^boxer( super.*| store.*)?$'),
  ('Superspar', 's', r'superspar'), ('Kwikspar', 'l', r'kwikspar|^spar express'), ('SPAR', 's', r'^(my )?spar\b'), ('Makro', 'h', r'^makro'), ('OK Foods', 's', r'^ok (foods|grocer)'), ('OK Minimark', 'l', r'^ok (mini|express|value)')],
 'ber': [
  ('Kaufland', 'h', r'^kaufland'), ('E-Center', 'h', r'^(edeka |e[- ]?)center\b'), ('EDEKA', 's', r'^edeka'), ('REWE To Go', 'l', r'^rewe to ?go'), ('REWE', 's', r'^rewe'), ('ALDI', 'd', r'^aldi'), ('Lidl', 'd', r'^lidl'),
  ('PENNY', 'd', r'^penny\b'), ('Netto', 'd', r'^netto'), ('NORMA', 'd', r'^norma\b'), ('HIT', 's', r'^hit\b'), ('Denns BioMarkt', 's', r'^denn.?s'), ('Alnatura', 's', r'^alnatura'), ('BIO COMPANY', 's', r'^bio ?company'),
  ('nahkauf', 'l', r'^nahkauf|^nah (und|&) gut'), ('SPAR Express', 'l', r'^spar'), ('go asia', 's', r'^go asia')]}
MALL = {
 'kap': r'canal walk|victoria wharf|cavendish|blue route mall|tyger ?valley|gardens (shopping )?cent|constantia village shop|n1 city mall|somerset mall|long ?beach mall|willowbridge|table bay mall|cape quarter|bayside mall|sun valley mall|cape gate|eikestad mall|the point mall|mainstream mall|vangate mall|maynard mall',
 'ber': r'mall of berlin|^alexa\b|east side mall|gesundbrunnen.?center|boulevard berlin|^das schloss|gropius ?passagen|ring.?center|spandau arcaden|forum köpenick|^wilma|bikini berlin|schönhauser allee arcaden|neukölln arcaden|eastgate|linden.?center|potsdamer platz arkaden|europa.?center|stern.?center potsdam|schultheiss'}
NAME = {'canal walk': 'Canal Walk', 'victoria wharf': 'V&A Waterfront (Victoria Wharf)', 'cavendish': 'Cavendish Square', 'tyger ?valley': 'Tyger Valley Centre', 'gardens': 'Gardens Centre', 'cape gate': 'Cape Gate', 'n1 city': 'N1 City Mall', 'constantia village': 'Constantia Village',
 'mall of berlin': 'Mall of Berlin', 'europa.?center': 'Europa-Center', 'wilma': 'Wilma Shoppen', 'gesundbrunnen': 'Gesundbrunnen-Center', 'ring.?center': 'Ring-Center', 'linden.?center': 'Linden-Center'}
WEG = re.compile(r'crazy store|internet|shisha|großhandel|handel$|liquor|clothing|pharmacy|tops\b|brew|atm\b|parkplatz|parking|parkhaus|packstation|box im|café|cafe\b|eatery|now now|virgin|head ?office|\bdc\b|distribution|deutschland|zentrale|regional|logistik|getränke|hotel|money|cellular|mobile|charging|kiosk|reise|blumen|bäcker|backshop|personal|immobil|gmbh|verwaltung|lager|south africa|holdings|property|fuel|petsh|meat|butcher|baby|furniture|opposite|@|party|cosmetic|home ?sch|studio|service|restaurant|school|church|projekt|stiftung', I)
ALT = re.compile(r"kaiser'?s|reichelt|\bplus\b|extra\b|tchibo", I)
KLEIN = re.compile(r'super ?m[ae]r[kt]+|superette|mini ?(super)?mar[kt]|grocer|lebensmittel|general (store|dealer)|cash (store|&)|trading store|family store|fresh ?stop|farm ?stall|food ?(store|market)|späti|spätkauf|spätshop|corner (shop|store)|convenience|hofladen|bioladen|markthalle|naturkost', I)
GUT = {'supermarket', 'grocery_store', 'convenience_store', 'organic_grocery_store', 'discount_store', 'international_grocery_store', 'asian_grocery_store', 'specialty_grocery_store', 'farmers_market', 'department_store', 'shopping', 'wholesale_store', 'food_and_beverage_store', 'shopping_mall'}
# Diese Zentren gibt es nur einmal. Einträge mit falscher Lage fallen weg.
LAGE = {'Canal Walk': (-33.8945, 18.5110), 'Tyger Valley Centre': (-33.8735, 18.6340), 'Somerset Mall': (-34.0810, 18.8260)}
def dist(a, b): return math.hypot((a[2] - b[2]) * 111200, (a[3] - b[3]) * 111200 * math.cos(math.radians(a[2])))
for city, ziel in (('kap', 'kapstadt'), ('ber', 'berlin')):
    cand = []
    for r in R:
        if r['city'] != city or 'closed' in (r['operating_status'] or ''): continue
        name = re.sub(r'\s+', ' ', (r['names'] or {}).get('primary') or '').strip().replace(' ,', ','); t = (r['taxonomy'] or {}).get('primary'); c = r['confidence']
        if not name or len(name) > 60 or WEG.search(name) or ALT.search(name): continue
        kind = chain = None
        if re.search(MALL[city], name, I) and r['basic_category'] == 'shopping_mall' and c > .6: kind, chain = 'm', ''
        elif (t in GUT or t is None) and c >= .55:
            for n, k, rx in KETTEN[city]:
                if re.search(rx, name, I): kind, chain = k, n; break
        if not kind and t in GUT - {'shopping', 'shopping_mall', 'department_store'} and c >= .77 and KLEIN.search(name): kind, chain = 'l', ''
        if not kind: continue
        a = (r['addresses'] or [{}])[0]; web = next((w for w in r['websites'] or [] if w.startswith('http') and len(w) < 140), '')
        adr = ', '.join(x for x in [(a.get('freeform') or '').split(',')[0].strip(), ' '.join(x for x in [a.get('postcode'), a.get('locality')] if x)] if x) if (a.get('freeform') or '').strip() else ''
        if not adr and c < .8: continue
        # Reine Kettennamen in allen Schreibweisen vereinheitlichen, Filialnamen behalten
        rest = re.sub(r'\b(markt|supermarkt|super natur|marken-discount|nord|süd|filiale|berlin|cape town|store|supermarket|lebensmittel|biomarkt|aktiv|günstig.*|city|foods?|family|hypermarket|hyper|express|mark|market|superspar|kwikspar|spar)\b', '', re.sub('|'.join(x[2] for x in KETTEN[city]), '', name, flags=I) if chain else name, flags=I).strip(' -–|,.’\'') if chain else ''
        if chain: name = f'{chain} {rest}' if len(rest) > 2 and not re.search(r'straße|strasse|str\.|\d{3}|^s market|^market', rest, I) else chain
        cand.append([0, name[:60], round(r['bbox']['ymin'], 5), round(r['bbox']['xmin'], 5), kind, chain, adr, web, c, r['id']])
    cand.sort(key=lambda p: (-(len(p[6]) > 0), -p[8])); out = []
    fam = lambda p: 'pnp' if p[5].startswith('Pick') else 'chk' if p[5].startswith('Checkers') else 'spar' if re.search('spar', p[5], I) else 'edeka' if p[5] in ('EDEKA', 'E-Center') else 'rewe' if 'REWE' in p[5] else p[5] or p[1].lower()
    for p in cand:
        d = 900 if p[4] == 'm' else 220 if p[5] else 150
        if any((fam(q) == fam(p) or p[4] == q[4] == 'm') and dist(p, q) < d or dist(p, q) < 25 and not p[5] for q in out): continue
        out.append(p)
    for p in out:
        if p[4] == 'm': p[1] = next((n for x, n in NAME.items() if re.search(x, p[1], I)), p[1])
    out = [p for p in out if p[1] not in LAGE or p is min((q for q in out if q[1] == p[1]), key=lambda q: dist(q, (0, 0) + LAGE[p[1]]))]
    if city == 'kap': print([(p[1], round(dist(p, (0, 0) + LAGE[p[1]]))) for p in out if p[1] in LAGE])
    for p in out: p[0] = -(7 * 10**14 + zlib.crc32(p[9].encode()))
    assert len({p[0] for p in out}) == len(out)
    out.sort(key=lambda p: p[0]); json.dump({'stand': '2026-12', 'rows': [p[:8] for p in out]}, open(f'data/laden-{ziel}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(ziel, len(cand), '->', len(out), Counter(p[4] for p in out), Counter(p[5] for p in out).most_common(20))
    for k in 'hml': print(k, [p[1] for p in out if p[4] == k][:45])
