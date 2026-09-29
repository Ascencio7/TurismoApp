import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SEED_REVIEWS, SEED_POSTS } from '../data/mock';
import { getDestinations } from '../services/api';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// Hash simple SOLO para el prototipo local; con Laravel (Sanctum) la contraseña no se guarda en el dispositivo.
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h); };
const k = (name, email) => `u:${email}:${name}`;

export function AppProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [users, setUsers] = useState([]);
  const [user, setUser] = useState(null);
  const [destinations, setDestinations] = useState([]);
  const [prefs, setPrefs] = useState({ types: [], interests: [] });
  const [favorites, setFavorites] = useState([]);
  const [itineraries, setItineraries] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [reviews, setReviews] = useState(SEED_REVIEWS);
  const [posts, setPosts] = useState(SEED_POSTS);
  const [tickets, setTickets] = useState([]);
  const [loaded, setLoaded] = useState(false); // datos de usuario ya cargados (evita sobrescribir al iniciar sesión)

  useEffect(() => {
    (async () => {
      const u = JSON.parse((await AsyncStorage.getItem('users')) || '[]');
      const session = await AsyncStorage.getItem('session');
      const r = await AsyncStorage.getItem('reviews');
      const p = await AsyncStorage.getItem('posts');
      setUsers(u);
      if (r) setReviews(JSON.parse(r));
      if (p) setPosts(JSON.parse(p));
      setDestinations(await getDestinations());
      if (session) await loadUserData(session, u);
      setReady(true);
    })();
  }, []);

  const loadUserData = async (email, list) => {
    const found = list.find((x) => x.email === email);
    if (!found) return;
    const get = async (n, d) => JSON.parse((await AsyncStorage.getItem(k(n, email))) || JSON.stringify(d));
    setPrefs(await get('prefs', { types: [], interests: [] }));
    setFavorites(await get('favorites', []));
    setItineraries(await get('itineraries', []));
    setReservations(await get('reservations', []));
    setTickets(await get('tickets', []));
    setUser({ name: found.name, email: found.email });
    setLoaded(true);
  };

  const persist = (name, value) => { if (user && loaded) AsyncStorage.setItem(k(name, user.email), JSON.stringify(value)); };
  useEffect(() => { persist('prefs', prefs); }, [prefs]);
  useEffect(() => { persist('favorites', favorites); }, [favorites]);
  useEffect(() => { persist('itineraries', itineraries); }, [itineraries]);
  useEffect(() => { persist('reservations', reservations); }, [reservations]);
  useEffect(() => { persist('tickets', tickets); }, [tickets]);
  useEffect(() => { if (ready) AsyncStorage.setItem('reviews', JSON.stringify(reviews)); }, [reviews]);
  useEffect(() => { if (ready) AsyncStorage.setItem('posts', JSON.stringify(posts)); }, [posts]);

  const register = async (name, email, password) => {
    email = email.trim().toLowerCase();
    if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email)) return 'Ingresa un nombre y un correo válido.';
    if (password.length < 6) return 'La contraseña debe tener al menos 6 caracteres.';
    if (users.some((x) => x.email === email)) return 'Ese correo ya está registrado.';
    const nu = [...users, { name: name.trim(), email, pass: hash(password) }];
    setUsers(nu);
    await AsyncStorage.setItem('users', JSON.stringify(nu));
    await AsyncStorage.setItem('session', email);
    await loadUserData(email, nu);
    return null;
  };

  const login = async (email, password) => {
    email = email.trim().toLowerCase();
    const found = users.find((x) => x.email === email && x.pass === hash(password));
    if (!found) return 'Correo o contraseña incorrectos.';
    await AsyncStorage.setItem('session', email);
    await loadUserData(email, users);
    return null;
  };

  const logout = async () => {
    await AsyncStorage.removeItem('session');
    setLoaded(false);
    setUser(null); setFavorites([]); setItineraries([]); setReservations([]); setTickets([]);
    setPrefs({ types: [], interests: [] });
  };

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

  const addReview = (rv) => setReviews((r) => [{ ...rv, id: uid(), user: user.name }, ...r]);
  const addPost = (title, text) => setPosts((p) => [{ id: uid(), user: user.name, title, text, likes: 0, replies: [] }, ...p]);
  const likePost = (id) => setPosts((p) => p.map((x) => (x.id === id ? { ...x, likes: x.likes + 1 } : x)));
  const replyPost = (id, text) => setPosts((p) => p.map((x) => (x.id === id ? { ...x, replies: [...x.replies, { id: uid(), user: user.name, text }] } : x)));
  const addTicket = (subject, text) => setTickets((t) => [{ id: uid(), subject, text, date: new Date().toISOString().slice(0, 10), status: 'Enviado' }, ...t]);

  const ratingOf = useCallback((destId, base) => {
    const rs = reviews.filter((r) => r.destId === destId);
    return rs.length ? rs.reduce((s, r) => s + r.stars, 0) / rs.length : base;
  }, [reviews]);

  return (
    <Ctx.Provider value={{
      ready, user, destinations, prefs, favorites, itineraries, reservations, reviews, posts, tickets,
      register, login, logout, toggleFav, togglePref, addItinerary, removeItinerary, addDay, addToDay, removeFromDay,
      reserve, cancelReservation, addReview, addPost, likePost, replyPost, addTicket, ratingOf,
    }}>
      {children}
    </Ctx.Provider>
  );
}
