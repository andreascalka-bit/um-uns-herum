# Um uns herum

Web-App, die Sehenswertes rund um den eigenen Standort zeigt. Statische Dateien, kein Build, kein Server, kein Konto.

- `index.html`, `style.css`, `app.js`: Oberfläche
- `logic.js`: Auswahl der Orte, Entfernungen, Merkliste als Link
- `highlights.js`, `bars.js`: ausgewählte Ziele, Bars und Clubs in und um Kapstadt
- `sw.js`: hält die App und zuletzt geladene Orte ohne Netz bereit

Daten: Wikipedia (CC BY-SA), Karte: OpenStreetMap-Mitwirkende, Kartenbibliothek: Leaflet (BSD-2, siehe `vendor/LICENSE`).
Die App braucht HTTPS, sonst geben Browser den Standort nicht frei.
