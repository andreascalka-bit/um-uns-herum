// Musik und Preisgefühl für Nightlife. Alles grobe Einordnung, keine Live-Preise.
// Quellen (Dez. 2026): europenightlife.com (Eintritt Berliner Clubs), expatistan.com (Bier und Cocktail in Berlin und Kapstadt), interestingbars.com, dazu die Bar-Guides aus bars.js.
const Info = (() => {
  // id: [Musik, Stufe 1 bis 3, Eintritt, Drinks]
  const ID = {
    '-1': ['', 2], '-2': ['', 2], '-3': ['', 2, '', 'Cocktail etwa 6 bis 8 € (120 bis 160 Rand)'], '-4': ['Rock und Blues, live', 1], '-5': ['DJ-Sets', 2], '-6': ['', 2], '-7': ['', 2], '-8': ['', 2], '-9': ['', 2], '-10': ['', 1], '-11': ['', 2], '-12': ['', 2],
    '-13': ['DJ-Sets im Keller', 2], '-14': ['Progressive House', 2], '-15': ['', 3], '-16': ['', 3], '-17': ['', 3], '-18': ['', 3], '-19': ['', 2], '-20': ['DJ-Sets, House', 2], '-21': ['', 1], '-22': ['Techno, House', 2], '-23': ['House, Techno', 2], '-24': ['House, Afro House', 3], '-25': ['DJ-Sets', 2],
    '-101': ['House, Deep House', 2, '18 bis 22 €'], '-102': ['Techno, oben House', 3, '20 bis 25 €'], '-103': ['Techno', 2, '15 bis 20 €'], '-104': ['Techno, Experimentelles', 1, '10 bis 15 €'], '-105': ['House, Techno', 2, '18 bis 22 €'], '-106': ['Techno, queer', 2, '12 bis 18 €'], '-107': ['House, Techno', 2, '15 bis 20 €'], '-108': ['Techno, House', 2, '15 bis 25 €'], '-109': ['Minimal, House', 1, '5 bis 10 €'], '-110': ['House, Melodic Techno', 2, '15 bis 20 €'], '-111': ['House, Tech House', 2, '15 bis 22 €'], '-112': ['Techno', 2], '-113': ['Disco, House', 1],
    '-114': ['', 3], '-115': ['', 3], '-116': ['', 3], '-117': ['', 2], '-118': ['', 3], '-119': ['', 2], '-120': ['', 3], '-121': ['', 2], '-122': ['', 2]
  };
  // Bekannte Clubs aus OpenStreetMap, nach Namen
  const NAME = {
    'Gretchen': ['Drum & Bass, Bass, Hip-Hop', 2, '15 bis 20 €'], 'SO36': ['Punk, Konzerte, queere Partys', 1, '10 bis 20 €'], 'RSO.Berlin': ['Techno', 2, '18 bis 22 €'], 'Zur Wilden Renate': ['House, Techno', 2, '15 bis 20 €'], 'Lido': ['Indie, Konzerte'], 'Matrix': ['Charts, Hip-Hop, House'], 'Kaffee Burger': ['Indie, Balkan, Partymix'], 'Soda Club': ['Salsa, House, Charts'], 'Die Busche': ['Pop, Schlager, queer'], 'Bi Nuu': ['Indie, Konzerte'], 'b-flat': ['Jazz'], 'Privatclub': ['Indie, Konzerte'], 'M-BIA': ['Techno'], 'Beate Uwe': ['House, Techno'], 'Arena Club': ['Techno'], 'Golden Gate': ['Techno, House'], 'MS Hoppetosse': ['Minimal, House'], 'Else': ['House, Techno, open air'], 'ÆDEN': ['House, Techno'], 'OXI': ['House, Techno'], 'Duncker': ['Gothic, Wave, Indie'], 'Astra Kulturhaus': ['Rock, Indie, Konzerte'], 'Badehaus': ['Indie, Konzerte'], 'Berghain Kantine': ['Konzerte, Indie, Elektronik'], 'Clärchens Ballhaus': ['Swing, Standard, Tango'], 'Quasimodo': ['Jazz, Soul, Funk'], 'Junction-Bar': ['Jazz, Soul, Funk'], 'Havanna': ['Salsa, Bachata'], 'MiSalsa': ['Salsa'], 'Humboldthain Club': ['Techno, House'], 'Maxxim Club': ['Charts, Hip-Hop'], 'Wild at Heart': ['Punk, Rock’n’Roll'], 'Roadrunners Rock & Motor Club': ['Rockabilly, Rock’n’Roll'], 'Hafenbar': ['Schlager, Partyhits'], 'A-Trane': ['Jazz'], 'Kunstfabrik Schlot': ['Jazz'], 'Alte Kantine': ['Partymix, 80er und 90er'],
    'Mercury Live': ['Rock, Indie, live'], 'The Mercury Lounge': ['Rock, Indie, live'], 'Independent Armchair Theatre': ['Indie, Elektronik, live'], 'Beaulah Bar': ['Pop, queer'], 'Evol': ['Indie, Alternative']
  };
  // Üblich je Art und Stadt: [Stufe, Eintritt, Drinks]
  const TYPE = {
    Berlin: { c: [2, 'meist 10 bis 20 €', 'Bier etwa 4 bis 6 €, Longdrink 8 bis 12 €'], d: [2, 'oft 5 bis 15 €', 'Bier etwa 4 bis 6 €'], m: [2, 'je nach Konzert, oft 15 bis 40 €', 'Bier etwa 4 bis 6 €'], b: [2, '', 'Bier etwa 4 bis 6 €, Cocktail 10 bis 14 €'], k: [1, '', 'Halber Liter Bier etwa 4 bis 5 €'], g: [1, '', 'Halber Liter Bier etwa 5 bis 6 €'] },
    Kapstadt: { c: [2, 'oft 5 bis 15 € (100 bis 300 Rand)', 'Bier etwa 2 bis 4 € (40 bis 70 Rand), Cocktail 5 bis 8 €'], m: [2, 'je nach Konzert', 'Bier etwa 2 bis 4 € (40 bis 70 Rand)'], b: [2, '', 'Bier etwa 2 bis 4 € (40 bis 70 Rand), Cocktail 5 bis 8 € (100 bis 150 Rand)'], k: [1, '', 'Bier etwa 2 bis 3 € (40 bis 60 Rand)'], g: [1, '', 'Bier etwa 2 bis 3 € (40 bis 60 Rand)'] }
  };
  const HIGH = { Berlin: 'Cocktail etwa 14 bis 18 €', Kapstadt: 'Cocktail etwa 8 bis 13 € (150 bis 250 Rand)' };
  const WORD = ['', 'eher günstig', 'mittel', 'gehoben'];
  function get(p) {
    if (!p.kind) return null;
    const city = Nacht.city(p)?.name, t = (TYPE[city] || {})[p.kind], own = ID[p.id] || (city && NAME[p.name]);
    const level = own?.[1] || t?.[0] || 0, music = own?.[0] || p.music || '';
    if (!level && !music) return null;
    const drinks = own?.[3] || (own?.[1] === 3 && p.kind === 'b' ? HIGH[city] : t?.[2]) || '';
    return { music, level, word: WORD[level], entry: own?.[2] || t?.[1] || '', drinks, own: !!own?.[1] };
  }
  return { get };
})();
if (typeof module !== 'undefined') module.exports = Info;
