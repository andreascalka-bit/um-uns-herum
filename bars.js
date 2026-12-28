// Ausgewählte Bars und Clubs. Auswahl nach Bar-Guides (src), Lage aus OpenStreetMap.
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
].map(([id, name, addr, lat, lon, text, src, ca]) => ({ id, name, addr, lat, lon, text, src, ca: !!ca, cat: 'bars' }));
