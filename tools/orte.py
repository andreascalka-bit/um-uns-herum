"""Macht aus einem Auszug von Overture Maps (Thema places) die Dateien data/orte-<stadt>-<rubrik>.json.
Aufruf: python3 tools/orte.py <auszug.json>
Zeile: [Nummer, Name, lat, lon, Art, Adresse, Telefon, Webseite]. Die Nummer ergibt mit der Rubrik die id, siehe orte.js."""
import hashlib, json, math, os, re, sys
from collections import Counter, defaultdict
I = re.I; R = json.load(open(sys.argv[1]))
# Art: ein Buchstabe je Küche oder Unterart
ESSEN = {'i': r'italian|pizza', 'f': r'seafood|fish', 'g': r'steak|barbecue|bar_and_grill|argentine|brazilian', 'a': r'african|ethiopian|moroccan|eritrean', 's': r'asian|sushi|japanese|chinese|thai|vietnam|korean|ramen|dim_sum|indonesian|noodle|taiwan|malaysian|singap|filipino|poke',
 'n': r'^indian|pakistani|nepal|sri_lankan|himalayan|bangladesh', 'o': r'kebab|turkish|middle_eastern|lebanese|falafel|syrian|persian|arabian|israeli|halal|afghan|iraqi', 'b': r'burger|fast_food|chicken|diner|sandwich|hot_dog|food_truck|food_stand', 'v': r'vegan|vegetarian|health_food|salad', 'd': r'german|austrian|swiss'}
RUB = ['essen', 'cafe', 'kino', 'theater', 'konzert', 'hotel', 'geld', 'apotheke', 'klinik', 'tanken', 'parken', 'taxi']
NAME = {  # Was im Namen stehen muss oder nicht darf
 'klinik': (r'hospital|klinik|krankenhaus|mediclinic|netcare|life |charité|charite|emergency|trauma|day clinic|vivantes|helios|sana|notaufnahme|medical cent', r'animal|vet\b|veterin|tier|pet |dental|zahn|ward|shop|café|cafe|parking|depart|pharm|apothek|institut|school|schule|verein|doll|phone|cell|computer|beauty|ästhet|aesthet|hair|haar|plasti|skin|laser|schönheit|praxis|dr\.? |prof|physio|station |stroke|radiolog|foundation|stiftung|kosmet|psych|hospice|hospiz|gmbh|labor|auto|garden|abteilung|zentrum für|klinik für|recruit|nurs|care4|uhren|schuh|hospitality|callcenter|senioren|service-?zentrum|ehemalig|reha|mvz|boltenhagen|klinika\b|arbeitsmed|army|asset|puppen|botox|fettab|haut'),
 'apotheke': (r'apothe|pharm|clicks|medirite|dis-?chem|apteek|chemist|local choice|medicine', r'warehouse|cannabis|vet|wholesale|manufact|großhandel|gmbh$|museum'), 'taxi': (r'taxi|\bcab|shuttle|transfer|uber|bolt|chauffeur|funk|würfel|intercab', r'rank\b|möbel|verband|innung|taxameter|school|gmbh & co|versicher|werkstatt|werbung|schule'),
 'tanken': (r'shell|engen|caltex|\bbp\b|sasol|total|astron|aral|esso|\bjet\b|\bhem\b|\bstar\b|agip|\beni\b|sprint|tank|motors|garage|station|petrol|fuel|puma|q8|orlen|classic|raiffeisen', r'kfz|werkstatt|autohaus|car ?wash|waschstra|bistro|shop$|wild bean|freshstop|pie city|gmbh|lade(station|säule|punkt)|charging|gas(flaschen|handel)|lpg|steers|burger|atm\b'), 'parken': (r'park|garage|p\+r|p&r|stell', r'storage|wohnmobil|einfahrt|amusement|trampolin|business park|theme|spiel|skate|volkspark|fahrrad'),
 'geld': (r'bank|\batm\b|automat|absa|\bfnb\b|capitec|tyme|investec|sparkasse|geldservice', r'kiosk|expertenzentrum|musterstadt|geschäftsstelle|insurance|versicher|immobil|loans?\b|finance|finanz|invest|kredit|private bank|home loan|consult|vermögen|baufinanz|bausparen|lbs\b|gmbh|e\.v|stiftung|forex|bitcoin|crypto|head office|debt|cash crusader|credit sol'),
 'kino': (r'kino|cinema|ster|movie|film|metro|theat|imax|lichtspiel|filmtheater|uci|cinestar|cineplex|cinemaxx|yorck|babylon|labia|delphi|astor|zoo palast|cubix|drive', r'production|produktion|casting|verleih|studio|festival|school|schule|gmbh|photo|foto|films?$|film club|movie club|legoland|bau\b|büro|mobil|showroom|theatre group|theater in the|heimkino|home ?cinema|popcorn|escape'),
 'theater': (r'theat|oper|bühne|stage|schau|ensemble|kabarett|variet|baxter|artscape|fugard|magnet|palast|palais|comedy|cabaret|play|komödie|puppen|kammer|volks|hau\b', r'school|schule|production|produktion|company$|gmbh|agentur|verein|e\. ?v|cinema|kino|kostüm|group|drama|medical|operating|opera house school|kurs|workshop|kasse|academy|akademie|trust'),
 'konzert': (r'arena|hall\b|halle|music|musik|\blive\b|jazz|blues|philharm|konzert|concert|stage\b|velodrom|tempodrom|columbia|astra|lido|huxley|admiralspalast|amphi|good hope centre|river club|oude libertas|green door|theatre|waldbühne|so36|gretchen|privatclub|club', r'gemeinde|hochzeit|festsaal (b|\()|church|school|schule|music shop|dj |records|studio|produ|gmbh|verein|e\. ?v|agentur|academy|event|hochzeit|wedding|entertainment|band\b|festival|rental|verleih|chor\b|orchest|proberaum|rehears|lessons|unterricht|\bpark$'),
 'hotel': (r'.', r'restaurant|\bbar\b|\bspa\b|conference|tagung|school|management|gmbh|booking|travel|parking|supplies|property|properties|verwaltung|boarding|dog |tier|pet |cats|kennel|hostess|student|wellness|verein|bistro|showroom|kinderhotel'),
 'essen': (r'.', r'catering|gmbh|großhandel|wholesale|equipment|supplies|consult|franchise|head office|lieferdienst|delivery only|\bltd\b|butcher|event'),
 'cafe': (r'.', r'internet ?caf|gmbh|catering|supplies|equipment|machine|maschinen|vending|automat|roastery supply|wholesale|großhandel|repair|reparatur|petrol|gaming|head office|hookah|shisha|sprach')}
MIN = {'essen': .72, 'cafe': .74, 'hotel': .8, 'parken': .6, 'taxi': .55, 'konzert': .8, 'geld': .7, 'theater': .72}
def rubrik(t, h):
    if not t: return None
    if t in ('movie_theater', 'drive_in_theater'): return 'kino', ''
    if t in ('theatre_venue', 'opera_and_ballet', 'comedy_club'): return 'theater', ''
    if t in ('music_venue', 'jazz_and_blues_venue', 'concert_hall', 'amphitheater'): return 'konzert', ''
    if t in ('hotel', 'resort', 'lodge'): return 'hotel', 'h'
    if t == 'hostel': return 'hotel', 'o'
    if t in ('bed_and_breakfast', 'guest_house'): return 'hotel', 'p'
    if t == 'atm': return 'geld', 'a'
    if t in ('bank', 'bank_or_credit_union', 'credit_union'): return 'geld', 'b'
    if t in ('pharmacy', 'drugstore'): return ('apotheke', '') if t == 'pharmacy' else None
    if t in ('hospital', 'emergency_department'): return 'klinik', ''
    if t in ('gas_station', 'fueling_station'): return 'tanken', ''
    if t in ('parking', 'parking_garage', 'park_and_ride'): return 'parken', ''
    if t == 'taxi_service': return 'taxi', ''
    if t in ('cafe', 'coffee_shop', 'tea_room', 'bistro_cafe'): return 'cafe', 'c'
    if t in ('breakfast_and_brunch_restaurant', 'bagel_shop'): return 'cafe', 'f'
    if t in ('ice_cream_shop', 'gelato_shop', 'frozen_yogurt_shop'): return 'cafe', 'e'
    if t in ('dessert_shop', 'donut_shop'): return 'cafe', 's'
    if t in ('restaurant_equipment_and_supply', 'internet_cafe'): return None
    if 'restaurant' in t or t in ('bistro', 'diner', 'gastropub', 'food_truck_stand', 'food_court', 'salad_bar', 'sandwich_shop', 'tapas_bar'): return 'essen', next((k for k, x in ESSEN.items() if re.search(x, t)), '')
# Von Hand geprüft: falsch verortet, geschlossen oder kein Krankenhaus
WEG = {'klinik': r'elim hosp|^grooteschuur|kalbrema|stikland hosp.*admin|life st\.? vincent|^cure day hospitals$|^hh |^hhh|h•h|2mill|kwazulu|optima rust|palliat|stellenbosch mediclinic|mediclinic international|stelmark|multi cross|madzikane|sports science|saint monicas|dirkie|^nsh|eesteriver|red cross memorial|^delf |^lentegeur hosp|paarl provincial|medicross|sandown|^n1 city hosp|mitchell.s plain hosp|district six|new era health|capeview|uct private|medical centre pty|ktc day|western province|elsies river day|day hospital (delft|kleinvlei)|winelands ortho|booth memorial|kuilsriver medicity|victoria hospital wynberg|gleis|südseite|wiesengrund|entgiftung|diabetes|georgenhosp|gertraudenhosp|ruine|moos|küche|zweigstelle|zentrale$|freundeskreis|central hosp|delbrück|lago|ambulator|pc klinik|tagesklinik|maßregel|sage hosp|pflegeheim|baltic|krankenhaus moabit|gesundheitszentren|sanatorium|prostata|^sana kliniken$|^luisenstr',
 'theater': r'fugard|performing arts studio', 'konzert': r'^the river club|^good hope centre', 'kino': r'nouveau|kraai4|numetro scene', 'essen': r'^eat happy|official .* page', 'cafe': r'tchibo|charging|tableware|nespresso', 'hotel': r'mossel bay|hermanus|knysna|durban\b|johannesburg|pretoria|plettenberg|george hotel cape'}
NEU = {'Emergency/Trauma Unit - Groote Schuur Hospital': 'Groote Schuur Hospital', 'Groote Schuur Hospital Renal Unit': 'Groote Schuur Hospital'}
FERN = {('New Somerset Hospital', -34.0033)}
def dist(a, b): return math.hypot((a[2] - b[2]) * 111200, (a[3] - b[3]) * 111200 * math.cos(math.radians(a[2])))
norm = lambda s: re.sub(r'[^a-z0-9]', '', re.sub(r'\b(cape town|berlin|restaurant|cafe|café|hotel|the|bank|atm|pharmacy|apotheke|parking)\b', '', s.lower()))
for city, ziel in (('kap', 'kapstadt'), ('ber', 'berlin')):
    G = defaultdict(list)
    for r in R:
        if r['city'] != city or 'closed' in (r['operating_status'] or ''): continue
        x = rubrik((r['taxonomy'] or {}).get('primary'), None)
        if not x: continue
        k, art = x; name = re.sub(r'\s+', ' ', (r['names'] or {}).get('primary') or '').strip(); c = r['confidence']; ja, nein = NAME[k]; name = NEU.get(name, re.sub(r'\s*(\(official\)|\b(SA|South Africa|Deutschland)$)', '', name, flags=I)) or name
        if (k in WEG and re.search(WEG[k], name, I)) or (name, round(r['bbox']['ymin'], 4)) in FERN: continue
        if not 2 <= len(name) <= 60 or c < MIN.get(k, .65) or not re.search(ja, name, I) or re.search(nein, name, I): continue
        if k == 'geld' and re.search(r'\batm\b|automat', name, I): art = 'a'
        a = (r['addresses'] or [{}])[0]; free = (a.get('freeform') or '').strip(); adr = ', '.join(y for y in [free.split(',')[0].strip(), ' '.join(z for z in [a.get('postcode'), a.get('locality')] if z)] if y) if free else ''
        web = next((w for w in r['websites'] or [] if w.startswith('http') and len(w) < 90 and 'facebook' not in w), ''); web = re.sub(r'[?#].*$', '', web)
        tel = next((re.sub(r'[^\d+]', '', p) for p in r['phones'] or []), '')
        if k in ('essen', 'cafe', 'hotel') and not adr: continue
        G[k].append([int(hashlib.md5(r['id'].encode()).hexdigest()[:12], 16), name, round(r['bbox']['ymin'], 5), round(r['bbox']['xmin'], 5), art, adr, tel, web, c])
    for k in RUB:
        L = sorted(G[k], key=lambda p: -p[8]); out = []; grid = defaultdict(list)
        for p in L:
            g = (int(p[2] * 360), int(p[3] * 360)); n = norm(p[1]); near = [q for i in (-1, 0, 1) for j in (-1, 0, 1) for q in grid[g[0] + i, g[1] + j]]
            if (k == 'klinik' and any(n == norm(q[1]) for q in out)) or any(dist(p, q) < 200 and (n == norm(q[1]) or min(len(n), len(norm(q[1]))) > 4 and (n in norm(q[1]) or norm(q[1]) in n)) or dist(p, q) < {'klinik': 250, 'tanken': 40, 'apotheke': 40}.get(k, 0) for q in near): continue
            grid[g].append(p); out.append(p)
        out.sort(key=lambda p: p[0]); f = f'data/orte-{ziel}-{k}.json'
        json.dump({'stand': '2026-12', 'rows': [p[:8] for p in out]}, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
        print(ziel, k, len(L), '->', len(out), os.path.getsize(f) // 1024, 'KB', dict(Counter(p[4] for p in out)) if k in ('essen', 'cafe', 'hotel', 'geld') else '')
