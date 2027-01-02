// Wetter von Open-Meteo, ohne Anmeldung. Der Standort geht nur auf etwa 1 km genau hinaus.
const Wetter = (() => {
  const url = c => 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({ latitude: c.lat.toFixed(2), longitude: c.lon.toFixed(2), timezone: 'auto', forecast_days: 7, forecast_hours: 24, current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,is_day', hourly: 'temperature_2m,precipitation_probability,weather_code,is_day', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_gusts_10m_max,uv_index_max' });
  const word = c => c === 0 ? 'Klar' : c === 1 ? 'Meist klar' : c === 2 ? 'Leicht bewölkt' : c === 3 ? 'Bewölkt' : c < 50 ? 'Nebel' : c < 60 ? 'Nieselregen' : c < 70 ? 'Regen' : c < 80 ? 'Schnee' : c < 85 ? 'Schauer' : c < 90 ? 'Schneeschauer' : 'Gewitter';
  const SUN = 'M12 7.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600 19 19M5 19l1.400-1.400M17.600 6.400 19 5', MOON = 'M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z',
    CLOUD = 'M7 17.500a4 4 0 0 1 .400-8 5.500 5.500 0 0 1 10.600 1.700 3.200 3.200 0 0 1-.500 6.300z';
  const draw = (c, day) => (c < 2 ? (day ? SUN : MOON) : c < 50 ? CLOUD : c >= 95 ? CLOUD.replace('M7 17.500', 'M7 15.500') + 'M12.500 15.500l-2.500 3.500h3.500L11.500 22' : CLOUD.replace('M7 17.500', 'M7 15.500') + 'M8.500 18.500l-.800 2.500M12.500 18.500l-.800 2.500M16.500 18.500l-.800 2.500').replace(/(\.\d)00/g, '$1');
  const day = (iso, i) => i === 0 ? 'Heute' : i === 1 ? 'Morgen' : ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(iso + 'T12:00').getDay()];
  const uv = v => v >= 8 ? 'sehr hoch' : v >= 6 ? 'hoch' : v >= 3 ? 'mittel' : 'niedrig';
  function tip(j, city) {
    const d = j.daily, t = [];
    if (d.uv_index_max[0] >= 8) t.push('Sehr starke Sonne: eincremen und mittags in den Schatten.');
    if (d.wind_gusts_10m_max[0] >= 50) t.push(city === 'Kapstadt' ? 'Kräftiger Wind. Die Tafelberg-Seilbahn kann dann stillstehen, schaut vorher auf ihren Status.' : 'Kräftiger Wind, passt draußen auf.');
    if (d.precipitation_probability_max[0] >= 50) t.push('Nehmt etwas gegen Regen mit.');
    return t.join(' ');
  }
  return { url, word, draw, day, uv, tip };
})();
if (typeof module !== 'undefined') module.exports = Wetter;
