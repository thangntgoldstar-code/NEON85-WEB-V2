import { WeatherData, WeatherLocation } from '../types/clock';

export interface WeatherDescription {
  label: string;
  kind: 'clear' | 'partly' | 'cloudy' | 'rain' | 'storm' | 'fog' | 'snow';
}

export function mapWmoCode(code: number): WeatherDescription {
  if (code === 0) return { label: 'Trời quang đãng', kind: 'clear' };
  if (code === 1 || code === 2) return { label: 'Ít mây', kind: 'partly' };
  if (code === 3) return { label: 'Nhiều mây', kind: 'cloudy' };
  if (code === 45 || code === 48) return { label: 'Sương mù', kind: 'fog' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: 'Có mưa', kind: 'rain' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: 'Tuyết rơi', kind: 'snow' };
  }
  if (code >= 95) return { label: 'Mưa dông', kind: 'storm' };
  return { label: 'Ổn định', kind: 'partly' };
}

export async function fetchWeatherForLocation(loc: WeatherLocation): Promise<WeatherData> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&forecast_days=5&timezone=auto`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Không thể tải dữ liệu thời tiết');
  }
  const json = await response.json();
  const current = json.current;
  const dailyRaw = json.daily;
  const daily = Array.isArray(dailyRaw?.time)
    ? dailyRaw.time.slice(0, 5).map((date: string, idx: number) => ({
        date,
        weatherCode: Number(dailyRaw.weather_code?.[idx] ?? 0),
        tempMax: Math.round(dailyRaw.temperature_2m_max?.[idx] ?? 0),
        tempMin: Math.round(dailyRaw.temperature_2m_min?.[idx] ?? 0),
      }))
    : [];

  return {
    locationName: loc.name,
    temperature: Math.round(current.temperature_2m),
    apparentTemperature: Math.round(current.apparent_temperature),
    humidity: Math.round(current.relative_humidity_2m),
    windSpeed: Math.round(current.wind_speed_10m),
    weatherCode: Number(current.weather_code ?? 0),
    isDay: Boolean(current.is_day),
    updatedAt: Date.now(),
    daily,
  };
}

export async function searchWeatherCities(query: string): Promise<WeatherLocation[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=6&language=vi&format=json`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Lỗi tìm kiếm thành phố');
  }
  const json = await response.json();
  if (!Array.isArray(json.results)) return [];
  return json.results.map(
    (item: { name: string; country?: string; latitude: number; longitude: number }) => ({
      name: item.name,
      country: item.country,
      latitude: item.latitude,
      longitude: item.longitude,
    })
  );
}

export const PRESET_WEATHER_CITIES: WeatherLocation[] = [
  { name: 'TP. Hồ Chí Minh', country: 'Việt Nam', latitude: 10.8231, longitude: 106.6297 },
  { name: 'Hà Nội', country: 'Việt Nam', latitude: 21.0285, longitude: 105.8542 },
  { name: 'Đà Nẵng', country: 'Việt Nam', latitude: 16.0544, longitude: 108.2022 },
  { name: 'Tokyo', country: 'Nhật Bản', latitude: 35.6762, longitude: 139.6503 },
  { name: 'Seoul', country: 'Hàn Quốc', latitude: 37.5665, longitude: 126.978 },
  { name: 'New York', country: 'Hoa Kỳ', latitude: 40.7128, longitude: -74.006 },
];
