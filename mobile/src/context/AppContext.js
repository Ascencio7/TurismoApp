import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, addForumReply, crud, getDestinations } from '../services/api';

const API_URL = `${API_BASE_URL}/auth`;

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const objectId = (value) => (value ? String(value) : '');

const mapPost = (post) => ({
  id: objectId(post._id),
  user: 'Viajero',
  title: post.titulo,
  text: post.contenido,
  category: post.categoria,
  replies: (post.respuestas || []).map((reply) => ({
    id: objectId(reply.respuestaId),
    user: 'Viajero',
    text: reply.comentario,
  })),
});

const mapReview = (review) => ({
  id: objectId(review._id),
  destId: objectId(review.destinoId),
  user: 'Viajero',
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
  days: (itinerary.dias || []).map((day) => (day.actividades || []).map((activity) => objectId(activity.destinoId))),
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
  const [prefs, setPrefs] = useState({ types: [], interests: [] });
  const [favorites, setFavorites] = useState([]);
  const [itineraries, setItineraries] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [posts, setPosts] = useState([]);
  const [tickets, setTickets] = useState([]);

  const loadCloudData = async (token) => {
    const resources = [
      ['forum_posts', setPosts, (records) => records.map(mapPost)],
      ['reviews', setReviews, (records) => records.map(mapReview)],
      ['itineraries', setItineraries, (records) => records.map(mapItinerary)],
      ['bookings', setReservations, (records) => records.filter((record) => record.estado !== 'Cancelado').map(mapBooking)],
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

  useEffect(() => {
    (async () => {
      try {
        const storedUser = await AsyncStorage.getItem('user_data');
        if (storedUser) {
          const userData = JSON.parse(storedUser);
          setUser(userData);
          const token = await AsyncStorage.getItem('token');
          if (token) await loadCloudData(token);
          if (userData.prefs) {
            setPrefs({
              types: userData.prefs.tiposDeViaje || [],
              interests: userData.prefs.intereses || []
            });
          }
        }
        const dests = await getDestinations();
        setDestinations(dests || []);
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

  const register = async (name, email, password) => {
    try {
      console.log('Enviando registro a:', `${API_URL}/register`);
      const response = await fetchWithTimeout(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: name, correo: email, password }),
        timeout: 8000
      });

      const data = await response.json();
      if (!response.ok) return data.error || 'Error al registrar usuario.';

      await AsyncStorage.setItem('token', data.token);
      await AsyncStorage.setItem('user_data', JSON.stringify(data.user));
      setUser(data.user);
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
        timeout: 8000
      });

      const data = await response.json();
      if (!response.ok) return data.error || 'Error al iniciar sesión.';

      await AsyncStorage.setItem('token', data.token);
      await AsyncStorage.setItem('user_data', JSON.stringify(data.user));
      setUser(data.user);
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

  const logout = async () => {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user_data');
    setUser(null);
    setFavorites([]);
    setItineraries([]);
    setReservations([]);
    setTickets([]);
  };

  // Funciones complementarias para las demás pantallas
  const toggleFav = (id) => setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  const togglePref = (kind, val) => setPrefs((p) => ({ ...p, [kind]: p[kind].includes(val) ? p[kind].filter((x) => x !== val) : [...p[kind], val] }));

  const addItinerary = async (name) => {
    const token = await AsyncStorage.getItem('token');
    const today = new Date().toISOString();
    const record = await crud('itineraries', token).create({ titulo: name, fechaInicio: today, fechaFin: today, dias: [{ numeroDia: 1, actividades: [] }] });
    const itinerary = mapItinerary(record);
    setItineraries((items) => [...items, itinerary]);
    return itinerary.id;
  };

  const removeItinerary = async (id) => {
    const token = await AsyncStorage.getItem('token');
    await crud('itineraries', token).remove(id);
    setItineraries((items) => items.filter((itinerary) => itinerary.id !== id));
  };

  const updateItinerary = async (id, update) => {
    const itinerary = itineraries.find((item) => item.id === id);
    if (!itinerary) return;
    const next = update(itinerary);
    const token = await AsyncStorage.getItem('token');
    const record = await crud('itineraries', token).update(id, toItineraryPayload(next));
    const saved = mapItinerary(record);
    setItineraries((items) => items.map((item) => item.id === id ? saved : item));
  };

  const addDay = (id) => updateItinerary(id, (itinerary) => ({ ...itinerary, days: [...itinerary.days, []] }));
  const addToDay = (id, day, destId) => updateItinerary(id, (itinerary) => ({ ...itinerary, days: itinerary.days.map((items, index) => index === day ? [...items, destId] : items) }));
  const removeFromDay = (id, day, itemIndex) => updateItinerary(id, (itinerary) => ({ ...itinerary, days: itinerary.days.map((items, index) => index === day ? items.filter((_, currentIndex) => currentIndex !== itemIndex) : items) }));

  const reserve = async (destId, kind, item) => {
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
    const token = await AsyncStorage.getItem('token');
    const record = await crud('reviews', token).create(toReviewPayload(review));
    const saved = mapReview(record);
    setReviews((items) => [saved, ...items]);
    return saved;
  };

  const addPost = async (title, text) => {
    const token = await AsyncStorage.getItem('token');
    const record = await crud('forum_posts', token).create({ titulo: title, contenido: text, categoria: 'Consejos' });
    const saved = { ...mapPost(record), user: user?.name || 'Viajero' };
    setPosts((items) => [saved, ...items]);
    return saved;
  };
  const replyPost = async (id, text) => {
    const token = await AsyncStorage.getItem('token');
    const reply = await addForumReply(id, text, token);
    const mapped = { id: objectId(reply.respuestaId), user: user?.name || 'Viajero', text: reply.comentario };
    setPosts((items) => items.map((post) => post.id === id ? { ...post, replies: [...post.replies, mapped] } : post));
  };
  const addTicket = (subject, text) => setTickets((t) => [{ id: uid(), subject, text, date: new Date().toISOString().slice(0, 10), status: 'Enviado' }, ...t]);

  const ratingOf = useCallback((destId, base) => {
    const rs = reviews.filter((r) => r.destId === destId);
    return rs.length ? rs.reduce((s, r) => s + r.stars, 0) / rs.length : base;
  }, [reviews]);

  return (
    <Ctx.Provider value={{
      ready, user, destinations, prefs, favorites, itineraries, reservations, reviews, posts, tickets,
      register, login, logout, toggleFav, togglePref, addItinerary, removeItinerary, addDay, addToDay, removeFromDay,
      reserve, cancelReservation, addReview, addPost, replyPost, addTicket, ratingOf
    }}>
      {children}
    </Ctx.Provider>
  );
}