# Um uns herum

Web-App, die Sehenswertes rund um den eigenen Standort zeigt. Statische Dateien, kein Build, kein Server, kein Konto.

- `index.html`, `style.css`, `app.js`: Oberfläche
- `logic.js`: Auswahl der Orte, Entfernungen, Merkliste als Link
- `highlights.js`, `bars.js`: ausgewählte Ziele in Kapstadt, Bars und Clubs in Kapstadt und Berlin
- `neu/`: Vorschau der neuen Oberfläche mit zwei Stilen, nutzt dieselben Daten und dieselbe Merkliste. Schriften: Mona Sans und Onest (OFL, siehe `neu/fonts/`)
- `sw.js`: hält die App und zuletzt geladene Orte ohne Netz bereit

Weitere Clubs kommen an jedem Ort aus OpenStreetMap, abgefragt über Photon (https://photon.komoot.io, freier Dienst, deshalb eine Anfrage pro Gegend).

Daten: Wikipedia (CC BY-SA), Karte: OpenStreetMap-Mitwirkende, Kartenbibliothek: Leaflet (BSD-2, siehe `vendor/LICENSE`).
Die App braucht HTTPS, sonst geben Browser den Standort nicht frei.
