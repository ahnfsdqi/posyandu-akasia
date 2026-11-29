function decodeWeatherCode(code) {
  if (code === 0) return { condition: 'Cerah', advice: 'Cuaca sangat nyaman untuk membawa balita' };
  if ([1, 2, 3].includes(code)) return { condition: 'Cerah Berawan', advice: 'Nyaman untuk berkunjung' };
  if ([45, 48].includes(code)) return { condition: 'Berkabut', advice: 'Hati-hati di perjalanan pagi' };
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) {
    return { condition: 'Berpotensi Hujan', advice: 'Disarankan membawa payung atau jas hujan' };
  }
  if ([95, 96, 99].includes(code)) return { condition: 'Hujan Petir', advice: 'Utamakan keselamatan saat menuju balai' };
  return { condition: 'Berawan', advice: 'Tetap jaga kondisi hangat balita' };
}

async function getForecast(targetDate) {
  const lat = process.env.OPEN_METEO_LAT || '-7.8667';
  const lon = process.env.OPEN_METEO_LON || '111.4667';
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,precipitation_probability_max&timezone=Asia%2FJakarta`;

  const response = await fetch(url);
  if (!response.ok) throw new Error('Gagal mengambil data dari Open-Meteo API.');
  const json = await response.json();

  const dates = json.daily?.time || [];
  let idx = targetDate ? dates.indexOf(targetDate) : 0;
  if (idx === -1) idx = 0;

  const code = json.daily.weather_code[idx];
  const decoded = decodeWeatherCode(code);

  return {
    date: dates[idx],
    tempMax: Math.round(json.daily.temperature_2m_max[idx]),
    rainChance: json.daily.precipitation_probability_max[idx] ?? 0,
    ...decoded
  };
}

module.exports = { getForecast };