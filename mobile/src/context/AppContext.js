import React, { createContext, useContext, useEffect, useMemo, useState, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import { API_BASE_URL, addForumReply, crud, getDestinations, getMe, isObjectId, request, uploadImage, resolveImageUrl } from '../services/api';
import { setColorScheme } from '../theme';

const API_URL = `${API_BASE_URL}/auth`;

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const objectId = (value) => (value ? String(value) : '');
const themeStorageKey = (userData) => {
  const accountId = userData?.id || userData?._id || userData?.correo || userData?.email;
  if (!accountId) throw new Error('No se encontró un identificador de cuenta para guardar la apariencia.');
  return `theme:${String(accountId).trim().toLowerCase()}`;
};

// Antes de guardar en Atlas: los destinos de ejemplo (sin conexión) no tienen un id válido.
const assertSavable = (destId) => {
  if (!isObjectId(destId)) {
    throw new Error('Este destino viene de los datos de ejemplo (sin conexión a Atlas), así que no se puede guardar. Conéctate al servidor y vuelve a intentarlo.');
  }
};

const mapPost = (post) => ({
  id: objectId(post._id),
  authorId: objectId(post.usuarioId),
  user: post.autorNombre || 'Viajero',
  title: post.titulo,
  text: post.contenido,
  category: post.categoria,
  replies: (post.respuestas || []).map((reply) => ({
    id: objectId(reply.respuestaId),
    authorId: objectId(reply.usuarioId),
    user: reply.autorNombre || 'Viajero',
    text: reply.comentario,
  })),
});

const mapReview = (review) => ({
  id: objectId(review._id),
  destId: objectId(review.destinoId),
  authorId: objectId(review.usuarioId),
  user: review.autorNombre || 'Viajero',
  stars: review.calificacion,
  traveler: ({ Pareja: 'Parejas', Familia: 'Familias', Mochilero: 'Mochileros' })[review.tipoViajero] || review.tipoViajero,
  season: review.temporada?.replace('Temporada ', '') || 'Alta',
  budget: review.tipoPresupuesto === 'Moderado' ? 'Medio' : review.tipoPresupuesto,
  pros: (review.pros || []).join(', '),
  cons: (review.contras || []).join(', '),
  prosList: review.pros || [],
  consList: review.contras || [],
  photos: (review.fotos || []).map((url) => resolveImageUrl(url) || url),
  title: review.titulo || '',
  date: review.creadoEn,
  text: review.comentario || '',
});

const mapItinerary = (itinerary) => ({
  id: objectId(itinerary._id),
  name: itinerary.titulo,
  days: (itinerary.dias || []).map((day) => (day.actividades || []).map((activity) => objectId(activity.destinoId)).filter(Boolean)),
  fechaInicio: itinerary.fechaInicio,
  fechaFin: itinerary.fechaFin,
});

const mapBooking = (booking) => ({
  id: objectId(booking._id),
  destId: objectId(booking.destinoId),
  destName: booking.destinoNombre || '',
  destCity: booking.destinoCiudad || '',
  kind: booking.tipo,
  name: booking.titulo,
  price: Number(booking.precioTotal) || 0,
  date: new Date(booking.fechaInicio).toISOString().slice(0, 10),
  endDate: booking.fechaFin ? new Date(booking.fechaFin).toISOString().slice(0, 10) : null,
  people: Number(booking.cantidadPersonas) || 1,
  notes: booking.notas || '',
  tourId: objectId(booking.tourId),
  guideUserId: objectId(booking.guiaUsuarioId),
  guideName: booking.guiaUsuarioId ? (booking.guiaNombre || '') : '',
  touristName: booking.turistaNombre || 'Turista',
  touristEmail: booking.turistaCorreo || '',
  touristPhoto: booking.turistaFoto || '',
  status: booking.estado,
  createdAt: booking.creadoEn,
});

const mapTicket = (ticket) => ({
  id: objectId(ticket._id),
  subject: ticket.asunto,
  text: ticket.mensaje,
  status: ticket.estado,
  answer: ticket.respuesta || '',
  date: new Date(ticket.creadoEn || Date.now()).toISOString().slice(0, 10),
});

const mapEvent = (event) => ({
  id: objectId(event._id),
  destId: objectId(event.destinoId),
  title: event.titulo,
  description: event.descripcion || '',
  start: event.fechaInicio,
  end: event.fechaFin,
  free: !!event.esGratuito,
  price: Number(event.precioEntrada) || 0,
  status: event.estado,
});

const mapTourService = (tour) => ({
  id: objectId(tour._id),
  destId: objectId(tour.destinoId),
  guideId: objectId(tour.guiaUsuarioId),
  title: tour.titulo,
  description: tour.descripcion || '',
  duration: Number(tour.duracionHoras) || 0,
  price: Number(tour.precioPorPersona) || 0,
  includes: tour.incluye || [],
  active: !!tour.activo,
});

const mapNotification = (notification) => ({
  id: objectId(notification._id),
  title: notification.titulo,
  message: notification.mensaje,
  type: notification.tipo,
  actionLink: notification.enlaceAccion || '',
  read: !!notification.leido,
  createdAt: notification.creadoEn,
});

const mapSavedPlace = (place) => ({
  id: objectId(place._id),
  destId: objectId(place.destinoId),
  collection: place.coleccionPersonal || 'Favoritos',
  savedAt: place.guardadoEn,
});

const mapTourRequest = (item) => ({
  id: objectId(item._id),
  userId: objectId(item.usuarioId),
  guideUserId: objectId(item.guiaUsuarioId),
  destId: objectId(item.destinoId),
  destName: item.destinoNombre || '',
  destCity: item.destinoCiudad || '',
  destImage: item.destinoFoto || '',
  touristName: item.turistaNombre || item.autorNombre || 'Turista',
  touristEmail: item.turistaCorreo || '',
  touristPhoto: item.turistaFoto || '',
  guideName: item.guiaNombre || '',
  requirements: item.detallesRequerimiento || '',
  proposedDate: item.fechaPropuesta,
  peopleCount: Number(item.cantidadPersonas) || 1,
  offeredBudget: Number(item.presupuestoOfrecido) || 0,
  status: item.estado || 'Pendiente',
  createdAt: item.creadoEn,
});

const mapAvailability = (item) => ({
  id: objectId(item._id),
  guideUserId: objectId(item.guiaUsuarioId),
  date: item.fecha,
  status: item.estado || 'Disponible',
  bookingId: objectId(item.reservaId),
  notes: item.notas || '',
});

const mapGuideProfile = (item) => ({
  id: objectId(item._id),
  userId: objectId(item.usuarioId),
  license: item.licenciaTurismo || '',
  bio: item.biografia || '',
  languages: item.idiomas || ['Español'],
  departments: item.departamentosCobertura || [],
  hourlyRate: Number(item.tarifaPorHora) || 0,
  experienceYears: Number(item.experienciaAnos) || 0,
  available: item.disponible !== false,
  createdAt: item.creadoEn,
});

// La app muestra "Medio"; en Atlas se guarda "Moderado".
const budgetToApp = (value) => (value === 'Moderado' ? 'Medio' : value || 'Económico');
const budgetToDb = (value) => (value === 'Medio' ? 'Moderado' : value);

const toItineraryPayload = (itinerary) => ({
  titulo: itinerary.name,
  fechaInicio: itinerary.fechaInicio || new Date().toISOString(),
  fechaFin: itinerary.fechaFin || new Date().toISOString(),
  dias: itinerary.days.map((day, index) => ({
    numeroDia: index + 1,
    actividades: day.map((destinoId) => ({ destinoId })),
  })),
});

const toReviewPayload = (review) => ({
  destinoId: review.destId,
  calificacion: review.stars,
  titulo: review.title || '',
  comentario: review.text,
  tipoViajero: ({ Parejas: 'Pareja', Familias: 'Familia', Mochileros: 'Mochilero' })[review.traveler] || review.traveler,
  temporada: `Temporada ${review.season}`,
  tipoPresupuesto: review.budget === 'Medio' ? 'Moderado' : review.budget,
  pros: Array.isArray(review.prosList) ? review.prosList : (review.pros ? review.pros.split(',').map((item) => item.trim()).filter(Boolean) : []),
  contras: Array.isArray(review.consList) ? review.consList : (review.cons ? review.cons.split(',').map((item) => item.trim()).filter(Boolean) : []),
  fotos: review.photos || [],
});

export function AppProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [darkMode, setDarkMode] = useState(false);
  const [destinations, setDestinations] = useState([]);
  const [dataSource, setDataSource] = useState('atlas'); // 'atlas' | 'cache' | 'mock'
  const [prefs, setPrefs] = useState({ types: [], interests: [], budget: 'Económico' });
  const [favorites, setFavorites] = useState([]);
  const [itineraries, setItineraries] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [posts, setPosts] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [events, setEvents] = useState([]);
  const [tourServices, setTourServices] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [savedPlaces, setSavedPlaces] = useState([]);
  const [customTourRequests, setCustomTourRequests] = useState([]);
  const [guideAvailability, setGuideAvailability] = useState([]);
  const [guideProfile, setGuideProfile] = useState(null);
  const [guideBookings, setGuideBookings] = useState([]); // reservas de tours que los turistas hicieron al guía
  // Copia siempre actualizada de los itinerarios: evita guardar sobre una versión vieja
  // (p. ej. crear itinerario y agregar el destino en el mismo toque).
  const itinerariesRef = useRef([]);
  const setItinerariesSync = (update) => {
    const next = typeof update === 'function' ? update(itinerariesRef.current) : update;
    itinerariesRef.current = next;
    setItineraries(next);
  };

  const loadCloudData = async (token, legacyFavorites = user?.favorites || [], role = user?.role) => {
    const resources = [
      ['forum_posts', setPosts, (records) => records.map(mapPost)],
      ['reviews', setReviews, (records) => records.map(mapReview)],
      ['itineraries', setItinerariesSync, (records) => records.map(mapItinerary)],
      ['bookings', setReservations, (records) => records.map(mapBooking)],
      ['support_tickets', setTickets, (records) => records.map(mapTicket)],
      ['events', setEvents, (records) => records.map(mapEvent)],
      ['tour_services', setTourServices, (records) => records.map(mapTourService)],
      ['notifications', setNotifications, (records) => records.map(mapNotification)],
      ['custom_tour_requests', setCustomTourRequests, (records) => records.map(mapTourRequest)],
      ['guide_availability', setGuideAvailability, (records) => records.map(mapAvailability)],
    ];
    await Promise.all(resources.map(async ([resource, setData, map]) => {
      try {
        const records = await crud(resource, token).list();
        setData(map(records));
      } catch (error) {
        console.warn(`No se pudo cargar ${resource} desde Atlas:`, error.message);
      }
    }));
    if (role === 'guia') {
      try {
        const assigned = await crud('bookings', token).list('?comoGuia=true');
        setGuideBookings(assigned.map(mapBooking));
      } catch (error) {
        console.warn('No se pudieron cargar las reservas del guía:', error.message);
      }
    }
    try {
      const myProfile = await request('/guide_profiles/me', {}, token);
      if (myProfile) setGuideProfile(mapGuideProfile(myProfile));
    } catch {
      // Silencioso si no es guía o el perfil aún no existe
    }
    try {
      const tokenPlaces = await crud('saved_places', token).list();
      const savedIds = new Set(tokenPlaces.map((place) => String(place.destinoId)));
      const missingLegacyFavorites = legacyFavorites.filter((id) => isObjectId(id) && !savedIds.has(String(id)));
      for (const destinoId of missingLegacyFavorites) {
        try {
          const created = await crud('saved_places', token).create({ destinoId, coleccionPersonal: 'Favoritos' });
          tokenPlaces.push(created);
          savedIds.add(String(destinoId));
        } catch (error) {
          console.warn(`No se pudo migrar el destino guardado ${destinoId}:`, error.message);
        }
      }
      const mapped = tokenPlaces.map(mapSavedPlace);
      setSavedPlaces(mapped);
      setFavorites([...new Set(mapped.map((place) => place.destId))]);
    } catch (error) {
      console.warn('No se pudieron cargar los lugares guardados desde Atlas:', error.message);
    }
  };

  const applyUser = async (userData) => {
    const rawPhoto = userData.photo || userData.fotoPerfil || '';
    const normalizedUser = {
      ...userData,
      photo: resolveImageUrl(rawPhoto) || rawPhoto,
    };
    const savedTheme = await AsyncStorage.getItem(themeStorageKey(normalizedUser));
    const isDark = savedTheme === 'dark';
    setColorScheme(isDark);
    setDarkMode(isDark);
    setUser(normalizedUser);
    setPrefs({
      types: normalizedUser.prefs?.tiposDeViaje || [],
      interests: normalizedUser.prefs?.intereses || [],
      budget: budgetToApp(normalizedUser.prefs?.categoriaPresupuesto),
    });
    setFavorites(normalizedUser.favorites || []);
    await AsyncStorage.setItem('user_data', JSON.stringify(normalizedUser));
  };

  const loadDestinations = async () => {
    const { data, source } = await getDestinations();
    setDestinations(data || []);
    setDataSource(source);
  };

  const refresh = async () => {
    const token = await AsyncStorage.getItem('token');
    await Promise.all([loadDestinations(), token ? loadCloudData(token, user?.favorites || [], user?.role) : null]);
  };

  useEffect(() => {
    (async () => {
      try {
        const storedUser = await AsyncStorage.getItem('user_data');
        if (storedUser) {
          let token = await AsyncStorage.getItem('token');
          let profile = JSON.parse(storedUser);
          // Primero lo guardado en el teléfono (funciona sin internet)…
          await applyUser(profile);
          if (token) {
            // …y luego lo más reciente de Atlas (favoritos/preferencias hechos en otro teléfono).
            try {
              profile = await getMe(token);
              await applyUser(profile);
            } catch (error) {
              console.warn('No se pudo actualizar el perfil desde Atlas:', error.message);
              if (/sesión expiró/i.test(error.message)) {
                await AsyncStorage.multiRemove(['token', 'user_data']);
                setUser(null);
                token = null;
              }
            }
            if (token) await Promise.all([loadCloudData(token, profile.favorites || [], profile.role), loadDestinations()]);
            else await loadDestinations();
          } else {
            await loadDestinations();
          }
        } else {
          await loadDestinations();
        }
      } catch (err) {
        console.error('Error inicializando app:', err);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  // Función helper con Timeout para evitar congelamientos silenciosos si la IP falla
  const fetchWithTimeout = async (resource, options = {}) => {
    const { timeout = 8000 } = options;
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(resource, {
        ...options,
        signal: controller.signal
      });
      clearTimeout(id);
      return response;
    } catch (error) {
      clearTimeout(id);
      throw error;
    }
  };

  const register = async (name, email, password, rol = 'usuario', preferencias) => {
    try {
      console.log('Enviando registro a:', `${API_URL}/register`);
      const response = await fetchWithTimeout(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: name, correo: email, password, rol, preferencias }),
        timeout: 15000
      });

      const data = await response.json();
      if (!response.ok) return data.error || 'Error al registrar usuario.';

      await AsyncStorage.setItem('token', data.token);
      await applyUser(data.user);
      await loadCloudData(data.token, data.user.favorites || [], data.user.role);
      return null;
    } catch (err) {
      console.error('Error en register:', err);
      if (err.name === 'AbortError') {
        return 'Tiempo de espera agotado. Revisa si el servidor Node.js está activo.';
      }
      return 'No se pudo conectar con el servidor (Revisa tu red Wi-Fi o IP).';
    }
  };

  const login = async (email, password) => {
    try {
      console.log('Enviando login a:', `${API_URL}/login`);
      const response = await fetchWithTimeout(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ correo: email, password }),
        timeout: 15000
      });

      const data = await response.json();
      if (!response.ok) return data.error || 'Error al iniciar sesión.';

      await AsyncStorage.setItem('token', data.token);
      await applyUser(data.user);
      await loadCloudData(data.token, data.user.favorites || [], data.user.role);
      return null;
    } catch (err) {
      console.error('Error en login:', err);
      if (err.name === 'AbortError') {
        return 'Tiempo de espera agotado. Revisa si el servidor Node.js está activo.';
      }
      return 'No se pudo conectar con el servidor (Revisa tu red Wi-Fi o IP).';
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    const token = await AsyncStorage.getItem('token');
    if (!token) throw new Error('Inicia sesión para cambiar tu contraseña.');
    return request('/auth/password', {
      method: 'PATCH',
      body: JSON.stringify({ currentPassword, newPassword }),
    }, token);
  };

  const uploadProfilePhoto = async (asset) => {
    if (!asset || !user?.id) throw new Error('No se encontró la cuenta para guardar la foto.');
    const token = await AsyncStorage.getItem('token');
    const result = await uploadImage(`/admin/users/${user.id}/photo`, asset, token);
    const resolvedPhoto = resolveImageUrl(result.fotoPerfil) || result.fotoPerfil;
    const updatedUser = { ...user, photo: resolvedPhoto };
    setUser(updatedUser);
    await AsyncStorage.setItem('user_data', JSON.stringify(updatedUser));
    return updatedUser;
  };

  const logout = async () => {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user_data');
    setColorScheme(false);
    setDarkMode(false);
    setUser(null);
    setFavorites([]);
    setPrefs({ types: [], interests: [], budget: 'Económico' });
    setItinerariesSync([]);
    setReservations([]);
    setTickets([]);
    setEvents([]);
    setTourServices([]);
    setNotifications([]);
    setSavedPlaces([]);
    setGuideBookings([]);
    setCustomTourRequests([]);
  };

  const toggleDarkMode = async () => {
    if (!user) throw new Error('Inicia sesión para cambiar la apariencia.');
    const nextDarkMode = !darkMode;
    await AsyncStorage.setItem(themeStorageKey(user), nextDarkMode ? 'dark' : 'light');
    setColorScheme(nextDarkMode);
    setDarkMode(nextDarkMode);
  };

  // Funciones complementarias para las demás pantallas
  // Guarda en Atlas cambios del perfil (preferencias / favoritos). Devuelve el usuario actualizado.
  const saveProfile = async (changes) => {
    const token = await AsyncStorage.getItem('token');
    const updated = await request('/auth/me', { method: 'PATCH', body: JSON.stringify(changes) }, token);
    await AsyncStorage.setItem('user_data', JSON.stringify(updated));
    setUser(updated);
    return updated;
  };

  const savePlace = async (destId, collection = 'Favoritos') => {
    assertSavable(destId);
    const normalizedCollection = String(collection || '').trim() || 'Favoritos';
    if (savedPlaces.some((place) => place.destId === destId && place.collection.toLocaleLowerCase() === normalizedCollection.toLocaleLowerCase())) {
      throw new Error('Este destino ya está guardado en esa colección.');
    }
    const token = await AsyncStorage.getItem('token');
    const record = await crud('saved_places', token).create({ destinoId: destId, coleccionPersonal: normalizedCollection });
    const saved = mapSavedPlace(record);
    setSavedPlaces((places) => [...places, saved]);
    setFavorites((items) => items.includes(destId) ? items : [...items, destId]);
    return saved;
  };

  const removeSavedPlaces = async (ids) => {
    const removing = savedPlaces.filter((item) => ids.includes(item.id));
    if (!removing.length) return;
    const token = await AsyncStorage.getItem('token');
    await Promise.all(removing.map((place) => crud('saved_places', token).remove(place.id)));
    const removedIds = new Set(removing.map((place) => place.id));
    const remaining = savedPlaces.filter((item) => !removedIds.has(item.id));
    setSavedPlaces(remaining);
    const remainingDestinations = new Set(remaining.map((item) => item.destId));
    setFavorites((items) => items.filter((favorite) => remainingDestinations.has(favorite)));
  };

  const removeSavedPlace = (id) => removeSavedPlaces([id]);

  const toggleFav = async (id) => {
    if (!isObjectId(id)) return Alert.alert('Sin conexión', 'Los destinos de ejemplo no se pueden guardar en favoritos.');
    const existing = savedPlaces.find((place) => place.destId === id && place.collection === 'Favoritos');
    if (existing) return removeSavedPlace(existing.id);
    return savePlace(id, 'Favoritos');
  };

  const markNotificationRead = async (id, read = true) => {
    const token = await AsyncStorage.getItem('token');
    const record = await crud('notifications', token).update(id, { leido: read });
    setNotifications((items) => items.map((item) => item.id === id ? { ...item, read: record.leido } : item));
  };

  const refreshNotifications = useCallback(async () => {
    const token = await AsyncStorage.getItem('token');
    if (!token) {
      setNotifications([]);
      return;
    }
    const records = await crud('notifications', token).list();
    setNotifications(records.map(mapNotification));
  }, []);
const deleteNotification = useCallback(async (id) => {
  const token = await AsyncStorage.getItem('token');
  // Optimista: quita de la UI primero
  setNotifications((items) => items.filter((item) => item.id !== id));
  try {
    await crud('notifications', token).remove(id);
  } catch (error) {
    // Si falla el backend, recarga para restaurar el estado real
    try { await refreshNotifications(); } catch {}
    throw error;
  }
}, [refreshNotifications]);
//Para eliminar los elementos de notificaciones.
const deleteAllNotifications = useCallback(async () => {
  const token = await AsyncStorage.getItem('token');
  const snapshot = notifications;
  setNotifications([]);
  try {
    await Promise.all(snapshot.map((item) => crud('notifications', token).remove(item.id)));
  } catch (error) {
    try { await refreshNotifications(); } catch {}
    throw error;
  }
}, [notifications, refreshNotifications]);
  const prefsPayload = (p) => ({ tiposDeViaje: p.types, intereses: p.interests, categoriaPresupuesto: budgetToDb(p.budget) });

  const updatePrefs = async (next) => {
    const previous = prefs;
    setPrefs(next);
    try {
      await saveProfile({ preferencias: prefsPayload(next) });
    } catch (error) {
      setPrefs(previous);
      Alert.alert('No se guardaron tus preferencias', error.message);
    }
  };
  const togglePref = (kind, val) => updatePrefs({ ...prefs, [kind]: prefs[kind].includes(val) ? prefs[kind].filter((x) => x !== val) : [...prefs[kind], val] });
  const setBudgetPref = (val) => updatePrefs({ ...prefs, budget: val });

  // Fotos de destinos (solo guía/admin): agrega una URL a "imagenes" del destino en Atlas.
  const addDestinationPhoto = async (destId, url) => {
    assertSavable(destId);
    const dest = destinations.find((d) => d.id === destId);
    if ((dest?.images || []).includes(url)) throw new Error('Esa foto ya está agregada.');
    const token = await AsyncStorage.getItem('token');
    const images = [...(dest?.images || []), url];
    await crud('destinations', token).update(destId, { imagenes: images });
    setDestinations((items) => items.map((d) => (d.id === destId ? { ...d, images, image: images[0] } : d)));
  };
  const removeDestinationPhoto = async (destId, url) => {
    const dest = destinations.find((d) => d.id === destId);
    const token = await AsyncStorage.getItem('token');
    const images = (dest?.images || []).filter((u) => u !== url);
    await crud('destinations', token).update(destId, { imagenes: images });
    setDestinations((items) => items.map((d) => (d.id === destId ? { ...d, images, image: images[0] || null } : d)));
  };

  const addItinerary = async (name) => {
    const token = await AsyncStorage.getItem('token');
    const today = new Date().toISOString();
    const record = await crud('itineraries', token).create({ titulo: name, fechaInicio: today, fechaFin: today, dias: [{ numeroDia: 1, actividades: [] }] });
    const itinerary = mapItinerary(record);
    setItinerariesSync((items) => [...items, itinerary]);
    return itinerary.id;
  };

  const removeItinerary = async (id) => {
    const token = await AsyncStorage.getItem('token');
    await crud('itineraries', token).remove(id);
    setItinerariesSync((items) => items.filter((itinerary) => itinerary.id !== id));
  };

  const updateItinerary = async (id, update) => {
    const itinerary = itinerariesRef.current.find((item) => item.id === id);
    if (!itinerary) throw new Error('No se encontró el itinerario. Actualiza la pantalla e inténtalo de nuevo.');
    const next = update(itinerary);
    const token = await AsyncStorage.getItem('token');
    const record = await crud('itineraries', token).update(id, toItineraryPayload(next));
    const saved = mapItinerary(record);
    setItinerariesSync((items) => items.map((item) => item.id === id ? saved : item));
  };

  const addDay = (id) => updateItinerary(id, (itinerary) => ({ ...itinerary, days: [...itinerary.days, []] }));
  const addToDay = (id, day, destId) => { assertSavable(destId); return updateItinerary(id, (itinerary) => ({ ...itinerary, days: itinerary.days.map((items, index) => index === day ? [...items, destId] : items) })); };
  const removeFromDay = (id, day, itemIndex) => updateItinerary(id, (itinerary) => ({ ...itinerary, days: itinerary.days.map((items, index) => index === day ? items.filter((_, currentIndex) => currentIndex !== itemIndex) : items) }));

  // details = { start: 'YYYY-MM-DD', end?: 'YYYY-MM-DD', people, notes, total }
  const reserve = async (destId, kind, item, details = {}) => {
    assertSavable(destId);
    const token = await AsyncStorage.getItem('token');
    const day = (value) => new Date(`${value}T12:00:00`).toISOString();
    const record = await crud('bookings', token).create({
      destinoId: destId,
      tipo: kind,
      titulo: item.name,
      tourId: item.tourId || undefined,
      fechaInicio: details.start ? day(details.start) : new Date().toISOString(),
      fechaFin: details.end ? day(details.end) : undefined,
      cantidadPersonas: details.people || 1,
      notas: details.notes || '',
      precioTotal: details.total ?? item.price,
      estado: 'Pendiente',
    });
    const booking = mapBooking(record);
    setReservations((items) => [booking, ...items]);
    return booking;
  };

  // La reserva no se borra: queda como "Cancelado" para que el turista vea el historial.
  const cancelReservation = async (id) => {
    const token = await AsyncStorage.getItem('token');
    await crud('bookings', token).update(id, { estado: 'Cancelado' });
    setReservations((items) => items.map((item) => (item.id === id ? { ...item, status: 'Cancelado' } : item)));
  };

  const saveTourService = async (data, id) => {
    const token = await AsyncStorage.getItem('token');
    const api = crud('tour_services', token);
    const record = id ? await api.update(id, data) : await api.create(data);
    const saved = mapTourService(record);
    setTourServices((items) => id
      ? items.map((item) => item.id === id ? saved : item)
      : [saved, ...items]);
    return saved;
  };

  const deleteTourService = async (id) => {
    const token = await AsyncStorage.getItem('token');
    await crud('tour_services', token).remove(id);
    setTourServices((items) => items.filter((item) => item.id !== id));
  };

  const addReview = async (review) => {
    assertSavable(review.destId);
    const token = await AsyncStorage.getItem('token');
    const record = await crud('reviews', token).create(toReviewPayload(review));
    const saved = { ...mapReview(record), user: user?.name || 'Viajero' };
    setReviews((items) => [saved, ...items]);
    return saved;
  };

  const removeReview = async (id) => {
    const token = await AsyncStorage.getItem('token');
    await crud('reviews', token).remove(id);
    setReviews((items) => items.filter((item) => item.id !== id));
  };

  // Sube una foto de reseña y devuelve su URL (se guarda luego en review.photos).
  const uploadReviewPhoto = async (asset) => {
    const token = await AsyncStorage.getItem('token');
    const result = await uploadImage('/review_photos', asset, token);
    return resolveImageUrl(result.url) || result.url;
  };

  const addPost = async (title, text) => {
    const token = await AsyncStorage.getItem('token');
    const record = await crud('forum_posts', token).create({ titulo: title, contenido: text, categoria: 'Consejos' });
    const saved = { ...mapPost(record), user: user?.name || 'Viajero' };
    setPosts((items) => [saved, ...items]);
    return saved;
  };

  const updatePost = async (id, title, text) => {
    const token = await AsyncStorage.getItem('token');
    const record = await crud('forum_posts', token).update(id, { titulo: title, contenido: text });
    setPosts((items) => items.map((post) => post.id === id ? { ...post, title: record.titulo, text: record.contenido } : post));
  };

  const removePost = async (id) => {
    const token = await AsyncStorage.getItem('token');
    await crud('forum_posts', token).remove(id);
    setPosts((items) => items.filter((post) => post.id !== id));
  };
  const replyPost = async (id, text) => {
    const token = await AsyncStorage.getItem('token');
    const reply = await addForumReply(id, text, token);
    const mapped = { id: objectId(reply.respuestaId), authorId: objectId(reply.usuarioId), user: user?.name || 'Viajero', text: reply.comentario };
    setPosts((items) => items.map((post) => post.id === id ? { ...post, replies: [...post.replies, mapped] } : post));
  };
  const addTicket = async (subject, text) => {
    const token = await AsyncStorage.getItem('token');
    const record = await crud('support_tickets', token).create({ asunto: subject, mensaje: text });
    setTickets((items) => [mapTicket(record), ...items]);
  };

  const addCustomTourRequest = async (requestData) => {
    const token = await AsyncStorage.getItem('token');
    const record = await crud('custom_tour_requests', token).create(requestData);
    const mapped = mapTourRequest(record);
    setCustomTourRequests((items) => [mapped, ...items]);
    return mapped;
  };

  const updateCustomTourRequestStatus = async (id, status) => {
    const token = await AsyncStorage.getItem('token');
    const record = await crud('custom_tour_requests', token).update(id, { estado: status });
    const mapped = mapTourRequest(record);
    setCustomTourRequests((items) => items.map((item) => (item.id === id ? { ...item, ...mapped, status } : item)));
    return mapped;
  };

  const addGuideAvailability = async (availabilityData) => {
    const token = await AsyncStorage.getItem('token');
    const record = await crud('guide_availability', token).create(availabilityData);
    const mapped = mapAvailability(record);
    setGuideAvailability((items) => [mapped, ...items]);
    return mapped;
  };

  const deleteGuideAvailability = async (id) => {
    const token = await AsyncStorage.getItem('token');
    await crud('guide_availability', token).remove(id);
    setGuideAvailability((items) => items.filter((item) => item.id !== id));
  };

  const saveGuideProfile = async (profileData) => {
    const token = await AsyncStorage.getItem('token');
    const record = await request('/guide_profiles/me', { method: 'PATCH', body: JSON.stringify(profileData) }, token);
    const mapped = mapGuideProfile(record);
    setGuideProfile(mapped);
    return mapped;
  };

  const reloadGuideData = async () => {
    const token = await AsyncStorage.getItem('token');
    if (!token) return;
    try {
      const [reqRecords, availRecords, profRecord, assigned] = await Promise.all([
        crud('custom_tour_requests', token).list(),
        crud('guide_availability', token).list(),
        request('/guide_profiles/me', {}, token).catch(() => null),
        crud('bookings', token).list('?comoGuia=true').catch(() => null),
      ]);
      if (assigned) setGuideBookings(assigned.map(mapBooking));
      setCustomTourRequests(reqRecords.map(mapTourRequest));
      setGuideAvailability(availRecords.map(mapAvailability));
      if (profRecord) setGuideProfile(mapGuideProfile(profRecord));
    } catch (e) {
      console.warn('Error al recargar datos de guía:', e.message);
    }
  };

  // Bandeja unificada del guía: tours personalizados + reservas de sus tours.
  const guideInbox = useMemo(() => {
    const statusMap = { Pendiente: 'Pendiente', Confirmado: 'Aceptado', Cancelado: 'Rechazado' };
    const fromBookings = guideBookings.map((b) => ({
      id: b.id,
      source: 'booking',
      touristName: b.touristName,
      touristEmail: b.touristEmail,
      touristPhoto: b.touristPhoto,
      destId: b.destId,
      destName: b.destName,
      destCity: b.destCity,
      requirements: `Reserva del tour "${b.name}"${b.notes ? ` · ${b.notes}` : ''}`,
      proposedDate: `${b.date}T12:00:00`, // mediodía local: evita que se muestre el día anterior
      endDate: b.endDate,
      peopleCount: b.people,
      offeredBudget: b.price,
      status: statusMap[b.status] || b.status,
      createdAt: b.createdAt,
    }));
    const fromCustom = customTourRequests.map((r) => ({ ...r, source: 'custom' }));
    return [...fromBookings, ...fromCustom].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }, [guideBookings, customTourRequests]);

  const updateGuideInboxStatus = async (item, status) => {
    if (item.source !== 'booking') return updateCustomTourRequestStatus(item.id, status);
    const estado = { Aceptado: 'Confirmado', Rechazado: 'Cancelado' }[status];
    if (!estado) throw new Error('Las reservas de tours solo se pueden confirmar o rechazar.');
    const token = await AsyncStorage.getItem('token');
    const record = await crud('bookings', token).update(item.id, { estado });
    setGuideBookings((items) => items.map((b) => (b.id === item.id ? { ...b, status: record.estado } : b)));
    return record;
  };

  // Cada 30 s revisa alertas nuevas (y, si eres guía, solicitudes/reservas nuevas).
  useEffect(() => {
    if (!user?.id) return undefined;
    const timer = setInterval(async () => {
      try {
        await refreshNotifications();
        if (user.role === 'guia') await reloadGuideData();
      } catch {
        // sin conexión: se reintenta en el siguiente ciclo
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [user?.id, user?.role]);

  const ratingOf = useCallback((destId, base) => {
    const rs = reviews.filter((r) => r.destId === destId);
    return rs.length ? rs.reduce((s, r) => s + r.stars, 0) / rs.length : base;
  }, [reviews]);

  return (
    <Ctx.Provider value={{
      ready, user, darkMode, toggleDarkMode, destinations, dataSource, refresh, prefs, favorites, itineraries, reservations, reviews, posts, tickets,
      register, login, changePassword, uploadProfilePhoto, logout, toggleFav, togglePref, setBudgetPref, addDestinationPhoto, removeDestinationPhoto, addItinerary, removeItinerary, addDay, addToDay, removeFromDay,
      reserve, cancelReservation, saveTourService, deleteTourService, addReview, removeReview, addPost, updatePost, removePost, replyPost, addTicket, ratingOf,
      events, tourServices, notifications, savedPlaces, savePlace, removeSavedPlace, removeSavedPlaces, markNotificationRead, refreshNotifications, deleteNotification, deleteAllNotifications,
      customTourRequests, guideBookings, guideInbox, updateGuideInboxStatus, uploadReviewPhoto, guideAvailability, guideProfile, addCustomTourRequest, updateCustomTourRequestStatus, addGuideAvailability, deleteGuideAvailability, saveGuideProfile, reloadGuideData,
    }}>
      {children}
    </Ctx.Provider>
  );
}