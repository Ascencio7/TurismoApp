import AsyncStorage from '@react-native-async-storage/async-storage';
import { DESTINATIONS } from '../data/mock';

// Cuando exista la API Laravel: pon USE_MOCK = false y ajusta API_BASE_URL.
// Emulador Android: http://10.0.2.2:8000/api | Dispositivo físico: http://IP_DE_TU_PC:8000/api
export const API_BASE_URL = 'http://10.0.2.2:8000/api';
export const USE_MOCK = true;

export async function request(path, options = {}, token) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return res.json();
}

// Destinos: API si está disponible; si falla, caché offline; si no, datos locales.
export async function getDestinations() {
  if (!USE_MOCK) {
    try {
      const data = await request('/destinations');
      await AsyncStorage.setItem('cache:destinations', JSON.stringify(data));
      return data;
    } catch (e) {
      const cached = await AsyncStorage.getItem('cache:destinations');
      if (cached) return JSON.parse(cached);
    }
  }
  return DESTINATIONS;
}

// Clima en tiempo real (Open-Meteo, sin API key) con caché offline por destino.
export async function getWeather(dest) {
  const key = `cache:weather:${dest.id}`;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${dest.lat}&longitude=${dest.lon}&current=temperature_2m,weather_code,wind_speed_10m`;
    const res = await fetch(url);
    const json = await res.json();
    const w = { temp: json.current.temperature_2m, wind: json.current.wind_speed_10m, code: json.current.weather_code };
    await AsyncStorage.setItem(key, JSON.stringify(w));
    return { ...w, offline: false };
  } catch (e) {
    const cached = await AsyncStorage.getItem(key);
    return cached ? { ...JSON.parse(cached), offline: true } : null;
  }
}

export function weatherLabel(code) {
  if (code === 0) return '☀️ Despejado';
  if (code <= 3) return '⛅ Parcialmente nublado';
  if (code <= 48) return '🌫️ Niebla';
  if (code <= 67) return '🌧️ Lluvia';
  if (code <= 77) return '❄️ Nieve';
  if (code <= 82) return '🌦️ Chubascos';
  return '⛈️ Tormenta';
}

export function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
