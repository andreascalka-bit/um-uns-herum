# Um uns herum

Web-App, die Sehenswertes rund um den eigenen Standort zeigt. Statische Dateien, kein Build, kein Server, kein Konto.

- `index.html`, `style.css`, `app.js`: Oberfläche
- `logic.js`: Auswahl der Orte, Entfernungen, Merkliste als Link
- `highlights.js`, `bars.js`: ausgewählte Ziele in Kapstadt, Bars und Clubs in Kapstadt und Berlin
- `nachtleben.js`, `data/`: Nightlife-Rubriken, Filter und Öffnungszeiten für Berlin und Kapstadt (OpenStreetMap, ODbL, Stand 28.12.2026), erzeugt mit `tools/nachtleben.js`
- `infos.js`: Musik und grobe Preisstufen (Schätzungen, Quellen in der Datei)
- `bilder.js`, `bilder/`: echte Fotos von Wikimedia Commons (von dort geladen, Lizenz auf der verlinkten Seite), sonst eigene Illustrationen, erzeugt mit `tools/bilder.html` und `tools/bilder.cjs`
- `karte.js`: Stil der Vektorkarte
- `extra.js`: Himmelsrichtungen, Sonnenzeiten, Symbole
- `fonts/`: Mona Sans und Onest (OFL)
- `neu/`: leitet nur noch auf die App weiter
- `sw.js`: hält die App und zuletzt geladene Orte ohne Netz bereit

Außerhalb von Berlin und Kapstadt kommen Clubs und Bars aus OpenStreetMap, abgefragt über Photon (https://photon.komoot.io, freier Dienst, deshalb höchstens eine Anfrage pro Gegend und Rubrik).

Daten: Wikipedia (CC BY-SA), Karte: OpenFreeMap, OpenMapTiles, OpenStreetMap-Mitwirkende, Kartenbibliothek: MapLibre GL JS (BSD-3, siehe `vendor/LICENSE`).
Die App braucht HTTPS, sonst geben Browser den Standort nicht frei.
