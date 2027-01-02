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
 essen: 'M4.500 3v5a2.500 2.500 0 0 0 5 0V3M7 3v18M17 21V3c-2.500 1-3.500 4-3.500 9.500H17',
    cafe: 'M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10.500h1.300a2.700 2.700 0 0 1 0 5.500H17M8 3v2.500M12.500 3v2.500',
    kino: 'M3.500 10h17v10h-17zM3.500 10 3 6.500 19.500 3l.700 3.300zM8.500 9 7 5.700M14 7.700l-1.500-3.200',
    theater: 'M4 4.500c5 2 11 2 16 0v7c0 5-3.500 8-8 9.500-4.500-1.500-8-4.500-8-9.500zM7.500 10H10M14 10h2.500M8.500 14c2 2.500 5 2.500 7 0',
    konzert: 'M9 18V5l11-2v13M9 9l11-2M3.500 18a2.750 2.500 0 1 0 5.500 0a2.750 2.500 0 1 0-5.500 0M14.500 16a2.750 2.500 0 1 0 5.500 0a2.750 2.500 0 1 0-5.500 0',
    hotel: 'M3 5v14M3 15.500h18V19M21 15.500V13a3 3 0 0 0-3-3h-7v5.500M7 9.500a1.700 1.700 0 1 0 0 3.400a1.700 1.700 0 1 0 0-3.400',
    geld: 'M3 6.500h18v11H3zM12 9.300a2.700 2.700 0 1 0 0 5.400a2.700 2.700 0 1 0 0-5.400M6 10.500v3M18 10.500v3',
    apotheke: 'M9 3.500h6V9h5.500v6H15v5.500H9V15H3.500V9H9z',
    klinik: 'M4 20.500V6h16v14.500zM12 8.500v5.500M9.200 11.200h5.600M10 20.500V17h4v3.500M8 6V3.500h8V6',
    tanken: 'M4 20.500V4h9v16.500M2.500 20.500h12M6.500 7h4v3.500h-4zM13 12.500h1.500a2 2 0 0 1 2 2v2a1.700 1.700 0 0 0 3.400 0V9L17 5.500',
    parken: 'M4 4h16v16H4zM9.500 17V7.500H13a3 3 0 0 1 0 6H9.500',
    taxi: 'M3.500 17.500v-5l2.500-5h12l2.500 5v5zM3.500 12.500h17M9.500 7.500v-3h5v3M7 15.200h1M16 15.200h1M6 17.500V20M18 17.500V20',
    hier: 'M12 21.500s-7-6.200-7-11.700a7 7 0 0 1 14 0c0 5.500-7 11.700-7 11.700zM12 7.400a2.400 2.400 0 1 0 0 4.800a2.400 2.400 0 1 0 0-4.800',
    wetter: 'M8.500 19a3.800 3.800 0 0 1 .300-7.500 5 5 0 0 1 9.600 1.500 3 3 0 0 1-.400 6zM8.300 8.300a3.300 3.300 0 1 0-4 5M6.500 2.500v1.500M1 8.700h1.500M2.700 4.800l1 1M10.700 4.500l-1 1',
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
