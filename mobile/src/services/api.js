import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { DESTINATIONS } from '../data/mock';

// En Render, la API se sirve en el mismo dominio que la app web.
// Para desarrollo local, configura EXPO_PUBLIC_API_URL en mobile/.env.
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://turismoapp-ev2s.onrender.com/api';
export const USE_MOCK = false;

export async function uploadImage(path, asset, token) {
  const formData = new FormData();
  const fileName = asset.fileName || asset.uri?.split(/[\\/]/).pop()?.split('?')[0] || 'photo.jpg';
  if (Platform.OS === 'web' && asset.file) {
    formData.append('photo', asset.file, fileName);
  } else {
    if (typeof asset.uri !== 'string' || !asset.uri) {
      throw new Error('El selector no proporcionó una ruta de archivo compatible para subir la foto.');
    }
    formData.append('photo', new File(asset.uri), fileName);
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { Accept: 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: formData,
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('La carga de la foto tardó demasiado. Inténtalo de nuevo.');
    const detail = error instanceof Error && error.message ? ` Detalle: ${error.message}` : '';
    throw new Error(`No se recibió respuesta del servidor (${API_BASE_URL}). Comprueba la URL configurada y que el servicio de Render esté disponible.${detail}`);
  } finally {
    clearTimeout(timeout);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `No se pudo subir la foto (${response.status}).`);
  return data;
}

export async function request(path, options = {}, token) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(options.headers || {}),
      },
    });
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Tiempo de espera agotado. Revisa el servidor y la URL configurada.');
    throw new Error('No se pudo conectar con el servidor. Revisa la URL configurada y que el backend esté encendido.');
  } finally {
    clearTimeout(timeout);
  }
  if (!res.ok) {
    const responseText = await res.text();
    let body = {};
    try {
      body = responseText ? JSON.parse(responseText) : {};
    } catch {
      body = {};
    }
    const details = body.details && typeof body.details === 'object' && !Array.isArray(body.details)
      ? `\n${Object.values(body.details).join('\n')}`
      : '';
    if (res.status === 401) throw new Error('Tu sesión expiró. Cierra sesión y vuelve a entrar.');
    if (res.status === 404) {
      const responseHint = body.error || responseText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      throw new Error(`No se encontró la ruta (${options.method || 'GET'} ${API_BASE_URL}${path}, HTTP 404). ${responseHint}`.trim());
    }
    throw new Error((body.error || `Error ${res.status}`) + details);
  }
  return res.json();
}

export async function getMe(token) {
  return request('/auth/me', {}, token);
}

// Los ids de Atlas son ObjectId (24 caracteres hex). Los datos de ejemplo (d1, d2…) no se pueden guardar.
export const isObjectId = (value) => /^[a-f0-9]{24}$/i.test(String(value || ''));

const BUDGET_LABEL = { 'Económico': 'Económico', Moderado: 'Medio', Lujo: 'Lujo' };
const PALETTE = ['#2A9D8F', '#E76F51', '#457B9D', '#8D6E63', '#6D597A', '#F4A261'];
const offers = (items) => (items || []).map((item) => ({ name: item.nombre, price: Number(item.precio) || 0 }));

export function resolveImageUrl(uri) {
  if (!uri || typeof uri !== 'string') return null;
  const trimmed = uri.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('data:') || trimmed.startsWith('file:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  const serverOrigin = API_BASE_URL.replace(/\/api\/?$/, '');

  if (trimmed.startsWith('/')) {
    return `${serverOrigin}${trimmed}`;
  }

  const isPrivateIp = /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?(\/.*)?$/i.test(trimmed);
  if (isPrivateIp) {
    const isCurrentApiRemote = !/^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)/i.test(API_BASE_URL);
    if (isCurrentApiRemote) {
      const pathPart = trimmed.replace(/^https?:\/\/[^/]+/, '');
      return `${serverOrigin}${pathPart}`;
    }
  }

  return trimmed;
}

export function mapDestination(destination, index = 0) {
  const [lon, lat] = destination.ubicacion?.coordinates || [];
  const rawImages = destination.imagenes || [];
  const resolvedImages = rawImages.map(resolveImageUrl).filter(Boolean);
  return {
    id: String(destination._id),
    name: destination.nombre,
    city: destination.ciudad,
    country: destination.pais,
    region: destination.pais,
    types: destination.tipoViaje || [],
    interests: destination.intereses || [],
    budget: BUDGET_LABEL[destination.presupuesto] || 'Sin dato',
    lat,
    lon,
    emoji: '📍',
    color: PALETTE[index % PALETTE.length],
    image: resolvedImages[0] || null,
    images: resolvedImages,
    rating: destination.promedioCalificacion || 0,
    reviewsCount: destination.cantidadCalificaciones || 0,
    desc: destination.descripcion || '',
    lodging: offers(destination.alojamientos),
    activities: offers(destination.actividades),
    distanceKm: destination.distanciaKm,
  };
}

export const hasCoords = (d) => Number.isFinite(d?.lat) && Number.isFinite(d?.lon);

// Destinos: API si está disponible; si falla, caché offline; si no, datos locales (offline: true).
export async function getDestinations() {
  if (!USE_MOCK) {
    try {
      const records = await request('/destinations?limit=100');
      const data = records.map(mapDestination);
      await AsyncStorage.setItem('cache:destinations', JSON.stringify(data));
      return { data, source: 'atlas' };
    } catch (e) {
      console.warn('No se pudieron cargar destinos desde Atlas:', e.message);
      const cached = await AsyncStorage.getItem('cache:destinations');
      if (cached) return { data: JSON.parse(cached), source: 'cache' };
    }
  }
  return { data: DESTINATIONS, source: 'mock' };
}

// Destinos cercanos calculados por el backend (?lat&lng&km). Devuelve distanceKm.
export async function getNearbyDestinations(lat, lng, km = 50) {
  const records = await request(`/destinations?lat=${lat}&lng=${lng}&km=${km}&limit=20`);
  return records.map(mapDestination);
}

export const crud = (resource, token) => ({
  list: (query = '') => request(`/${resource}${query}`, {}, token),
  get: (id) => request(`/${resource}/${id}`, {}, token),
  create: (data) => request(`/${resource}`, { method: 'POST', body: JSON.stringify(data) }, token),
  update: (id, data) => request(`/${resource}/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token),
  remove: (id) => request(`/${resource}/${id}`, { method: 'DELETE' }, token),
});

export async function addForumReply(postId, comentario, token) {
  return request(`/forum_posts/${postId}/respuestas`, {
    method: 'POST',
    body: JSON.stringify({ comentario }),
  }, token);
}

// Clima en tiempo real (Open-Meteo, sin API key) con caché offline por destino.
export async function getWeather(dest) {
  const key = `cache:weather:${dest.id}`;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${dest.lat}&longitude=${dest.lon}&current=temperature_2m,weather_code,wind_speed_10m`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Clima ${res.status}`);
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
  if (code === 0) return 'Despejado';
  if (code <= 3) return 'Parcialmente nublado';
  if (code <= 48) return 'Niebla';
  if (code <= 67) return 'Lluvia';
  if (code <= 77) return 'Nieve';
  if (code <= 82) return 'Chubascos';
  return 'Tormenta';
}
export function weatherIcon(code) {
  if (code === 0) return 'sunny';

  if (code <= 3) return 'partly-sunny';

  if (code <= 48) return 'cloud';

  if (code <= 67) return 'rainy';

  if (code <= 77) return 'snow';

  if (code <= 82) return 'rainy';

  return 'thunderstorm';
}
export function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
