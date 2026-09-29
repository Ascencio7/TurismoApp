import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SEED_REVIEWS, SEED_POSTS } from '../data/mock';
import { getDestinations } from '../services/api';

const API_URL = 'http://192.168.1.123:5000/api/auth'; // LA IP ES DE LA PC PROPIA

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function AppProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [destinations, setDestinations] = useState([]);
  const [prefs, setPrefs] = useState({ types: [], interests: [] });
  const [favorites, setFavorites] = useState([]);
  const [itineraries, setItineraries] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [reviews, setReviews] = useState(SEED_REVIEWS);
  const [posts, setPosts] = useState(SEED_POSTS);
  const [tickets, setTickets] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const storedUser = await AsyncStorage.getItem('user_data');
        if (storedUser) {
          const userData = JSON.parse(storedUser);
          setUser(userData);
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

  const addItinerary = (name) => { const it = { id: uid(), name, days: [[]] }; setItineraries((l) => [...l, it]); return it.id; };
  const removeItinerary = (id) => setItineraries((l) => l.filter((i) => i.id !== id));
  const updateItinerary = (id, fn) => setItineraries((l) => l.map((i) => (i.id === id ? fn(i) : i)));
  const addDay = (id) => updateItinerary(id, (i) => ({ ...i, days: [...i.days, []] }));
  const addToDay = (id, day, destId) => updateItinerary(id, (i) => ({ ...i, days: i.days.map((d, n) => (n === day ? [...d, destId] : d)) }));
  const removeFromDay = (id, day, idx) => updateItinerary(id, (i) => ({ ...i, days: i.days.map((d, n) => (n === day ? d.filter((_, j) => j !== idx) : d)) }));

  const reserve = (destId, kind, item) => setReservations((r) => [...r, { id: uid(), destId, kind, name: item.name, price: item.price, date: new Date().toISOString().slice(0, 10) }]);
  const cancelReservation = (id) => setReservations((r) => r.filter((x) => x.id !== id));

  const addReview = (rv) => setReviews((r) => [{ ...rv, id: uid(), user: user?.name || 'Anónimo' }, ...r]);
  const addPost = (title, text) => setPosts((p) => [{ id: uid(), user: user?.name || 'Anónimo', title, text, likes: 0, replies: [] }, ...p]);
  const likePost = (id) => setPosts((p) => p.map((x) => (x.id === id ? { ...x, likes: x.likes + 1 } : x)));
  const replyPost = (id, text) => setPosts((p) => p.map((x) => (x.id === id ? { ...x, replies: [...x.replies, { id: uid(), user: user?.name || 'Anónimo', text }] } : x)));
  const addTicket = (subject, text) => setTickets((t) => [{ id: uid(), subject, text, date: new Date().toISOString().slice(0, 10), status: 'Enviado' }, ...t]);

  const ratingOf = useCallback((destId, base) => {
    const rs = reviews.filter((r) => r.destId === destId);
    return rs.length ? rs.reduce((s, r) => s + r.stars, 0) / rs.length : base;
  }, [reviews]);

  return (
    <Ctx.Provider value={{
      ready, user, destinations, prefs, favorites, itineraries, reservations, reviews, posts, tickets,
      register, login, logout, toggleFav, togglePref, addItinerary, removeItinerary, addDay, addToDay, removeFromDay,
      reserve, cancelReservation, addReview, addPost, likePost, replyPost, addTicket, ratingOf
    }}>
      {children}
    </Ctx.Provider>
  );
}