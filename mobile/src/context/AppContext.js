import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import { API_BASE_URL, addForumReply, crud, getDestinations, getMe, isObjectId, request, uploadImage } from '../services/api';

const API_URL = `${API_BASE_URL}/auth`;

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const objectId = (value) => (value ? String(value) : '');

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
  kind: booking.tipo,
  name: booking.titulo,
  price: booking.precioTotal,
  date: new Date(booking.fechaInicio).toISOString().slice(0, 10),
  status: booking.estado,
});

const mapTicket = (ticket) => ({
  id: objectId(ticket._id),
  subject: ticket.asunto,
  text: ticket.mensaje,
  status: ticket.estado,
  answer: ticket.respuesta || '',
  date: new Date(ticket.creadoEn || Date.now()).toISOString().slice(0, 10),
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
  pros: review.pros ? review.pros.split(',').map((item) => item.trim()).filter(Boolean) : [],
  contras: review.cons ? review.cons.split(',').map((item) => item.trim()).filter(Boolean) : [],
});

export function AppProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [destinations, setDestinations] = useState([]);
  const [dataSource, setDataSource] = useState('atlas'); // 'atlas' | 'cache' | 'mock'
  const [prefs, setPrefs] = useState({ types: [], interests: [], budget: 'Económico' });
  const [favorites, setFavorites] = useState([]);
  const [itineraries, setItineraries] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [posts, setPosts] = useState([]);
  const [tickets, setTickets] = useState([]);
  // Copia siempre actualizada de los itinerarios: evita guardar sobre una versión vieja
  // (p. ej. crear itinerario y agregar el destino en el mismo toque).
  const itinerariesRef = useRef([]);
  const setItinerariesSync = (update) => {
    const next = typeof update === 'function' ? update(itinerariesRef.current) : update;
    itinerariesRef.current = next;
    setItineraries(next);
  };

  const loadCloudData = async (token) => {
    const resources = [
      ['forum_posts', setPosts, (records) => records.map(mapPost)],
      ['reviews', setReviews, (records) => records.map(mapReview)],
      ['itineraries', setItinerariesSync, (records) => records.map(mapItinerary)],
      ['bookings', setReservations, (records) => records.filter((record) => record.estado !== 'Cancelado').map(mapBooking)],
      ['support_tickets', setTickets, (records) => records.map(mapTicket)],
    ];
    await Promise.all(resources.map(async ([resource, setData, map]) => {
      try {
        const records = await crud(resource, token).list();
        setData(map(records));
      } catch (error) {
        console.warn(`No se pudo cargar ${resource} desde Atlas:`, error.message);
      }
    }));
  };

  // Guarda el usuario en memoria y en el teléfono, y aplica sus preferencias y favoritos de Atlas.
  const applyUser = async (userData) => {
    const normalizedUser = {
      ...userData,
      photo: userData.photo || userData.fotoPerfil || '',
    };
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
    await Promise.all([loadDestinations(), token ? loadCloudData(token) : null]);
  };

  useEffect(() => {
    (async () => {
      try {
        const storedUser = await AsyncStorage.getItem('user_data');
        if (storedUser) {
          const token = await AsyncStorage.getItem('token');
          // Primero lo guardado en el teléfono (funciona sin internet)…
          await applyUser(JSON.parse(storedUser));
          if (token) {
            // …y luego lo más reciente de Atlas (favoritos/preferencias hechos en otro teléfono).
            const refreshUser = getMe(token).then(applyUser).catch(async (error) => {
              console.warn('No se pudo actualizar el perfil desde Atlas:', error.message);
              if (/sesión expiró/i.test(error.message)) {
                await AsyncStorage.multiRemove(['token', 'user_data']);
                setUser(null);
              }
            });
            await Promise.all([refreshUser, loadCloudData(token), loadDestinations()]);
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
      await loadCloudData(data.token);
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
      await loadCloudData(data.token);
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
    const updatedUser = { ...user, photo: result.fotoPerfil };
    setUser(updatedUser);
    await AsyncStorage.setItem('user_data', JSON.stringify(updatedUser));
    return updatedUser;
  };

  const logout = async () => {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user_data');
    setUser(null);
    setFavorites([]);
    setPrefs({ types: [], interests: [], budget: 'Económico' });
    setItinerariesSync([]);
    setReservations([]);
    setTickets([]);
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

  // Favoritos: se marcan al instante y se guardan en Atlas; si falla, se revierte.
  const toggleFav = async (id) => {
    if (!isObjectId(id)) return Alert.alert('Sin conexión', 'Los destinos de ejemplo no se pueden guardar en favoritos.');
    const previous = favorites;
    const next = previous.includes(id) ? previous.filter((x) => x !== id) : [...previous, id];
    setFavorites(next);
    try {
      await saveProfile({ favoritos: next });
    } catch (error) {
      setFavorites(previous);
      Alert.alert('No se guardó el favorito', error.message);
    }
  };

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

  const reserve = async (destId, kind, item) => {
    assertSavable(destId);
    const token = await AsyncStorage.getItem('token');
    const record = await crud('bookings', token).create({
      destinoId: destId,
      tipo: kind,
      titulo: item.name,
      fechaInicio: new Date().toISOString(),
      precioTotal: item.price,
      estado: 'Pendiente',
    });
    const booking = mapBooking(record);
    setReservations((items) => [...items, booking]);
    return booking;
  };

  const cancelReservation = async (id) => {
    const token = await AsyncStorage.getItem('token');
    await crud('bookings', token).update(id, { estado: 'Cancelado' });
    setReservations((items) => items.filter((item) => item.id !== id));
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

  const ratingOf = useCallback((destId, base) => {
    const rs = reviews.filter((r) => r.destId === destId);
    return rs.length ? rs.reduce((s, r) => s + r.stars, 0) / rs.length : base;
  }, [reviews]);

  return (
    <Ctx.Provider value={{
      ready, user, destinations, dataSource, refresh, prefs, favorites, itineraries, reservations, reviews, posts, tickets,
      register, login, changePassword, uploadProfilePhoto, logout, toggleFav, togglePref, setBudgetPref, addDestinationPhoto, removeDestinationPhoto, addItinerary, removeItinerary, addDay, addToDay, removeFromDay,
      reserve, cancelReservation, addReview, removeReview, addPost, updatePost, removePost, replyPost, addTicket, ratingOf
    }}>
      {children}
    </Ctx.Provider>
  );
}