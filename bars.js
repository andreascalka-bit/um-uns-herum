// Ausgewählte Bars und Clubs. Auswahl nach Bar- und Club-Guides (src), Lage aus OpenStreetMap.
// Negative id = kein Wikipedia-Eintrag. ca = Lage nur ungefähr, deshalb führt die Route über die Adresse.
const TO = 'https://www.timeout.com/cape-town/bars/best-bars-in-cape-town', IG = 'https://insideguide.co.za/cape-town/cocktail-bars/', RT = 'https://www.timeout.com/cape-town/things-to-do/best-rooftop-bars-cape-town', PM = 'https://psymedia.co.za/best-clubs-in-cape-town/', CC = 'https://capetowncurrent.com/best-clubs-in-cape-town/';
const BARS = [
 [-1,'ANTHM','63 Loop Street',-33.9209,18.4199,'Cocktailbar mit Tokio-Einschlag. Mixologe Tetsuo Hasegawa steht selbst dahinter. Platz 1 in der Bar-Liste von Time Out (Juni 2026).',TO,1],
 [-2,'Cause Effect','Shop 280, Dock Road, V&A Waterfront',-33.905222,18.419236,'Cocktails mit Zutaten vom Kap und eine große Brandy-Auswahl. War mehrfach in den Listen der World’s 50 Best Bars.',TO],
 [-3,'The Art of Duplicity','36 Buitenkant Street',-33.928143,18.422613,'Speakeasy im Stil der 1920er in einem alten Lagerhaus. Einlass nur mit Reservierung und Passwort, also vorher online buchen.',TO],
 [-4,'The House of Machines','84 Shortmarket Street',-33.921323,18.418771,'Kleine, laute Bar mit Motorrad-Flair und Livemusik. Laut Time Out bekannt für den besten Negroni der Stadt.',TO],
 [-5,'Fable','Bree Street, Ecke Wale Street',-33.9224,18.4166,'Jeder Cocktail erzählt eine Legende vom Kap. Regelmäßig DJ-Sets.',TO,1],
 [-6,'The Gin Bar','64A Wale Street',-33.922603,18.41723,'Versteckt hinter einem Schokoladenladen, mit Innenhof und rund 80 südafrikanischen Gins.',IG],
 [-7,'Tjing Tjing Rooftop','165 Longmarket Street',-33.922337,18.418893,'Dachbar in einem 200 Jahre alten Haus, japanisch angehaucht, mit Whisky, Gin und Sake.',RT],
 [-8,'The Drinkery','Heritage Square, 100 Shortmarket Street',-33.92065,18.41785,'Moderne Flüsterbar im Obergeschoss am Heritage Square, mit Terrasse über dem Innenhof.',TO,1],
 [-9,'Talking to Strangers','61 Loop Street',-33.9209,18.41995,'Laut, lebendig und etwas grungig, mit guter Cocktailkarte bis spät in die Nacht.',TO,1],
 [-10,'Tommy’s Chop Shop','50 Canterbury Street',-33.927632,18.426193,'Beliebte Bar in einer alten Garage in der East City. Von der Decke hängt ein Auto.',TO,1],
 [-11,'Aperitif','227 Bree Street',-33.925879,18.413161,'Italienischer Aperitivo auf der Bree Street: Spritz, Negroni und Martini.',TO],
 [-12,'Akra','58 Wale Street',-33.922675,18.417306,'Kleine Cocktail- und Weinbar über dem griechisch-zypriotischen Restaurant Ouzeri.',IG],
 [-13,'The Athletic Club & Social','35 Buitengracht Street',-33.91952,18.41888,'Bar auf drei Etagen, mit ruhigen Ecken und Musik im Keller.',TO],
 [-14,'Asoka','68 Kloof Street',-33.932445,18.408402,'Bar-Lounge mit Progressive House, DJs donnerstags und am Wochenende.',IG],
 [-15,'Planet Bar','Mount Nelson Hotel, 76 Orange Street',-33.931816,18.411391,'Elegante Hotelbar im Mount Nelson, mit Terrasse und klassischen Cocktails.',TO],
 [-16,'The Willaston Bar','The Silo Hotel, Silo Square, V&A Waterfront',-33.9084,18.423,'Schicke Bar im sechsten Stock über dem Zeitz MOCAA mit Blick auf die Stadt. Etwas feiner anziehen und vorher reservieren.',TO],
 [-17,'Bascule Bar','Cape Grace, West Quay Road, V&A Waterfront',-33.908701,18.420494,'Whiskybar am Jachthafen mit einer der größten Whiskysammlungen der Südhalbkugel.',IG],
 [-18,'Script','The Cole, 1 Church Road, Sea Point',-33.918732,18.385985,'Stylische Hotelbar in Sea Point, in der die Drinks Geschichten erzählen.',TO,1],
 [-19,'Una Más Mezcaleria','77 Regent Road, Sea Point',-33.921572,18.382578,'Über 90 Tequilas und Mezcals, dazu mexikanische Kleinigkeiten.',TO],
 [-20,'Chinchilla Rooftop','The Promenade, Victoria Road, Camps Bay',-33.953284,18.377363,'Dachbar mit Blick auf den Sonnenuntergang in Camps Bay. Freitags und samstags DJs.',RT],
 [-21,'Oblivion Bar & Kitchen','22 Chichester Road, Claremont',-33.984516,18.477624,'Dachterrasse mit Tafelbergblick in den südlichen Vororten, dazu Pizza aus dem Holzofen.',RT],
 [-22,'Mødular','34 Riebeek Street',-33.918459,18.421712,'Der Underground-Club für Techno und House, mit drei Räumen und gutem Soundsystem. Fotografieren ist verboten.',PM],
 [-23,'Halo','71 Loop Street',-33.921323,18.419384,'Club für House und Techno auf zwei Floors mit Funktion-One-Anlage.',PM],
 [-24,'Cabo Beach Club','12 South Arm Road, V&A Waterfront',-33.903815,18.429291,'Beachclub am Hafen, abends oft große House-Partys.',PM],
 [-25,'Harringtons Cocktail Lounge','61B Harrington Street',-33.928501,18.42398,'Cocktail-Lounge in der East City, die später am Abend mit DJs zur Party wird.',CC]
];
const RF = 'https://rts.fm/blog/best-berlin-clubs-2026-guide', DD = 'https://www.dirtydiscoradio.com/best-house-deep-house-clubs-berlin/', CR = 'https://thecatrave.com/best-clubs-in-berlin', BM = 'https://barmagazine.com/best-bars/berlin';
const BARS_BERLIN = [
 [-101,'Heideglühen','Seestraße 1',52.538199,13.327958,'Versteckter House-Club aus Holz am Westhafen. Meist samstags etwa alle zwei Wochen, im Winter mit Pause. Vorher prüfen, ob etwas läuft.',DD],
 [-102,'Berghain & Panorama Bar','Am Wriezener Bahnhof',52.511167,13.443036,'Techno im alten Heizkraftwerk, House eine Etage höher. Klubnacht ab Samstag bis in den Montag. Einlass nicht garantiert, Fotos verboten.',RF],
 [-103,'Tresor','Köpenicker Straße 70',52.510681,13.419484,'Techno-Institution seit 1991, heute im Kraftwerk Mitte. Meist mittwochs, freitags und samstags.',RF],
 [-104,'OHM','Köpenicker Straße 70',52.510595,13.419789,'Kleiner Club für Techno und House im selben Kraftwerk wie der Tresor.',RF],
 [-105,'Sisyphos','Hauptstraße 15',52.493326,13.491899,'Fünf Floors und viel Außenfläche in einer alten Hundekuchenfabrik. Wochenenden von Freitag bis Montag, nach Silvester Winterpause bis etwa März.',RF],
 [-106,'://about blank','Markgrafendamm 24c',52.502477,13.466302,'Vom Kollektiv geführter Techno-Club am Ostkreuz mit Garten.',RF],
 [-107,'Wilde Renate','Alt-Stralau 70',52.49739,13.465307,'House und Techno in einem verwinkelten ehemaligen Wohnhaus. Meist donnerstags bis samstags, ab 21.',RF],
 [-108,'KitKatClub','Köpenicker Straße 76',52.511207,13.416916,'Sexpositiver Club für Techno und House mit strengem Dresscode von Fetisch bis Glamour.',RF],
 [-109,'Club der Visionaere','Am Flutgraben 1',52.496796,13.45048,'Minimal direkt am Wasser. Nur in der warmen Jahreszeit; im Winter lohnt der Blick auf das Partyschiff Hoppetosse vom selben Team.',RF],
 [-110,'Ritter Butzke','Ritterstraße 26',52.503012,13.408136,'House und Techno in einer alten Kreuzberger Fabrik, freitags und samstags.',RF],
 [-111,'Kater','Holzmarktstraße 25',52.511903,13.425365,'Früher Kater Blau, aus der Bar-25-Familie: verspielte House- und Techno-Marathons an der Spree.',CR],
 [-112,'OST','Alt-Stralau 1-2',52.497068,13.465032,'Größere Techno-Nächte auf mehreren Floors in einem Industriebau.',CR],
 [-113,'Paloma Bar','Skalitzer Straße, am Kottbusser Tor',52.499282,13.418915,'Kleine Tanzbar mit Disco und House und Blick auf die U1.',DD],
 [-114,'Wax On','Weserstraße 208',52.488148,13.429876,'Laut Bar Magazine beste Bar Deutschlands 2026 und Platz 17 der 50 Best Bars in Europa. Dienstags bis samstags.',BM],
 [-115,'Buck & Breck','Brunnenstraße 177',52.532101,13.398976,'Versteckte Bar mit nur 14 Plätzen um einen Tresen. Starke Klassiker, am besten vorher reservieren.',BM],
 [-116,'Velvet','Ganghoferstraße 1',52.478999,13.438499,'Die Karte wechselt jede Woche, mit gesammelten Pflanzen aus dem Berliner Umland. Dienstags zu.',BM],
 [-117,'Green Door','Winterfeldtstraße 50',52.497044,13.352933,'Klassische Bar hinter grüner Tür seit 1995, bei den Mixology Awards 2026 Bar des Jahres in Deutschland.',BM],
 [-118,'KINK','Schönhauser Allee 176',52.532006,13.411628,'Klassiker neu gedacht in einem alten Ballsaal auf dem Pfefferberg.',BM],
 [-119,'Stagger Lee','Nollendorfstraße 27',52.497586,13.35148,'Cocktails mit Lateinamerika-Einschlag im Stil eines alten Saloons.',BM],
 [-120,'Becketts Kopf','Pappelallee 64',52.545498,13.416908,'Kleine, ruhige Bar mit rund 15 sehr sorgfältig gemachten Klassikern. Mittwochs bis samstags.',BM],
 [-121,'Geist im Glas','Lenaustraße 27',52.490104,13.424813,'Spezialität sind selbst angesetzte Spirituosen, dazu dunkles Holz und Kuriositäten. Montags zu.',BM],
 [-122,'Würgeengel','Dresdener Straße 122',52.501083,13.416616,'Kreuzberger Institution mit Lederbänken und kleinen Tapas. Sonntags zu.',BM]
];
const toBar = city => ([id, name, addr, lat, lon, text, src, ca]) => ({ id, name, addr, city, lat, lon, text, src, ca: !!ca, cat: 'bars' });
const ALL_BARS = [...BARS.map(toBar('Cape Town')), ...BARS_BERLIN.map(toBar('Berlin'))];
