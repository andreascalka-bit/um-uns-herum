// Kartenstil „Abendlicht“: Vektorkarte in den Farben der App, dadurch auf jedem Display scharf.
// Kacheln, Schriften: OpenFreeMap (frei, ohne Schlüssel), Schema OpenMapTiles, Daten OpenStreetMap.
const KARTE = (() => {
  const src = (id, type, layer, extra) => ({ id, type, source: 'o', 'source-layer': layer, ...extra });
  const zoom = (...s) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s];
  const is = (k, ...v) => ['match', ['get', k], v, true, false];
  const name = ['coalesce', ['get', 'name:de'], ['get', 'name:latin'], ['get', 'name']];
  const label = (id, layer, filter, size, color, more = {}, minzoom = 0) => src(id, 'symbol', layer, {
    filter, minzoom, layout: { 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': size, 'text-max-width': 8, ...more },
    paint: { 'text-color': color, 'text-halo-color': '#150e0acc', 'text-halo-width': 1.4, 'text-halo-blur': .6 }
  });
  const road = (id, cls, color, width, minzoom, more = {}) => src(id, 'line', 'transportation', { filter: ['all', is('class', ...cls), ['!=', ['get', 'brunnel'], 'tunnel']], minzoom, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width, ...more } });
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { o: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    light: { anchor: 'viewport', color: '#ffdcb0', intensity: .45, position: [1.2, 210, 35] },
    layers: [
      { id: 'grund', type: 'background', paint: { 'background-color': '#1b130e' } },
      src('wohnen', 'fill', 'landuse', { filter: is('class', 'residential', 'suburb', 'neighbourhood'), paint: { 'fill-color': '#20170f', 'fill-opacity': .8 } }),
      src('gewerbe', 'fill', 'landuse', { filter: is('class', 'industrial', 'commercial', 'retail', 'railway'), paint: { 'fill-color': '#241912' } }),
      src('sand', 'fill', 'landcover', { filter: is('class', 'sand'), paint: { 'fill-color': '#4d3a26' } }),
      src('gras', 'fill', 'landcover', { filter: is('class', 'grass', 'farmland', 'wetland'), paint: { 'fill-color': '#262616', 'fill-opacity': .85 } }),
      src('fels', 'fill', 'landcover', { filter: is('class', 'rock'), paint: { 'fill-color': '#30251c' } }),
      src('wald', 'fill', 'landcover', { filter: is('class', 'wood'), paint: { 'fill-color': '#232817', 'fill-opacity': .9 } }),
      src('schutz', 'fill', 'park', { paint: { 'fill-color': '#2a2f1a', 'fill-opacity': .45 } }),
      src('wasser', 'fill', 'water', { filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': zoom(8, '#12262b', 15, '#183239') } }),
      src('ufer', 'line', 'water', { minzoom: 10, paint: { 'line-color': '#3f6a70', 'line-width': 1, 'line-opacity': .55 } }),
      src('bach', 'line', 'waterway', { minzoom: 11, paint: { 'line-color': '#1c3a42', 'line-width': zoom(11, .6, 17, 5) } }),
      road('weg', ['path', 'track'], '#4a3828', zoom(14, .6, 18, 3), 14, { 'line-dasharray': [2, 1.6] }),
      road('klein', ['minor', 'service', 'busway'], '#3b2a1e', zoom(12, .4, 15, 3, 18, 16), 12),
      road('mittelrand', ['tertiary', 'secondary'], '#120c08', zoom(11, 1, 15, 8, 18, 28), 12),
      road('mittel', ['tertiary', 'secondary'], '#5b4130', zoom(9, .5, 12, 1.4, 15, 6, 18, 24), 9),
      road('schein', ['primary', 'trunk', 'motorway'], '#e8964f', zoom(8, 4, 12, 9, 15, 24, 18, 60), 8, { 'line-blur': zoom(8, 4, 12, 8, 15, 20, 18, 46), 'line-opacity': .2 }),
      road('gross', ['primary', 'trunk'], '#94663f', zoom(7, .6, 12, 2, 15, 8, 18, 28), 7),
      road('autobahn', ['motorway'], '#c58a55', zoom(5, .6, 12, 2.6, 15, 9, 18, 30), 5),
      src('bahn', 'line', 'transportation', { filter: is('class', 'rail', 'transit'), minzoom: 11, paint: { 'line-color': '#6d5a49', 'line-width': zoom(11, .5, 17, 2.4), 'line-dasharray': [3, 2.4], 'line-opacity': .7 } }),
      src('piste', 'line', 'aeroway', { minzoom: 10, paint: { 'line-color': '#3b2e24', 'line-width': zoom(10, 1, 15, 14) } }),
      src('haus', 'fill-extrusion', 'building', { minzoom: 13.5, filter: ['!=', ['get', 'hide_3d'], true], paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, '#33251a', 25, '#4a3525', 80, '#7a573a', 200, '#a87a4e'],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.6, ['coalesce', ['get', 'render_height'], 6]],
        'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.6, ['coalesce', ['get', 'render_min_height'], 0]],
        'fill-extrusion-opacity': .88 } }),
      label('t-strasse', 'transportation_name', is('class', 'primary', 'secondary', 'tertiary', 'trunk', 'minor'), zoom(13, 11, 18, 15), '#cdb59a', { 'symbol-placement': 'line', 'text-rotation-alignment': 'map', 'symbol-spacing': 320 }, 13.5),
      { maxzoom: 13.8, ...label('t-wasser', 'water_name', ['==', ['geometry-type'], 'Point'], zoom(8, 12, 15, 16), '#86b2b7', { 'text-letter-spacing': .08 }, 8) },
      label('t-park', 'park', ['all', ['has', 'name'], ['<=', ['coalesce', ['get', 'rank'], 9], 2]], 12, '#aaae7e', {}, 13),
      label('t-berg', 'mountain_peak', ['has', 'name'], 12, '#e0c5a3', { 'text-field': ['concat', '▲\n', name] }, 11),
      label('t-kiez', 'place', is('class', 'suburb', 'quarter', 'neighbourhood'), zoom(11, 11, 15, 15), '#c7ae93', { 'text-letter-spacing': .06 }, 11),
      label('t-ort', 'place', is('class', 'town', 'village'), zoom(8, 11, 14, 17), '#e2cfb8', {}, 8),
      label('t-stadt', 'place', is('class', 'city'), zoom(4, 12, 12, 24), '#f6ecdf', { 'text-font': ['Noto Sans Bold'] }, 3)
    ]
  };
})();
