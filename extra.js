// Zusätzliche reine Funktionen: Himmelsrichtung und Sonnenzeiten.
const Extra = (() => {
  const R = Math.PI / 180;
  function bearing(a, b) {
    const y = Math.sin((b.lon - a.lon) * R) * Math.cos(b.lat * R);
    const x = Math.cos(a.lat * R) * Math.sin(b.lat * R) - Math.sin(a.lat * R) * Math.cos(b.lat * R) * Math.cos((b.lon - a.lon) * R);
    return (Math.atan2(y, x) / R + 360) % 360;
  }
  const NAMES = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
  const wind = deg => NAMES[Math.round(deg / 45) % 8];
  const turn = (a, b) => ((a - b + 540) % 360) - 180;
  // Sonnenauf- und -untergang des Sonnentags, der dem Zeitpunkt am nächsten liegt. null = Polartag oder Polarnacht.
  function sun(ms, lat, lon) {
    const J = 2440587.5, n = Math.round(ms / 864e5 + J - 2451545 - .0009 + lon / 360);
    const js = n + .0009 - lon / 360, M = (357.5291 + .98560028 * js) % 360;
    const C = 1.9148 * Math.sin(M * R) + .02 * Math.sin(2 * M * R) + .0003 * Math.sin(3 * M * R), L = (M + C + 282.9372) % 360;
    const noon = 2451545 + js + .0053 * Math.sin(M * R) - .0069 * Math.sin(2 * L * R);
    const d = Math.asin(Math.sin(L * R) * Math.sin(23.4397 * R));
    const w = (Math.sin(-.833 * R) - Math.sin(lat * R) * Math.sin(d)) / (Math.cos(lat * R) * Math.cos(d));
    if (Math.abs(w) > 1) return null;
    const h = Math.acos(w) / R / 360, t = j => (j - J) * 864e5;
    return { rise: t(noon - h), set: t(noon + h) };
  }
  // Symbole der Rubriken, Linien auf 24 x 24.
  const ICONS = {
    bars: 'M4 4h16l-8 9zM12 13v7M8 20.500h8M7 7.500h10',
    club: 'M12 5.5V2M4 13.500a8 8 0 1 0 16 0a8 8 0 1 0-16 0M4.500 11h15M4.500 16h15M12 5.500c-4.500 4.500-4.500 11.500 0 16M12 5.500c4.500 4.500 4.500 11.500 0 16',
    kneipe: 'M5 8h11v12.500H5zM16 11h3.500v6H16M8.700 11.500v5.500M12.300 11.500v5.500M5 8c-1.500-3 1.500-5 3.500-3.500 1.500-2.500 5-2 5.500.500 2-.500 3.500 1.500 2 3',
    live: 'M9 18V5l11-2v13M9 9l11-2M3.500 18a2.750 2.500 0 1 0 5.500 0a2.750 2.500 0 1 0-5.500 0M14.500 16a2.750 2.500 0 1 0 5.500 0a2.750 2.500 0 1 0-5.500 0',
    natur: 'M2 19.500 9 6l4.500 8.500L16 11l6 8.500z',
    top: 'M12 3c.900 5.700 3.300 8.100 9 9-5.700.900-8.100 3.300-9 9-.900-5.700-3.300-8.100-9-9 5.700-.900 8.100-3.300 9-9z',
    laden: 'M2.500 4h3l2.500 11h10.500l2.500-8H6.500M9.500 19a1.500 1.500 0 1 0 0 .100M17 19a1.500 1.500 0 1 0 0 .100',
    strand: 'M2 9c3.300-3 6.700 3 10 0s6.700 3 10 0M2 15c3.300-3 6.700 3 10 0s6.700 3 10 0',
    kultur: 'M3 9 12 3.500 21 9zM5.500 9v9M10 9v9M14 9v9M18.500 9v9M3 20.500h18',
    geschichte: 'M6 20.500V9H4V4h3.500v2h3V4h3v2h3V4H20v5h-2v11.500zM10 20.500V16a2 2 0 0 1 4 0v4.500',
    mehr: 'm12 3 2.700 5.900 6.300.700-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.700z'
  };
  for (const k in ICONS) ICONS[k] = ICONS[k].replace(/(\.\d)00/g, '$1');
  return { bearing, wind, turn, sun, ICONS };
})();
if (typeof module !== 'undefined') module.exports = Extra;
