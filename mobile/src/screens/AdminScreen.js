import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Dimensions, Image, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Chip, Section } from '../components/UI';
import { crud, request, uploadImage, resolveImageUrl } from '../services/api';
import { useApp } from '../context/AppContext';
import LeafletMap from '../components/LeafletMap';
import { colors } from '../theme';
import Input from '../components/Input';
import { exportResourceData, RESOURCE_TITLES } from '../services/reportService';
import { nonNegativeNumericInput } from '../utils/numericInput';
const SCREEN_W = Dimensions.get('window').width;

const RESOURCES = [
  { id: 'destinations', label: 'Destinos' },
  { id: 'users', label: 'Usuarios' },
  { id: 'bookings', label: 'Reservas' },
  { id: 'itineraries', label: 'Itinerarios' },
  { id: 'reviews', label: 'Reseñas' },
  { id: 'forum_posts', label: 'Foro' },
  { id: 'support_tickets', label: 'Soporte' },
  { id: 'events', label: 'Eventos' },
  { id: 'tour_services', label: 'Tours' },
  { id: 'custom_tour_requests', label: 'Solicitudes de Guía' },
  { id: 'guide_availability', label: 'Agenda de Guías' },
  { id: 'guide_profiles', label: 'Perfiles de Guías' },
  { id: 'notifications', label: 'Notificaciones' },
  { id: 'saved_places', label: 'Lugares guardados' },
];

const RESOURCE_ICONS = {
  destinations: 'location',
  users: 'people',
  bookings: 'receipt',
  itineraries: 'map',
  reviews: 'star',
  forum_posts: 'chatbubbles',
  support_tickets: 'help-buoy',
  events: 'calendar',
  tour_services: 'compass',
  custom_tour_requests: 'mail-unread',
  guide_availability: 'calendar-number',
  guide_profiles: 'ribbon',
  notifications: 'notifications',
  saved_places: 'bookmark',
};

const dateParts = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  if (!match) return null;
  const [, year, month, day] = match;
  const parsed = new Date(Number(year), Number(month) - 1, Number(day));
  if (parsed.getFullYear() !== Number(year) || parsed.getMonth() !== Number(month) - 1 || parsed.getDate() !== Number(day)) return null;
  return { year: Number(year), month: Number(month) - 1, day: Number(day) };
};

const dateValue = (value) => {
  const parts = dateParts(value);
  if (!parts) return '';
  return `${parts.year}-${String(parts.month + 1).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
};

const localDateTimeValue = (value) => {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const part = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}T${part(date.getHours())}:${part(date.getMinutes())}`;
};

const formatDate = (value) => {
  const parts = dateParts(value);
  if (!parts) return '';
  return `${String(parts.day).padStart(2, '0')}/${String(parts.month + 1).padStart(2, '0')}/${parts.year}`;
};

const FILTER_DEFS = {
  destinations: { label: 'Presupuesto', key: 'presupuesto', options: ['Económico', 'Moderado', 'Lujo'] },
  users: { label: 'Tipo de cuenta', key: 'rol', options: ['usuario', 'guia', 'admin'] },
  bookings: { label: 'Estado', key: 'estado', options: ['Pendiente', 'Confirmado', 'Cancelado'] },
  itineraries: {
    label: 'Fechas',
    options: ['Próximos', 'En curso', 'Finalizados'],
    matches: (record, range) => {
      const now = Date.now();
      const start = new Date(record.fechaInicio).getTime();
      const end = new Date(record.fechaFin).getTime();
      if (!Number.isFinite(start) || !Number.isFinite(end)) return false;
      if (range === 'Próximos') return start > now;
      if (range === 'En curso') return start <= now && end >= now;
      return end < now;
    },
  },
  reviews: { label: 'Calificación', key: 'calificacion', options: ['5', '4', '3', '2', '1'] },
  forum_posts: { label: 'Categoría', key: 'categoria', options: ['Consejos', 'Preguntas', 'Experiencias', 'Recomendaciones'] },
  support_tickets: { label: 'Estado', key: 'estado', options: ['Enviado', 'En revisión', 'Respondido'] },
  events: { label: 'Estado', key: 'estado', options: ['Programado', 'En Curso', 'Finalizado', 'Cancelado'] },
  tour_services: { label: 'Disponibilidad', key: 'activo', options: ['Disponible', 'Inactivo'], matches: (record, value) => String(!!record.activo) === String(value === 'Disponible') },
  custom_tour_requests: { label: 'Estado', key: 'estado', options: ['Pendiente', 'Aceptado', 'Rechazado', 'Completado'] },
  guide_availability: { label: 'Estado', key: 'estado', options: ['Disponible', 'Reservado', 'Bloqueado'] },
  guide_profiles: { label: 'Disponibilidad', key: 'disponible', options: ['Disponible', 'No disponible'], matches: (record, value) => String(!!record.disponible) === String(value === 'Disponible') },
  notifications: { label: 'Tipo', key: 'tipo', options: ['Reserva', 'Foro', 'Sistema', 'Promocion'] },
};

const FIELD_DEFS = {
  destinations: [
    { key: 'nombre', label: 'Nombre del lugar', required: true },
    { key: 'ciudad', label: 'Ciudad', required: true },
    { key: 'descripcion', label: 'Descripción', multiline: true },
    { key: 'tipoViaje', label: 'Tipos de viaje', commaList: true, placeholder: 'Playa, Aventura, Cultura' },
    { key: 'intereses', label: 'Intereses', commaList: true, placeholder: 'Naturaleza, Gastronomía' },
    { key: 'presupuesto', label: 'Presupuesto', select: ['Económico', 'Moderado', 'Lujo'] },
    { key: 'ubicacionMapa', label: 'Ubicación del destino', mapCoordinates: true },
    { key: 'alojamientosDraft', label: 'Alojamientos', offerList: 'alojamientos' },
    { key: 'actividadesDraft', label: 'Actividades', offerList: 'actividades' },
  ],
  users: [
    { key: 'nombreCompleto', label: 'Nombre completo', required: true },
    { key: 'correo', label: 'Correo electrónico', required: true },
    { key: 'password', label: 'Contraseña inicial', required: true, onlyCreate: true, secure: true, placeholder: 'Mínimo 6 caracteres' },
    { key: 'rol', label: 'Tipo de cuenta', select: ['usuario', 'guia', 'admin'] },
  ],
  bookings: [
    { key: 'usuarioId', label: 'Cuenta del viajero', selectAccounts: true, required: true },
    { key: 'destinoId', label: 'Lugar asociado', selectDestinations: true },
    { key: 'tipo', label: 'Tipo de reserva', select: ['Alojamiento', 'Actividad', 'Tour', 'Transporte'] },
    { key: 'titulo', label: 'Servicio', required: true },
    { key: 'fechaInicio', label: 'Fecha de la reserva', date: true },
    { key: 'precioTotal', label: 'Precio total', number: true },
    { key: 'estado', label: 'Estado', select: ['Pendiente', 'Confirmado', 'Cancelado'] },
  ],
  itineraries: [
    { key: 'usuarioId', label: 'Cuenta del viajero', selectAccounts: true, required: true },
    { key: 'titulo', label: 'Nombre del itinerario', required: true },
    { key: 'descripcion', label: 'Descripción', multiline: true },
    { key: 'fechaInicio', label: 'Fecha de inicio', date: true },
    { key: 'fechaFin', label: 'Fecha de fin', date: true },
  ],
  reviews: [
    { key: 'usuarioId', label: 'Cuenta del viajero', selectAccounts: true, required: true },
    { key: 'destinoId', label: 'Lugar reseñado', selectDestinations: true, required: true },
    { key: 'calificacion', label: 'Calificación', select: ['1', '2', '3', '4', '5'], number: true },
    { key: 'comentario', label: 'Comentario', multiline: true },
    { key: 'tipoViajero', label: 'Tipo de viajero', select: ['Pareja', 'Familia', 'Mochilero', 'Solo', 'Amigos'] },
    { key: 'temporada', label: 'Temporada', select: ['Temporada Alta', 'Temporada Baja'] },
    { key: 'tipoPresupuesto', label: 'Presupuesto', select: ['Económico', 'Moderado', 'Lujo'] },
  ],
  forum_posts: [
    { key: 'usuarioId', label: 'Cuenta del autor', selectAccounts: true, required: true },
    { key: 'titulo', label: 'Título', required: true },
    { key: 'contenido', label: 'Publicación', multiline: true, required: true },
    { key: 'categoria', label: 'Categoría', select: ['Consejos', 'Preguntas', 'Experiencias', 'Recomendaciones'] },
  ],
  support_tickets: [
    { key: 'usuarioId', label: 'Cuenta del viajero', selectAccounts: true, required: true },
    { key: 'asunto', label: 'Asunto', required: true },
    { key: 'mensaje', label: 'Mensaje', multiline: true, required: true },
    { key: 'estado', label: 'Estado', select: ['Enviado', 'En revisión', 'Respondido'] },
    { key: 'respuesta', label: 'Respuesta al usuario', multiline: true },
  ],
  events: [
    { key: 'destinoId', label: 'Destino donde se realiza', selectDestinations: true, required: true },
    { key: 'titulo', label: 'Nombre del evento', required: true },
    { key: 'descripcion', label: 'Descripción', multiline: true },
    { key: 'fechaInicio', label: 'Fecha y hora de inicio', date: true, dateTime: true, required: true },
    { key: 'fechaFin', label: 'Fecha y hora de finalización', date: true, dateTime: true, required: true },
    { key: 'esGratuito', label: '¿Es gratuito?', boolean: true },
    { key: 'precioEntrada', label: 'Precio de entrada', number: true },
    { key: 'estado', label: 'Estado', select: ['Programado', 'En Curso', 'Finalizado', 'Cancelado'] },
  ],
  tour_services: [
    { key: 'guiaUsuarioId', label: 'Guía responsable', selectGuides: true, required: true },
    { key: 'destinoId', label: 'Destino del tour', selectDestinations: true, required: true },
    { key: 'titulo', label: 'Nombre del tour', required: true },
    { key: 'descripcion', label: 'Descripción', multiline: true },
    { key: 'duracionHoras', label: 'Duración en horas', number: true },
    { key: 'precioPorPersona', label: 'Precio por persona', number: true, required: true },
    { key: 'incluye', label: '¿Qué incluye?', commaList: true, placeholder: 'Guía, entrada al parque, hidratación' },
    { key: 'activo', label: 'Tour disponible', boolean: true },
  ],
  custom_tour_requests: [
    { key: 'usuarioId', label: 'Turista solicitante', selectAccounts: true, required: true },
    { key: 'guiaUsuarioId', label: 'Guía asignado (opcional)', selectGuides: true },
    { key: 'destinoId', label: 'Destino solicitado', selectDestinations: true, required: true },
    { key: 'detallesRequerimiento', label: 'Detalles del requerimiento', multiline: true },
    { key: 'fechaPropuesta', label: 'Fecha propuesta', date: true, required: true },
    { key: 'cantidadPersonas', label: 'Cantidad de personas', number: true, integer: true, required: true },
    { key: 'presupuestoOfrecido', label: 'Presupuesto ofrecido ($)', number: true },
    { key: 'estado', label: 'Estado', select: ['Pendiente', 'Aceptado', 'Rechazado', 'Completado'] },
  ],
  guide_availability: [
    { key: 'guiaUsuarioId', label: 'Guía', selectGuides: true, required: true },
    { key: 'fecha', label: 'Fecha de la agenda', date: true, required: true },
    { key: 'estado', label: 'Estado', select: ['Disponible', 'Reservado', 'Bloqueado'] },
    { key: 'notas', label: 'Notas o motivo', multiline: true },
  ],
  guide_profiles: [
    { key: 'usuarioId', label: 'Cuenta del guía', selectGuides: true, required: true },
    { key: 'licenciaTurismo', label: 'N° Licencia / Carnet CORSATUR', required: true },
    { key: 'biografia', label: 'Biografía y especialidades', multiline: true },
    { key: 'idiomas', label: 'Idiomas', commaList: true, placeholder: 'Español, Inglés' },
    { key: 'departamentosCobertura', label: 'Departamentos de cobertura', commaList: true, placeholder: 'Santa Ana, La Libertad, Sonsonate' },
    { key: 'tarifaPorHora', label: 'Tarifa base por hora ($)', number: true },
    { key: 'experienciaAnos', label: 'Años de experiencia', number: true, integer: true },
    { key: 'disponible', label: '¿Aceptando clientes?', boolean: true },
  ],
  notifications: [
    { key: 'usuarioId', label: 'Enviar a la cuenta', selectAccounts: true, required: true },
    { key: 'titulo', label: 'Título', required: true },
    { key: 'mensaje', label: 'Mensaje', multiline: true, required: true },
    { key: 'tipo', label: 'Tipo', select: ['Reserva', 'Foro', 'Sistema', 'Promocion'] },
    { key: 'enlaceAccion', label: 'Enlace de acción (opcional)' },
  ],
  saved_places: [
    { key: 'usuarioId', label: 'Cuenta del viajero', selectAccounts: true, required: true },
    { key: 'destinoId', label: 'Lugar guardado', selectDestinations: true, required: true },
    { key: 'coleccionPersonal', label: 'Colección personal' },
  ],
};

const DEFAULTS = {
  destinations: { nombre: '', ciudad: '', pais: 'El Salvador', descripcion: '', tipoViaje: [], intereses: [], ubicacion: { type: 'Point', coordinates: [-89.19, 13.69] }, imagenes: [], presupuesto: 'Económico', promedioCalificacion: 0, cantidadCalificaciones: 0, alojamientos: [], actividades: [] },
  users: { nombreCompleto: '', correo: '', rol: 'usuario', password: '' },
  bookings: { tipo: 'Actividad', titulo: '', fechaInicio: new Date().toISOString(), precioTotal: 0, estado: 'Pendiente' },
  itineraries: { titulo: '', descripcion: '', fechaInicio: new Date().toISOString(), fechaFin: new Date().toISOString(), dias: [] },
  reviews: { calificacion: 5, comentario: '', tipoViajero: 'Solo', temporada: 'Temporada Alta', tipoPresupuesto: 'Moderado', pros: [], contras: [] },
  forum_posts: { titulo: '', contenido: '', categoria: 'Consejos', respuestas: [] },
  support_tickets: { asunto: '', mensaje: '', estado: 'Enviado', respuesta: '' },
  events: { titulo: '', descripcion: '', fechaInicio: new Date().toISOString(), fechaFin: new Date().toISOString(), esGratuito: false, precioEntrada: 0, estado: 'Programado' },
  tour_services: { titulo: '', descripcion: '', duracionHoras: 1, precioPorPersona: 0, incluye: [], activo: true },
  custom_tour_requests: { detallesRequerimiento: '', fechaPropuesta: new Date().toISOString(), cantidadPersonas: 1, presupuestoOfrecido: 0, estado: 'Pendiente' },
  guide_availability: { fecha: new Date().toISOString(), estado: 'Disponible', notas: '' },
  guide_profiles: { licenciaTurismo: '', biografia: '', idiomas: ['Español'], departamentosCobertura: [], tarifaPorHora: 0, experienciaAnos: 0, disponible: true },
  notifications: { usuarioId: '', titulo: '', mensaje: '', tipo: 'Sistema', enlaceAccion: '', leido: false },
  saved_places: { coleccionPersonal: 'Favoritos', guardadoEn: new Date().toISOString() },
};

const optionForRecord = (record, resource, field) => {
  if (field.key === 'calificacion') return String(record.calificacion ?? '5');
  if (field.boolean) return !!record[field.key];
  if (field.dateTime) return localDateTimeValue(record[field.key]);
  if (field.mapCoordinates) return '';
  if (field.offerList) return (record?.[field.offerList] || []).map((offer) => ({ nombre: String(offer.nombre || ''), precio: String(offer.precio ?? '') }));
  if (field.key === 'alojamientosText') return (record.alojamientos || []).map((offer) => `${offer.nombre}:${offer.precio}`).join(', ');
  if (field.key === 'actividadesText') return (record.actividades || []).map((offer) => `${offer.nombre}:${offer.precio}`).join(', ');
  const value = record[field.key];
  return field.commaList ? (value || []).join(', ') : value == null ? '' : String(value);
};

const formForRecord = (resource, record) => {
  const form = Object.fromEntries(FIELD_DEFS[resource].map((field) => [field.key, optionForRecord(record, resource, field)]));
  if (resource === 'destinations') {
    const [lon, lat] = record?.ubicacion?.coordinates || DEFAULTS.destinations.ubicacion.coordinates;
    form.latitud = String(lat);
    form.longitud = String(lon);
  }
  return form;
};

const toPayload = (resource, form, original) => {
  const result = { ...DEFAULTS[resource], ...(original || {}) };
  for (const field of FIELD_DEFS[resource]) {
    const raw = form[field.key] ?? '';
    if (field.mapCoordinates) continue;
    if (field.key === 'latitud' || field.key === 'longitud') continue;
    if (field.boolean) {
      result[field.key] = !!raw;
      continue;
    }
    if (field.dateTime) {
      const date = new Date(raw);
      if (!Number.isFinite(date.getTime())) throw new Error(`${field.label} necesita una fecha y hora válidas.`);
      result[field.key] = date.toISOString();
      continue;
    }
    if (field.offerList) {
      result[field.offerList] = (Array.isArray(raw) ? raw : [])
        .map((offer) => ({ nombre: String(offer.nombre || '').trim(), precio: String(offer.precio ?? '').trim() }))
        .filter((offer) => offer.nombre || offer.precio)
        .map((offer) => {
          const precio = Number(offer.precio);
          if (!offer.nombre || !offer.precio || !Number.isFinite(precio) || precio < 0) {
            throw new Error(`Completa el nombre y un precio válido en ${field.label.toLocaleLowerCase()}.`);
          }
          return { nombre: offer.nombre, precio };
        });
      continue;
    }
    if (field.commaList) {
      result[field.key] = String(raw).split(',').map((value) => value.trim()).filter(Boolean);
    } else if (field.number) {
      if (raw === '') {
        if (field.required) throw new Error(`${field.label} es obligatorio.`);
        continue;
      }
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed < 0 || (field.integer && !Number.isInteger(parsed))) {
        throw new Error(`${field.label} debe ser ${field.integer ? 'un número entero mayor o igual a cero' : 'un número mayor o igual a cero'}.`);
      }
      result[field.key] = parsed;
    } else if (raw !== '' || field.required || field.select) {
      result[field.key] = field.number && raw !== '' ? Number(raw) : raw;
    }
  }
  if (resource === 'destinations') {
    const lat = Number(form.latitud);
    const lon = Number(form.longitud);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      throw new Error('Revisa las coordenadas: latitud entre -90 y 90, longitud entre -180 y 180.');
    }
    result.ubicacion = { type: 'Point', coordinates: [lon, lat] };
  }
  return result;
};

const describeRecord = (record, resource) => {
  if (resource === 'users') return `${record.correo || ''} · ${record.rol || 'usuario'}`;
  if (resource === 'destinations') return `${record.ciudad || ''} · ${record.pais || ''}`;
  if (resource === 'bookings') return `${record.titulo || ''} · ${record.estado || ''}`;
  if (resource === 'events') return `${record.estado || ''} · ${record.fechaInicio ? new Date(record.fechaInicio).toLocaleDateString('es-SV') : ''}`;
  if (resource === 'tour_services') return `${record.activo ? 'Disponible' : 'Inactivo'} · $${record.precioPorPersona ?? 0} por persona`;
  if (resource === 'custom_tour_requests') return `${record.estado || 'Pendiente'} · ${record.cantidadPersonas || 1} pers. · $${record.presupuestoOfrecido || 0} USD`;
  if (resource === 'guide_availability') return `${record.estado || 'Disponible'}${record.guiaCorreo ? ` · ${record.guiaCorreo}` : ''} · ${record.notas || 'Sin notas'}`;
  if (resource === 'guide_profiles') {
    const email = record.correo || record.usuarioCorreo || record.guiaCorreo;
    const emailPart = email ? ` · ${email}` : '';
    return `Lic. ${record.licenciaTurismo || 'S/N'}${emailPart} · ${record.disponible ? 'Disponible' : 'No disp.'} · $${record.tarifaPorHora || 0}/h`;
  }
  if (resource === 'notifications') {
    return `ID destinatario: ${record.usuarioId || 'no asignado'} · ${record.tipo || ''} · ${record.leido ? 'Leída' : 'No leída'}`;
  }
  if (resource === 'saved_places') return record.coleccionPersonal || 'Favoritos';
  if (resource === 'itineraries') return record.titulo || '';
  if (resource === 'reviews') return `${record.calificacion || ''} ★ · ${record.comentario || ''}`;
  if (resource === 'forum_posts') return record.contenido || '';
  return `${record.asunto || ''} · ${record.estado || ''}`;
};

function recordName(record, resource) {
  if (resource === 'users') return record.nombreCompleto || record.correo || 'Usuario';
  if (resource === 'destinations') return record.nombre || 'Destino';
  if (resource === 'bookings') return record.titulo || 'Reserva';
  if (resource === 'itineraries') return record.titulo || 'Itinerario';
  if (resource === 'reviews') return record.titulo || 'Reseña';
  if (resource === 'forum_posts') return record.titulo || 'Publicación';
  if (resource === 'custom_tour_requests') return record.turistaNombre ? `Solicitud: ${record.turistaNombre}` : 'Solicitud de Tour';
  if (resource === 'guide_availability') return record.guiaNombre ? `Agenda: ${record.guiaNombre}` : 'Agenda de Guía';
  if (resource === 'guide_profiles') return record.nombreCompleto || record.usuarioNombre || record.guiaNombre || (record.licenciaTurismo ? `Guía Lic. ${record.licenciaTurismo}` : 'Perfil de Guía');
  if (resource === 'events' || resource === 'tour_services' || resource === 'notifications') return record.titulo || 'Registro';
  if (resource === 'saved_places') return record.destinoId || 'Lugar guardado';
  return record.asunto || 'Consulta';
}

function getUserRoleInfo(rol) {
  if (rol === 'admin') {
    return {
      label: 'Administrador',
      color: '#7B2CBF',
      badgeBg: 'rgba(123, 44, 191, 0.12)',
      bg: 'rgba(123, 44, 191, 0.15)',
      border: '#7B2CBF',
      icon: 'shield-checkmark',
    };
  }
  if (rol === 'guia') {
    return {
      label: 'Guía Turístico',
      color: '#2A9D8F',
      badgeBg: 'rgba(42, 157, 143, 0.12)',
      bg: 'rgba(42, 157, 143, 0.15)',
      border: '#2A9D8F',
      icon: 'compass',
    };
  }
  return {
    label: 'Turista / Viajero',
    color: '#457B9D',
    badgeBg: 'rgba(69, 123, 157, 0.12)',
    bg: 'rgba(69, 123, 157, 0.15)',
    border: '#457B9D',
    icon: 'person',
  };
}

export default function AdminScreen({ navigation, initialResource = null }) {
  s = createStyles();
  const { user, logout, uploadProfilePhoto, refresh } = useApp();
  const insets = useSafeAreaInsets();
  const isDashboard = !initialResource;
  const [resource, setResource] = useState(initialResource || 'destinations');
  const [records, setRecords] = useState([]);
  const [adminAccounts, setAdminAccounts] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [filter, setFilter] = useState('');
  const [filterValue, setFilterValue] = useState('');
  const [choiceSearch, setChoiceSearch] = useState({});
  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editorVisible, setEditorVisible] = useState(false);
  const [form, setForm] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [pendingPhotos, setPendingPhotos] = useState([]);
  const [editImages, setEditImages] = useState([]); 
  const [saving, setSaving] = useState(false);
  const [photoOrder, setPhotoOrder] = useState([]);
  const [selectedKey, setSelectedKey] = useState(null);
  const [previewRecord, setPreviewRecord] = useState(null);
  const allPhotoKeys = [...editImages, ...pendingPhotos.map((a) => a.uri)];
  const displayKeys = [
    ...photoOrder.filter((k) => allPhotoKeys.includes(k)),
    ...allPhotoKeys.filter((k) => !photoOrder.includes(k)),
  ];
  const activeSelected = displayKeys.includes(selectedKey) ? selectedKey : null;
  const previewImages = previewRecord?.imagenes || [null];
  const [uploadingId, setUploadingId] = useState(null);
  const [expandedChoiceField, setExpandedChoiceField] = useState(null);
  const [mapPickerVisible, setMapPickerVisible] = useState(false);
  const [pickedCoordinate, setPickedCoordinate] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [datePickerField, setDatePickerField] = useState(null);
  const [datePickerMonth, setDatePickerMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [downloadingReport, setDownloadingReport] = useState(false);
  const [reportScope, setReportScope] = useState('all');
  const [selectedReportResource, setSelectedReportResource] = useState(initialResource || 'destinations');

  const handleDownloadReport = async (format) => {
    setDownloadingReport(true);
    try {
      const targetResource = isDashboard ? selectedReportResource : resource;
      let dataToExport = records;
      if (!isDashboard && reportScope === 'filtered') {
        dataToExport = visibleRecords;
      } else if (isDashboard || dataToExport.length === 0) {
        const token = await AsyncStorage.getItem('token');
        const path = targetResource === 'users' ? '/admin/users?limit=100' : ('/' + targetResource + '?limit=100');
        dataToExport = await request(path, {}, token);
      }
      await exportResourceData({
        resource: targetResource,
        records: dataToExport,
        adminAccounts,
        destinations,
        format,
        userName: user?.name || user?.nombreCompleto || 'Administrador',
        filterLabel: !isDashboard && filterValue ? filterValue : '',
      });
      setReportModalVisible(false);
    } catch (error) {
      Alert.alert('Error al generar reporte', error.message || 'No se pudo descargar el reporte.');
    } finally {
      setDownloadingReport(false);
    }
  };

  useEffect(() => {
    if (initialResource) {
      setResource(initialResource);
      navigation.setOptions({ title: RESOURCES.find((item) => item.id === initialResource)?.label || 'Gestión' });
    }
  }, [initialResource, navigation]);

  useEffect(() => {
    if (isDashboard) return;
    (async () => {
      try {
        const token = await AsyncStorage.getItem('token');
        const [userRecords, destinationRecords] = await Promise.all([
          request('/admin/users?limit=100', {}, token),
          crud('destinations', token).list('?limit=100'),
        ]);
        setAdminAccounts(userRecords);
        setDestinations(destinationRecords);
      } catch (error) {
        Alert.alert('No se pudieron cargar las opciones', error.message);
      }
    })();
  }, [isDashboard]);

  const loadRecords = useCallback(async (append = false) => {
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) throw new Error('La sesión expiró. Inicia sesión de nuevo.');
      const offset = append ? skip : 0;
      const path = resource === 'users'
        ? `/admin/users?limit=50&skip=${offset}`
        : `/${resource}?limit=50&skip=${offset}`;
      const nextRecords = await request(path, {}, token);
      setRecords((current) => append ? [...current, ...nextRecords] : nextRecords);
      setSkip(offset + nextRecords.length);
      setHasMore(nextRecords.length === 50);
    } catch (error) {
      Alert.alert('No se pudieron cargar los datos', error.message);
    } finally {
      setLoading(false);
    }
  }, [resource, skip]);

  useEffect(() => {
    if (isDashboard) return;
    setRecords([]);
    setSkip(0);
    setFilter('');
    setFilterValue('');
    loadRecords(false);
  }, [resource, isDashboard]);

  const visibleRecords = useMemo(() => {
    const query = filter.trim().toLocaleLowerCase();
    const filterDefinition = FILTER_DEFS[resource];
    return records.filter((record) => {
      let resolvedText = `${recordName(record, resource)} ${describeRecord(record, resource)} ${record._id}`;
      if (resource === 'guide_profiles') {
        const acc = adminAccounts.find((a) => String(a._id) === String(record.usuarioId));
        if (acc) resolvedText += ` ${acc.nombreCompleto} ${acc.correo}`;
      }
      const textMatches = !query || resolvedText.toLocaleLowerCase().includes(query);
      const optionMatches = !filterValue || !filterDefinition || (filterDefinition.matches
        ? filterDefinition.matches(record, filterValue)
        : String(record[filterDefinition.key]) === filterValue);
      return textMatches && optionMatches;
    });
  }, [records, filter, filterValue, resource, adminAccounts]);

  const openCreate = () => {
    const defaults = { ...DEFAULTS[resource] };
    if (resource !== 'destinations' && resource !== 'users' && resource !== 'notifications' && adminAccounts[0]) defaults.usuarioId = adminAccounts[0]._id;
    if (FIELD_DEFS[resource].some((field) => field.key === 'destinoId') && destinations[0]) defaults.destinoId = destinations[0]._id;
    if (resource === 'tour_services') defaults.guiaUsuarioId = adminAccounts.find((account) => account.rol === 'guia')?._id || '';
    const initialForm = formForRecord(resource, defaults);
    if (resource === 'users') initialForm.password = '';
    if (resource === 'destinations') setPickedCoordinate({ lat: defaults.ubicacion.coordinates[1], lon: defaults.ubicacion.coordinates[0] });
    setEditingId(null);
    setEditingRecord(null);
    setPendingPhotos([]);
    setEditImages([]); setPhotoOrder([]); setSelectedKey(null);
    setForm(initialForm);
    setDatePickerField(null);
    setExpandedChoiceField(null);
    setShowPassword(false);
    setEditorVisible(true);
  };

  const openEdit = (record) => {
    const initialForm = formForRecord(resource, record);
    if (resource === 'users') initialForm.password = '';
    if (resource === 'destinations') {
      const [lon, lat] = record.ubicacion?.coordinates || [-89.19, 13.69];
      setPickedCoordinate({ lat, lon });
    }
    setEditingId(record._id);
    setEditImages(record.imagenes || []); setPhotoOrder([]); setSelectedKey(null);
    setEditingRecord(record);
    setPendingPhotos([]);
    setForm(initialForm);
    setDatePickerField(null);
    setExpandedChoiceField(null);
    setShowPassword(false);
    setEditorVisible(true);
  };

  const openDatePicker = (fieldKey, value) => {
    const parts = dateParts(value);
    const current = parts ? new Date(parts.year, parts.month, 1) : new Date();
    setDatePickerMonth(new Date(current.getFullYear(), current.getMonth(), 1));
    setDatePickerField(fieldKey);
  };

    const saveRecord = async () => {
    let payload;
    try {
      if (resource === 'notifications' && !form.usuarioId) {
        throw new Error('Selecciona la cuenta que recibirá esta notificación.');
      }
      payload = toPayload(resource, form, editingRecord);
      if (resource === 'destinations') payload.imagenes = editImages;
    } catch (error) {
      Alert.alert('Revisa los datos', error.message);
      return;
    }

    setSaving(true);
    try {
      const token = await AsyncStorage.getItem('token');
      let savedRecord;
      if (resource === 'users') {
        if (editingId) {
          const { password: _password, ...updates } = payload;
          savedRecord = await request(`/admin/users/${editingId}`, { method: 'PATCH', body: JSON.stringify(updates) }, token);
        } else {
          savedRecord = await request('/admin/users', { method: 'POST', body: JSON.stringify(payload) }, token);
        }
      } else {
        const api = crud(resource, token);
        if (editingId) savedRecord = await api.update(editingId, payload);
        else savedRecord = await api.create(payload);
      }
      if (resource === 'destinations') {
        const uploadedUrls = {};
        for (const asset of pendingPhotos) {
          const uploadResult = await uploadImage(`/admin/destinations/${savedRecord._id}/photos`, asset, token);
          uploadedUrls[asset.uri] = uploadResult.imagenes[uploadResult.imagenes.length - 1];
          savedRecord.imagenes = uploadResult.imagenes;
        }
        const finalOrder = displayKeys.map((k) => uploadedUrls[k] || k).filter(Boolean);
        if (JSON.stringify(finalOrder) !== JSON.stringify(savedRecord.imagenes || editImages)) {
          await crud('destinations', token).update(savedRecord._id, { imagenes: finalOrder });
          savedRecord.imagenes = finalOrder;
        }
      }
      if (resource === 'users' && pendingPhotos.length) {
        if (String(savedRecord._id) === String(user?.id)) {
          const updatedUser = await uploadProfilePhoto(pendingPhotos[0]);
          savedRecord.fotoPerfil = updatedUser.photo;
        } else {
          const uploaded = await uploadImage(`/admin/users/${savedRecord._id}/photo`, pendingPhotos[0], token);
          savedRecord.fotoPerfil = uploaded.fotoPerfil;
        }
      }
      setEditorVisible(false);
      setPendingPhotos([]);
      setChoiceSearch({});
      await loadRecords(false);
      if (resource === 'users' && savedRecord) {
        setAdminAccounts((current) => editingId
          ? current.map((item) => item._id === savedRecord._id ? { ...item, ...savedRecord } : item)
          : [savedRecord, ...current]);
      }
      if (resource === 'destinations' && savedRecord) {
        setDestinations((current) => current.map((item) => item._id === savedRecord._id ? { ...item, ...savedRecord } : item));
        refresh?.();
      }
      Alert.alert('Guardado', 'Los cambios se guardaron correctamente.');
    } catch (error) {
      Alert.alert('No se pudo guardar', error.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteRecord = (record) => {
    if (resource === 'users' && String(record._id) === String(user?.id)) {
      Alert.alert('No puedes eliminar tu cuenta', 'Por seguridad, la cuenta de administrador con la que iniciaste sesión no se puede eliminar desde aquí.');
      return;
    }
    Alert.alert('Eliminar registro', `¿Eliminar “${recordName(record, resource)}”? Esta acción no se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            const token = await AsyncStorage.getItem('token');
            if (resource === 'users') await request(`/admin/users/${record._id}`, { method: 'DELETE' }, token);
            else await crud(resource, token).remove(record._id);
            setRecords((current) => current.filter((item) => item._id !== record._id));
            if (resource === 'users') setAdminAccounts((current) => current.filter((item) => item._id !== record._id));
          } catch (error) {
            Alert.alert('No se pudo eliminar', error.message);
          }
        },
      },
    ]);
  };

  const removeEditImage = (uri) => Alert.alert('Quitar foto', '¿Quitar esta foto del destino?', [
  { text: 'Cancelar', style: 'cancel' },
  { text: 'Quitar', style: 'destructive', onPress: () => setEditImages((list) => list.filter((u) => u !== uri)) },
]);

  const removePendingPhoto = (uri) => setPendingPhotos((list) => list.filter((a) => a.uri !== uri));
  const removePhotoByKey = (uri) => (
  pendingPhotos.some((a) => a.uri === uri) ? removePendingPhoto(uri) : removeEditImage(uri)
);

const moveKeyTo = (fromKey, toKey) => {
  const list = displayKeys.filter((k) => k !== fromKey);
  list.splice(displayKeys.indexOf(toKey), 0, fromKey);
  setPhotoOrder(list);
};

const makeMain = (uri) => setPhotoOrder([uri, ...displayKeys.filter((k) => k !== uri)]);

const onPhotoTap = (uri) => {
  if (!activeSelected) { setSelectedKey(uri); return; }
  if (activeSelected !== uri) moveKeyTo(activeSelected, uri);
  setSelectedKey(null);
};

const renderPhotoItem = (uri, onRemove) => {
  const isMain = uri === displayKeys[0];
  return (
    <View key={uri} style={s.photoItem}>
      <TouchableOpacity activeOpacity={0.85} onPress={() => onPhotoTap(uri)}>
        <Image source={{ uri: resolveImageUrl(uri) || uri }} style={[s.photoPreview, uri === activeSelected && s.photoSelected]} />
      </TouchableOpacity>
      {isMain && (
        <View style={s.mainBadge}><Text style={s.mainBadgeText}>Principal</Text></View>
      )}
      <TouchableOpacity style={s.photoRemove} onPress={onRemove}>
        <Ionicons name="close" size={14} color="#fff" />
      </TouchableOpacity>
      {!isMain && (
        <TouchableOpacity style={s.photoStar} onPress={() => makeMain(uri)}>
          <Ionicons name="star" size={14} color="#fff" />
        </TouchableOpacity>
      )}
    </View>
  );
};


  const choosePhotos = async (multiple) => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permiso requerido', 'Permite el acceso a tus fotos para elegir una imagen.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: multiple,
      selectionLimit: multiple ? 8 : 1,
      quality: 0.82,
    });
    if (!result.canceled) setPendingPhotos((current) => multiple ? [...current, ...result.assets] : result.assets.slice(0, 1));
  };

  const uploadPhotoForRecord = async (record, targetResource) => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permiso requerido', 'Permite el acceso a tus fotos para elegir una imagen.');
      return;
    }
    const multiple = targetResource === 'destinations';
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: multiple,
      selectionLimit: multiple ? 8 : 1,
      quality: 0.82,
    });
    if (result.canceled) return;

    setUploadingId(record._id);
    try {
      const token = await AsyncStorage.getItem('token');
      let updated;
      if (targetResource === 'users') {
        let photoUrl;
        if (String(record._id) === String(user?.id)) {
          const updatedUser = await uploadProfilePhoto(result.assets[0]);
          photoUrl = updatedUser.photo;
        } else {
          const data = await uploadImage(`/admin/users/${record._id}/photo`, result.assets[0], token);
          photoUrl = data.fotoPerfil;
        }
        updated = { ...record, fotoPerfil: photoUrl };
        setRecords((current) => current.map((item) => item._id === record._id ? updated : item));
        setAdminAccounts((current) => current.map((item) => item._id === record._id ? updated : item));
      } else {
        updated = record;
        for (const asset of result.assets) {
          const data = await uploadImage(`/admin/destinations/${record._id}/photos`, asset, token);
          updated = { ...updated, imagenes: data.imagenes };
        }
        setRecords((current) => current.map((item) => item._id === record._id ? updated : item));
        setDestinations((current) => current.map((item) => item._id === record._id ? updated : item));
        refresh?.();
      }
    } catch (error) {
      Alert.alert('No se pudo guardar la foto', error.message);
    } finally {
      setUploadingId(null);
    }
  };

  const handleLogout = () => Alert.alert('Cerrar sesión', '¿Quieres salir de la cuenta de administrador?', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Cerrar sesión', style: 'destructive', onPress: logout },
  ]);

  return (
    <View style={s.page}>
      {isDashboard && (
        <View style={[s.header, { paddingTop: insets.top + 12 }]}>
          <View>
            <Text style={s.heading}>¡Hola, {(user?.name || user?.nombreCompleto || 'Admin').split(' ')[0]}!</Text>
            <Text style={s.subheading}>¿Qué quieres gestionar hoy?</Text>
          </View>
          <TouchableOpacity style={s.profileButton} onPress={() => navigation.navigate('AdminProfile')}>
            {user?.photo
              ? <Image source={{ uri: resolveImageUrl(user.photo) || user.photo }} style={s.headerAvatar} />
              : <Ionicons name="person-circle-outline" size={30} color="#fff" />}
          </TouchableOpacity>
          <TouchableOpacity style={s.headerButton} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      )}
      <ScrollView style={s.content} contentContainerStyle={[s.contentInner, { paddingBottom: insets.bottom + 32 }]} keyboardShouldPersistTaps="handled">
        {isDashboard ? (
          <>
            <View style={s.welcomeCard}>
              <View style={s.welcomeIcon}><Ionicons name="shield-checkmark" size={24} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.welcomeTitle}>Centro de gestión</Text>
                <Text style={s.muted}>Elige un área para ver y administrar sus registros.</Text>
              </View>
            </View>
            <View style={s.reportBannerCard}>
              <View style={s.reportBannerIcon}><Ionicons name="document-text" size={24} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.reportBannerTitle}>Centro de Reportes</Text>
                <Text style={s.muted}>Descarga información en PDF o Excel/CSV para auditoría y control.</Text>
              </View>
              <TouchableOpacity
                style={s.reportBannerButton}
                onPress={() => {
                  setSelectedReportResource(resource || 'destinations');
                  setReportModalVisible(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Abrir reportes"
              >
                <Ionicons name="cloud-download-outline" size={16} color="#fff" />
                <Text style={s.reportBannerButtonText}>Reportes</Text>
              </TouchableOpacity>
            </View>
            <Section title="¿Qué deseas administrar?">
              <View style={s.resourcesGrid}>
                {RESOURCES.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={s.resourceTile}
                    onPress={() => navigation.navigate('AdminResource', { resource: item.id })}
                    accessibilityRole="button"
                  >
                    <View style={s.resourceIcon}>
                      <Ionicons name={RESOURCE_ICONS[item.id]} size={21} color={colors.primary} />
                    </View>
                    <Text style={s.resourceLabel}>{item.label}</Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                  </TouchableOpacity>
                ))}
              </View>
            </Section>
          </>
        ) : (
          <View style={s.resourceIntro}>
            <View style={s.welcomeIcon}><Ionicons name={RESOURCE_ICONS[resource]} size={24} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.welcomeTitle}>{RESOURCES.find((item) => item.id === resource)?.label}</Text>
              <Text style={s.muted}>Busca un registro o crea uno nuevo. Toca “Editar” para cambiar sus datos.</Text>
            </View>
          </View>
        )}
        {!isDashboard && <Section title="Registros">
          <View style={s.actions}>
            <Text style={s.count}>{loading ? 'Cargando…' : `${visibleRecords.length}${visibleRecords.length !== records.length ? ` de ${records.length}` : ''} registros cargados`}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <TouchableOpacity
                onPress={() => {
                  setSelectedReportResource(resource);
                  setReportModalVisible(true);
                }}
                style={s.reportButton}
                accessibilityRole="button"
                accessibilityLabel="Descargar reporte"
              >
                <Ionicons name="download-outline" size={15} color={colors.primary} />
                <Text style={s.reportButtonText}>Descargar Reporte</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => loadRecords(false)} accessibilityRole="button" accessibilityLabel="Actualizar lista">
                <Ionicons name="refresh" size={21} color={colors.primary} />
              </TouchableOpacity>
            </View>
          </View>
          <Input
            style={s.search}
            placeholder={resource === 'users' ? 'Buscar por nombre, correo o tipo de cuenta' : resource === 'destinations' ? 'Buscar por nombre, ciudad o país' : 'Buscar por nombre o contenido'}
            value={filter}
            onChangeText={setFilter}
            autoCapitalize="none"
          />
          {resource !== 'users' && (
            <Btn title={`＋ Nuevo ${resource === 'destinations' ? 'destino' : RESOURCES.find((item) => item.id === resource)?.label.toLocaleLowerCase().replace(/s$/, '')}`} onPress={openCreate} style={s.createButton} />
          )}
          {resource === 'users' && (
            <Btn title="＋ Crear cuenta nueva" onPress={openCreate} style={s.createButton} />
          )}
          {FILTER_DEFS[resource] && (
            <View style={s.filterSection}>
              <Text style={s.filterLabel}>Filtrar por {FILTER_DEFS[resource].label.toLocaleLowerCase()}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Chip label="Todos" active={!filterValue} onPress={() => setFilterValue('')} />
                {FILTER_DEFS[resource].options.map((option) => (
                  <Chip
                    key={option}
                    label={resource === 'reviews' ? `${option} ★` : option}
                    active={filterValue === option}
                    onPress={() => setFilterValue((current) => current === option ? '' : option)}
                  />
                ))}
              </ScrollView>
            </View>
          )}
          {!loading && visibleRecords.length === 0 && (
            <Text style={s.empty}>No hay registros para mostrar.</Text>
          )}
          {visibleRecords.map((record) => {
            const guideAcc = resource === 'guide_profiles'
              ? adminAccounts.find((a) => String(a._id) === String(record.usuarioId))
              : null;
            const guideName = record.nombreCompleto || record.usuarioNombre || record.guiaNombre || guideAcc?.nombreCompleto || (record.licenciaTurismo ? `Guía Lic. ${record.licenciaTurismo}` : 'Perfil de Guía');
            const guideEmail = record.correo || record.usuarioCorreo || record.guiaCorreo || guideAcc?.correo || '';
            const guidePhoto = record.fotoPerfil || record.guiaFoto || record.usuarioFoto || guideAcc?.fotoPerfil || '';

            const isCurrentUser = resource === 'users' && String(record._id) === String(user?.id);
            const roleInfo = resource === 'users' ? getUserRoleInfo(record.rol) : null;
            const userName = record.nombreCompleto || record.correo || 'Usuario';

            return (
            <View key={record._id} style={s.card}>
              {resource === 'guide_profiles' ? (
                <View style={s.guideCardContent}>
                  <View style={s.guideCardHeader}>
                    {guidePhoto ? (
                      <Image source={{ uri: resolveImageUrl(guidePhoto) || guidePhoto }} style={s.guideAvatar} />
                    ) : (
                      <View style={s.guideAvatarFallback}>
                        <Text style={s.guideAvatarInitial}>{(guideName[0] || 'G').toUpperCase()}</Text>
                      </View>
                    )}
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={s.guideNameText}>{guideName}</Text>
                      {guideEmail ? (
                        <View style={s.guideEmailRow}>
                          <Ionicons name="mail-outline" size={13} color={colors.muted} />
                          <Text style={s.guideEmailText}>{guideEmail}</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={[s.guideStatusBadge, { backgroundColor: record.disponible ? 'rgba(42,157,143,0.12)' : 'rgba(231,111,81,0.12)' }]}>
                      <View style={[s.guideStatusDot, { backgroundColor: record.disponible ? '#2A9D8F' : '#E76F51' }]} />
                      <Text style={[s.guideStatusText, { color: record.disponible ? '#2A9D8F' : '#E76F51' }]}>
                        {record.disponible ? 'Disponible' : 'No disponible'}
                      </Text>
                    </View>
                  </View>

                  <View style={s.guidePillRow}>
                    <View style={s.guidePill}>
                      <Ionicons name="card-outline" size={13} color={colors.primary} />
                      <Text style={s.guidePillText}>Lic. {record.licenciaTurismo || 'S/N'}</Text>
                    </View>
                    <View style={s.guidePill}>
                      <Ionicons name="cash-outline" size={13} color="#2A9D8F" />
                      <Text style={s.guidePillText}>${Number(record.tarifaPorHora || 0).toFixed(2)} / hora</Text>
                    </View>
                    <View style={s.guidePill}>
                      <Ionicons name="ribbon-outline" size={13} color={colors.accent} />
                      <Text style={s.guidePillText}>{record.experienciaAnos || 0} años exp.</Text>
                    </View>
                  </View>

                  {((record.departamentosCobertura || []).length > 0 || (record.idiomas || []).length > 0) && (
                    <View style={s.guideDetailGrid}>
                      {(record.departamentosCobertura || []).length > 0 && (
                        <View style={s.guideDetailItem}>
                          <Ionicons name="location-outline" size={13} color={colors.muted} />
                          <Text style={s.guideDetailLabel} numberOfLines={1}>
                            <Text style={{ fontWeight: '700' }}>Zonas: </Text>
                            {Array.isArray(record.departamentosCobertura) ? record.departamentosCobertura.join(', ') : record.departamentosCobertura}
                          </Text>
                        </View>
                      )}
                      {(record.idiomas || []).length > 0 && (
                        <View style={s.guideDetailItem}>
                          <Ionicons name="chatbubbles-outline" size={13} color={colors.muted} />
                          <Text style={s.guideDetailLabel} numberOfLines={1}>
                            <Text style={{ fontWeight: '700' }}>Idiomas: </Text>
                            {Array.isArray(record.idiomas) ? record.idiomas.join(', ') : record.idiomas}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}

                  {record.biografia ? (
                    <View style={s.guideBioBox}>
                      <Text style={s.guideBioText} numberOfLines={2}>"{record.biografia}"</Text>
                    </View>
                  ) : null}
                </View>
              ) : resource === 'users' ? (
                <View style={s.userCardContent}>
                  <View style={s.userCardHeader}>
                    {record.fotoPerfil ? (
                      <Image source={{ uri: resolveImageUrl(record.fotoPerfil) || record.fotoPerfil }} style={[s.userAvatar, isCurrentUser && s.userAvatarCurrent]} />
                    ) : (
                      <View style={[s.userAvatarFallback, { backgroundColor: roleInfo.bg, borderColor: roleInfo.border }, isCurrentUser && s.userAvatarCurrent]}>
                        <Text style={[s.userAvatarInitial, { color: roleInfo.color }]}>
                          {(userName[0] || 'U').toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
                        <Text style={s.userNameText}>{userName}</Text>
                        {isCurrentUser && (
                          <View style={s.userCurrentBadge}>
                            <Text style={s.userCurrentBadgeText}>Tú</Text>
                          </View>
                        )}
                      </View>
                      <View style={s.userEmailRow}>
                        <Ionicons name="mail-outline" size={13} color={colors.muted} />
                        <Text style={s.userEmailText}>{record.correo || 'Sin correo'}</Text>
                      </View>
                    </View>
                    <View style={[s.userRoleBadge, { backgroundColor: roleInfo.badgeBg }]}>
                      <Ionicons name={roleInfo.icon} size={13} color={roleInfo.color} style={{ marginRight: 4 }} />
                      <Text style={[s.userRoleText, { color: roleInfo.color }]}>{roleInfo.label}</Text>
                    </View>
                  </View>

                  <View style={s.userPillRow}>
                    {record.creadoEn && (
                      <View style={s.userPill}>
                        <Ionicons name="calendar-outline" size={12} color={colors.muted} />
                        <Text style={s.userPillText}>
                          Registro: {new Date(record.creadoEn).toLocaleDateString('es-SV', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </Text>
                      </View>
                    )}
                    {(record.favoritos || []).length > 0 && (
                      <View style={s.userPill}>
                        <Ionicons name="heart" size={12} color="#E76F51" />
                        <Text style={s.userPillText}>{record.favoritos.length} favorito{record.favoritos.length === 1 ? '' : 's'}</Text>
                      </View>
                    )}
                    {record.preferencias?.categoriaPresupuesto && (
                      <View style={s.userPill}>
                        <Ionicons name="wallet-outline" size={12} color="#2A9D8F" />
                        <Text style={s.userPillText}>{record.preferencias.categoriaPresupuesto}</Text>
                      </View>
                    )}
                  </View>

                  {((record.preferencias?.tiposDeViaje || []).length > 0 || (record.preferencias?.intereses || []).length > 0) && (
                    <View style={s.userPrefRow}>
                      <Ionicons name="compass-outline" size={12} color={colors.muted} style={{ marginRight: 4 }} />
                      <Text style={s.userPrefText} numberOfLines={1}>
                        Intereses: {[...(record.preferencias?.tiposDeViaje || []), ...(record.preferencias?.intereses || [])].slice(0, 4).join(', ')}
                      </Text>
                    </View>
                  )}
                </View>
              ) : (
                <View style={s.recordHead}>
                  <View style={s.recordIcon}><Ionicons name={RESOURCE_ICONS[resource]} size={20} color={colors.primary} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardTitle}>{recordName(record, resource)}</Text>
                    <Text style={s.cardDetail} numberOfLines={3}>{describeRecord(record, resource)}</Text>
                  </View>
                </View>
              )}
              {resource === 'destinations' && (record.imagenes || []).length > 0 && (
                <ScrollView horizontal style={s.recordPhotos}>
                  {record.imagenes.map((uri) => <Image key={uri} source={{ uri: resolveImageUrl(uri) || uri }} style={s.thumbnail} />)}
                </ScrollView>
              )}
              <View style={s.cardActions}>
                {resource === 'destinations' && (
                  <TouchableOpacity style={s.actionButton} onPress={() => setPreviewRecord(record)}>
                    <Ionicons name="eye-outline" size={18} color={colors.primary} />
                    <Text style={s.actionText}>Ver</Text>
                  </TouchableOpacity>
                )}
                {(resource === 'users' || resource === 'destinations') && (
                  <TouchableOpacity
                    style={s.actionButton}
                    onPress={() => uploadPhotoForRecord(record, resource)}
                    disabled={uploadingId === record._id}
                  >
                    <Ionicons name="camera-outline" size={18} color={colors.primary} />
                    <Text style={s.actionText}>{uploadingId === record._id ? 'Subiendo…' : 'Foto'}</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={s.actionButton} onPress={() => openEdit(record)}>
                  <Ionicons name="create-outline" size={18} color={colors.primary} />
                  <Text style={s.actionText}>Editar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={s.actionButton}
                  onPress={() => deleteRecord(record)}
                  disabled={resource === 'users' && String(record._id) === String(user?.id)}
                  accessibilityRole="button"
                  accessibilityLabel={resource === 'users' && String(record._id) === String(user?.id)
                    ? 'No puedes eliminar tu propia cuenta'
                    : `Eliminar ${recordName(record, resource)}`}
                >
                  <Ionicons
                    name={resource === 'users' && String(record._id) === String(user?.id) ? 'shield-checkmark-outline' : 'trash-outline'}
                    size={18}
                    color={resource === 'users' && String(record._id) === String(user?.id) ? colors.muted : colors.danger}
                  />
                  <Text style={[s.actionText, { color: resource === 'users' && String(record._id) === String(user?.id) ? colors.muted : colors.danger }]}>
                    {resource === 'users' && String(record._id) === String(user?.id) ? 'Tu cuenta' : 'Eliminar'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
          {hasMore && (
            <Btn title={loading ? 'Cargando…' : 'Cargar más'} kind="ghost" onPress={() => loadRecords(true)} disabled={loading} />
          )}
        </Section>}
      </ScrollView>

      <Modal visible={editorVisible} animationType="slide" onRequestClose={() => setEditorVisible(false)}>
        <View style={s.modal}>
          <View style={s.modalHeader}>
            <TouchableOpacity onPress={() => setEditorVisible(false)} disabled={saving} style={s.modalClose}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={s.modalTitle}>{editingId
              ? `Editar ${resource === 'users' ? 'usuario' : resource === 'guide_profiles' ? 'perfil de guía' : RESOURCES.find((item) => item.id === resource)?.label.toLocaleLowerCase()}`
              : `Nuevo ${resource === 'destinations' ? 'destino' : resource === 'users' ? 'usuario' : resource === 'guide_profiles' ? 'perfil de guía' : RESOURCES.find((item) => item.id === resource)?.label.toLocaleLowerCase()}`}</Text>
          </View>
          <Text style={s.muted}>
            {resource === 'destinations'
              ? 'Completa los campos marcados con *. Agrega cada alojamiento o actividad en su propia fila.'
              : resource === 'guide_profiles'
                ? 'Edita los datos profesionales, tarifa, idiomas y cobertura del guía.'
                : 'Completa los campos marcados con *.'}
          </Text>
          <ScrollView style={s.formScroll} keyboardShouldPersistTaps="handled">
          {FIELD_DEFS[resource].map((field) => {
            if (field.onlyCreate && editingId) return null;
            const choices = field.select
              ? field.select.map((option) => ({ label: option, value: option }))
              : field.selectGuides
                ? adminAccounts
                  .filter((account) => account.rol === 'guia' && `${account.nombreCompleto} ${account.correo}`.toLocaleLowerCase().includes((choiceSearch[field.key] || '').toLocaleLowerCase()))
                  .slice(0, 30)
                  .map((account) => ({ label: `${account.nombreCompleto} · ${account.correo}`, value: account._id }))
              : field.selectAccounts
                ? adminAccounts
                  .filter((account) => `${account.nombreCompleto} ${account.correo}`.toLocaleLowerCase().includes((choiceSearch[field.key] || '').toLocaleLowerCase()))
                  .slice(0, 30)
                  .map((account) => ({ label: `${account.nombreCompleto} · ${account.correo}`, value: account._id }))
                : field.selectDestinations
                  ? destinations
                    .filter((destination) => `${destination.nombre} ${destination.ciudad}`.toLocaleLowerCase().includes((choiceSearch[field.key] || '').toLocaleLowerCase()))
                    .slice(0, 30)
                    .map((destination) => ({ label: `${destination.nombre} · ${destination.ciudad}`, value: destination._id }))
                  : [];
            const selectedChoice = choices.find((choice) => String(choice.value) === String(form[field.key]))
              || (field.selectGuides || field.selectAccounts
                ? (() => {
                    const acc = adminAccounts.find((a) => String(a._id) === String(form[field.key]));
                    return acc ? { label: `${acc.nombreCompleto} · ${acc.correo}`, value: acc._id } : null;
                  })()
                : field.selectDestinations
                  ? (() => {
                      const dest = destinations.find((d) => String(d._id) === String(form[field.key]));
                      return dest ? { label: `${dest.nombre} · ${dest.ciudad}`, value: dest._id } : null;
                    })()
                  : null);
            const coordinates = `${Number(form.latitud).toFixed(5)}, ${Number(form.longitud).toFixed(5)}`;
            return (
              <View key={field.key} style={s.field}>
                <Text style={s.fieldLabel}>{field.label}{field.required ? ' *' : ''}</Text>
                {field.mapCoordinates ? (
                  <View style={s.locationCard}>
                    <Text style={s.muted}>Toca el mapa para marcar dónde está el destino.</Text>
                    <Text style={s.coordinateText}>Ubicación elegida: {coordinates}</Text>
                    <TouchableOpacity style={s.mapPickerButton} onPress={() => setMapPickerVisible(true)}>
                      <Ionicons name="map-outline" size={19} color={colors.primary} />
                      <Text style={s.mapPickerButtonText}>Elegir ubicación en el mapa</Text>
                    </TouchableOpacity>
                  </View>
                ) : field.boolean ? (
                  <TouchableOpacity
                    style={s.booleanButton}
                    onPress={() => setForm((current) => ({ ...current, [field.key]: !current[field.key] }))}
                    disabled={saving}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: !!form[field.key] }}
                  >
                    <Ionicons
                      name={form[field.key] ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={form[field.key] ? colors.primary : colors.muted}
                    />
                    <Text style={s.booleanText}>{form[field.key] ? 'Sí' : 'No'}</Text>
                  </TouchableOpacity>
                ) : field.offerList ? (
                  <View style={s.offerList}>
                    {(form[field.key] || []).map((offer, index) => (
                      <View key={`${field.key}-${index}`} style={s.offerRow}>
                        <Input
                          style={[s.fieldInput, s.offerNameInput]}
                          placeholder={field.offerList === 'alojamientos' ? 'Nombre del alojamiento' : 'Nombre de la actividad'}
                          value={offer.nombre}
                          onChangeText={(value) => setForm((current) => ({
                            ...current,
                            [field.key]: current[field.key].map((entry, entryIndex) => entryIndex === index ? { ...entry, nombre: value } : entry),
                          }))}
                        />
                        <Input
                          style={[s.fieldInput, s.offerPriceInput]}
                          placeholder="Precio $"
                          value={offer.precio}
                          onChangeText={(value) => setForm((current) => ({
                            ...current,
                            [field.key]: current[field.key].map((entry, entryIndex) => entryIndex === index ? { ...entry, precio: nonNegativeNumericInput(value) } : entry),
                          }))}
                          keyboardType="decimal-pad"
                        />
                        <TouchableOpacity
                          style={s.removeOfferButton}
                          accessibilityRole="button"
                          accessibilityLabel={`Quitar ${field.label.toLocaleLowerCase()}`}
                          onPress={() => setForm((current) => ({
                            ...current,
                            [field.key]: current[field.key].filter((_, entryIndex) => entryIndex !== index),
                          }))}
                        >
                          <Ionicons name="trash-outline" size={18} color={colors.danger} />
                        </TouchableOpacity>
                      </View>
                    ))}
                    <TouchableOpacity
                      style={s.addOfferButton}
                      onPress={() => setForm((current) => ({ ...current, [field.key]: [...(current[field.key] || []), { nombre: '', precio: '' }] }))}
                    >
                      <Ionicons name="add-circle-outline" size={19} color={colors.primary} />
                      <Text style={s.addOfferText}>Agregar {field.offerList === 'alojamientos' ? 'alojamiento' : 'actividad'}</Text>
                    </TouchableOpacity>
                  </View>
                ) : field.date ? (
                  <View>
                    <View style={field.dateTime && s.dateTimeRow}>
                      <TouchableOpacity
                        style={[s.dateButton, field.dateTime && s.dateButtonFlexible]}
                        onPress={() => openDatePicker(field.key, form[field.key])}
                        disabled={saving}
                        accessibilityRole="button"
                        accessibilityLabel={`${field.label}: ${formatDate(form[field.key]) || 'Selecciona una fecha'}`}
                      >
                        <Text style={form[field.key] ? s.selectValue : s.selectPlaceholder}>
                          {formatDate(form[field.key]) || 'Selecciona una fecha'}
                        </Text>
                        <Ionicons name="calendar-outline" size={20} color={colors.primary} />
                      </TouchableOpacity>
                      {field.dateTime && (
                        <Input
                          style={s.timeInput}
                          value={/\d{2}:\d{2}/.exec(String(form[field.key] || ''))?.[0] || ''}
                          onChangeText={(time) => setForm((current) => {
                            const date = dateValue(current[field.key]) || dateValue(new Date().toISOString());
                            return { ...current, [field.key]: `${date}T${time}` };
                          })}
                          placeholder="HH:MM"
                          keyboardType="numbers-and-punctuation"
                          editable={!saving}
                          accessibilityLabel={`Hora para ${field.label}`}
                        />
                      )}
                    </View>
                    {datePickerField === field.key && (() => {
                      const year = datePickerMonth.getFullYear();
                      const month = datePickerMonth.getMonth();
                      const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
                      const daysInMonth = new Date(year, month + 1, 0).getDate();
                      const selectedDate = dateValue(form[field.key]);
                      const weekdays = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
                      return (
                        <View style={s.calendar}>
                          <View style={s.calendarHeader}>
                            <TouchableOpacity
                              style={s.calendarNavButton}
                              onPress={() => setDatePickerMonth(new Date(year, month - 1, 1))}
                              accessibilityRole="button"
                              accessibilityLabel="Mes anterior"
                            >
                              <Ionicons name="chevron-back" size={20} color={colors.primary} />
                            </TouchableOpacity>
                            <Text style={s.calendarMonth}>
                              {datePickerMonth.toLocaleDateString('es-SV', { month: 'long', year: 'numeric' })}
                            </Text>
                            <TouchableOpacity
                              style={s.calendarNavButton}
                              onPress={() => setDatePickerMonth(new Date(year, month + 1, 1))}
                              accessibilityRole="button"
                              accessibilityLabel="Mes siguiente"
                            >
                              <Ionicons name="chevron-forward" size={20} color={colors.primary} />
                            </TouchableOpacity>
                          </View>
                          <View style={s.calendarGrid}>
                            {weekdays.map((weekday, index) => (
                              <Text key={`weekday-${index}`} style={s.calendarWeekday}>{weekday}</Text>
                            ))}
                            {Array.from({ length: firstWeekday }, (_, index) => (
                              <View key={`empty-${index}`} style={s.calendarDay} />
                            ))}
                            {Array.from({ length: daysInMonth }, (_, index) => {
                              const day = index + 1;
                              const value = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                              const selected = value === selectedDate;
                              return (
                                <TouchableOpacity
                                  key={value}
                                  style={[s.calendarDay, selected && s.calendarSelectedDay]}
                                  onPress={() => {
                                    setForm((current) => {
                                      const time = /T(\d{2}:\d{2})/.exec(String(current[field.key] || ''))?.[1] || '09:00';
                                      return { ...current, [field.key]: `${value}${field.dateTime ? `T${time}` : ''}` };
                                    });
                                    setDatePickerField(null);
                                  }}
                                  disabled={saving}
                                  accessibilityRole="button"
                                  accessibilityLabel={`${day} de ${datePickerMonth.toLocaleDateString('es-SV', { month: 'long' })} de ${year}`}
                                  accessibilityState={{ selected }}
                                >
                                  <Text style={[s.calendarDayText, selected && s.calendarSelectedDayText]}>{day}</Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                          <Text style={s.calendarHint}>Elige el día que corresponda.</Text>
                        </View>
                      );
                    })()}
                  </View>
                ) : field.secure ? (
                  <View style={s.passwordInputRow}>
                    <Input
                      style={[s.fieldInput, s.passwordInput]}
                      placeholder={field.placeholder || field.label}
                      value={form[field.key] || ''}
                      onChangeText={(value) => setForm((current) => ({
                        ...current,
                        [field.key]: field.number ? nonNegativeNumericInput(value, field.integer) : value,
                      }))}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      editable={!saving}
                    />
                    <TouchableOpacity
                      style={s.passwordToggle}
                      onPress={() => setShowPassword((current) => !current)}
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={21} color={colors.muted} />
                    </TouchableOpacity>
                  </View>
                ) : field.select || field.selectAccounts || field.selectGuides || field.selectDestinations ? (
                  resource === 'guide_profiles' && field.key === 'usuarioId' && editingId ? (
                    <View style={s.fixedGuideCard}>
                      <Ionicons name="person-circle" size={42} color={colors.primary} />
                      <View style={{ marginLeft: 12, flex: 1 }}>
                        <Text style={s.fixedGuideName}>
                          {editingRecord?.nombreCompleto || editingRecord?.usuarioNombre || selectedChoice?.label?.split(' · ')[0] || 'Guía asignado'}
                        </Text>
                        <Text style={s.fixedGuideEmail}>
                          {editingRecord?.correo || editingRecord?.usuarioCorreo || selectedChoice?.label?.split(' · ')[1] || 'Cuenta vinculada'}
                        </Text>
                      </View>
                      <View style={s.fixedGuideBadge}>
                        <Ionicons name="shield-checkmark" size={13} color={colors.primary} style={{ marginRight: 4 }} />
                        <Text style={s.fixedGuideBadgeText}>Guía titular</Text>
                      </View>
                    </View>
                  ) : (
                    <View>
                      <TouchableOpacity
                        style={s.selectButton}
                        onPress={() => {
                          setChoiceSearch((current) => ({ ...current, [field.key]: '' }));
                          setExpandedChoiceField((current) => current === field.key ? null : field.key);
                        }}
                      >
                        <Text style={selectedChoice ? s.selectValue : s.selectPlaceholder} numberOfLines={2}>
                          {selectedChoice?.label || 'Selecciona una opción'}
                        </Text>
                        <Ionicons name={expandedChoiceField === field.key ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
                      </TouchableOpacity>
                      {expandedChoiceField === field.key && (
                        <View style={s.choicePanel}>
                          {(field.selectAccounts || field.selectGuides || field.selectDestinations) && (
                            <Input
                              style={s.fieldInput}
                              placeholder={field.selectDestinations ? 'Buscar lugar por nombre o ciudad' : field.selectGuides ? 'Buscar guía por nombre o correo' : 'Buscar por nombre o correo'}
                              value={choiceSearch[field.key] || ''}
                              onChangeText={(value) => setChoiceSearch((current) => ({ ...current, [field.key]: value }))}
                            />
                          )}
                          <ScrollView nestedScrollEnabled style={s.choiceOptions} keyboardShouldPersistTaps="handled">
                            {choices.map((option) => (
                              <TouchableOpacity
                                key={option.value}
                                style={s.choiceRow}
                                onPress={() => {
                                  setForm((current) => ({ ...current, [field.key]: option.value }));
                                  setExpandedChoiceField(null);
                                }}
                              >
                                <Text style={s.choiceText}>{option.label}</Text>
                                {String(form[field.key]) === String(option.value) && <Ionicons name="checkmark" size={19} color={colors.primary} />}
                              </TouchableOpacity>
                            ))}
                            {choices.length === 0 && <Text style={s.emptyChoices}>No se encontraron opciones.</Text>}
                          </ScrollView>
                        </View>
                      )}
                    </View>
                  )
                ) : (
                  <Input
                    style={[s.fieldInput, field.multiline && s.multilineInput]}
                    placeholder={field.placeholder || field.label}
                    value={form[field.key] || ''}
                    onChangeText={(value) => setForm((current) => ({ ...current, [field.key]: value }))}
                    keyboardType={field.number ? 'decimal-pad' : 'default'}
                    multiline={!!field.multiline}
                    autoCapitalize={field.key === 'correo' ? 'none' : 'sentences'}
                    editable={!saving}
                  />
                )}
              </View>
            );
          })}
          {(resource === 'users' || resource === 'destinations') && (
            <>
              <Text style={s.photoHint}>Fotos JPG, PNG o WEBP · máximo 5 MB cada una</Text>
              <Btn
                title={pendingPhotos.length ? `${pendingPhotos.length} foto(s) seleccionada(s)` : resource === 'users' ? 'Elegir foto de perfil' : 'Elegir fotos del lugar'}
                kind="ghost"
                onPress={() => choosePhotos(resource === 'destinations')}
                disabled={saving}
                style={{ marginTop: 8 }}
              />
              {resource === 'destinations' && allPhotoKeys.length > 1 && (
                <Text style={s.photoHint}>Toca una foto y luego otra para moverla a ese lugar. La primera es la principal.</Text>
              )}
              <ScrollView horizontal style={s.previewList}>
                {resource !== 'destinations' && pendingPhotos.map((asset) => <Image key={asset.uri} source={{ uri: asset.uri }} style={s.photoPreview} />)}
                {resource === 'users' && editingRecord?.fotoPerfil && !pendingPhotos.length && (
                  <Image source={{ uri: resolveImageUrl(editingRecord.fotoPerfil) || editingRecord.fotoPerfil }} style={s.photoPreview} />
                )}
                {resource === 'destinations' && displayKeys.map((uri) => renderPhotoItem(uri, () => removePhotoByKey(uri)))}
              
              </ScrollView>
            </>
          )}
          </ScrollView>
          <View style={s.modalActions}>
            <Btn title="Cancelar" kind="ghost" onPress={() => setEditorVisible(false)} disabled={saving} style={s.modalButton} />
            <Btn title={saving ? 'Guardando…' : 'Guardar'} onPress={saveRecord} disabled={saving} style={s.modalButton} />
          </View>
        </View>
      </Modal>
      <Modal visible={mapPickerVisible} animationType="slide" onRequestClose={() => setMapPickerVisible(false)}>
        <View style={s.mapModal}>
          <View style={s.mapModalHeader}>
            <Text style={s.modalTitle}>Marca el destino</Text>
            <Text style={s.muted}>Toca el mapa para colocar el marcador.</Text>
          </View>
          <LeafletMap
            points={[]}
            view="select"
            selection={pickedCoordinate}
            onCoordinateSelect={setPickedCoordinate}
            style={s.mapView}
          />
          <View style={s.mapModalFooter}>
            <Text style={s.coordinateText}>
              {pickedCoordinate ? `${pickedCoordinate.lat.toFixed(5)}, ${pickedCoordinate.lon.toFixed(5)}` : 'Aún no has elegido un punto'}
            </Text>
            <View style={s.modalActions}>
              <Btn title="Cancelar" kind="ghost" onPress={() => setMapPickerVisible(false)} style={s.modalButton} />
              <Btn
                title="Usar ubicación"
                onPress={() => {
                  if (!pickedCoordinate) return;
                  setForm((current) => ({ ...current, latitud: String(pickedCoordinate.lat), longitud: String(pickedCoordinate.lon) }));
                  setMapPickerVisible(false);
                }}
                disabled={!pickedCoordinate}
                style={s.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>
      <Modal visible={!!previewRecord} animationType="slide" onRequestClose={() => setPreviewRecord(null)}>
        <View style={s.previewModal}>
          <ScrollView>
            <View style={s.previewHero}>
              {previewImages.length > 0 ? (
                <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
                  {previewImages.map((uri) => (
                    <Image key={uri} source={{ uri: resolveImageUrl(uri) || uri }} style={s.previewHeroImage} resizeMode="cover" />
                  ))}
                </ScrollView>
              ) : (
                <View style={s.previewHeroEmpty}>
                  <Ionicons name="image-outline" size={56} color="rgba(255,255,255,0.9)" />
                </View>
              )}
            </View>
            <View style={s.previewCard}>
              <Text style={s.previewName}>{previewRecord?.nombre || 'Sin nombre'}</Text>
              <Text style={s.muted}>{previewRecord?.ciudad}, {previewRecord?.pais}</Text>
              {!!previewRecord?.presupuesto && <Text style={s.previewBudget}>{previewRecord.presupuesto}</Text>}
            </View>
            {!!previewRecord?.descripcion && <Text style={s.previewDesc}>{previewRecord.descripcion}</Text>}

            <Text style={s.previewLabel}>Así se ve en Explorar</Text>
            <View style={s.previewExploreCard}>
              {previewImages[0]
                ? <Image source={{ uri: resolveImageUrl(previewImages[0]) || previewImages[0] }} style={s.previewExploreImage} resizeMode="cover" />
                : <View style={[s.previewExploreImage, { backgroundColor: colors.primary }]} />}
              <View style={{ padding: 12 }}>
                <Text style={s.previewName}>{previewRecord?.nombre || 'Sin nombre'}</Text>
                <Text style={s.muted}>{previewRecord?.ciudad}, {previewRecord?.pais}</Text>
              </View>
            </View>
            <View style={{ height: 24 }} />
          </ScrollView>
          <Btn title="Cerrar" onPress={() => setPreviewRecord(null)} style={{ margin: 16 }} />
        </View>
      </Modal>

      <Modal visible={reportModalVisible} animationType="slide" transparent onRequestClose={() => !downloadingReport && setReportModalVisible(false)}>
        <View style={s.reportModalBackdrop}>
          <View style={s.reportModalCard}>
            <View style={s.reportModalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 }}>
                <View style={s.reportIconBox}>
                  <Ionicons name="document-text" size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.reportModalHeading}>Descargar Reporte</Text>
                  <Text style={s.reportModalSubheading}>
                    {isDashboard
                      ? `Recurso: ${RESOURCE_TITLES[selectedReportResource] || selectedReportResource}`
                      : `${RESOURCES.find((r) => r.id === resource)?.label || resource}`}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setReportModalVisible(false)}
                disabled={downloadingReport}
                style={{ padding: 6 }}
              >
                <Ionicons name="close" size={22} color={colors.muted} />
              </TouchableOpacity>
            </View>

            {isDashboard && (
              <View style={{ marginTop: 12 }}>
                <Text style={s.reportSectionLabel}>Seleccionar área a exportar:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }}>
                  {RESOURCES.map((item) => (
                    <Chip
                      key={item.id}
                      label={item.label}
                      active={selectedReportResource === item.id}
                      onPress={() => setSelectedReportResource(item.id)}
                    />
                  ))}
                </ScrollView>
              </View>
            )}

            {!isDashboard && filterValue ? (
              <View style={s.reportScopeBox}>
                <Text style={s.reportSectionLabel}>Alcance del reporte:</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                  <TouchableOpacity
                    style={[s.reportScopeOption, reportScope === 'filtered' && s.reportScopeOptionActive]}
                    onPress={() => setReportScope('filtered')}
                  >
                    <Text style={[s.reportScopeOptionText, reportScope === 'filtered' && s.reportScopeOptionTextActive]}>
                      Filtrados ({visibleRecords.length})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.reportScopeOption, reportScope === 'all' && s.reportScopeOptionActive]}
                    onPress={() => setReportScope('all')}
                  >
                    <Text style={[s.reportScopeOptionText, reportScope === 'all' && s.reportScopeOptionTextActive]}>
                      Todos ({records.length})
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            <Text style={[s.reportSectionLabel, { marginTop: 14 }]}>Elige el formato de descarga:</Text>

            <TouchableOpacity
              style={s.reportFormatCard}
              disabled={downloadingReport}
              onPress={() => handleDownloadReport('pdf')}
              activeOpacity={0.7}
            >
              <View style={[s.reportFormatIconBox, { backgroundColor: '#E5F4F3' }]}>
                <Ionicons name="document" size={26} color={colors.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.reportFormatTitle}>Documento PDF Ejecutivo</Text>
                <Text style={s.reportFormatDesc}>
                  Diseño profesional para descargar, compartir o imprimir con membrete oficial y estadísticas.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.reportFormatCard, { marginTop: 10 }]}
              disabled={downloadingReport}
              onPress={() => handleDownloadReport('csv')}
              activeOpacity={0.7}
            >
              <View style={[s.reportFormatIconBox, { backgroundColor: '#E6F9F0' }]}>
                <Ionicons name="grid" size={26} color="#137547" />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.reportFormatTitle}>Hoja de Cálculo Excel / CSV</Text>
                <Text style={s.reportFormatDesc}>
                  Descarga en archivo .csv estructurado (UTF-8) compatible con Excel, Google Sheets y Numbers.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </TouchableOpacity>

            {downloadingReport && (
              <View style={s.reportLoadingOverlay}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={s.reportLoadingText}>Generando y preparando descarga...</Text>
              </View>
            )}

            <Btn
              title="Cerrar"
              kind="ghost"
              disabled={downloadingReport}
              onPress={() => setReportModalVisible(false)}
              style={{ marginTop: 16 }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function AdminResourceScreen({ route, ...props }) {
  s = createStyles();
  return <AdminScreen {...props} initialResource={route?.params?.resource || 'destinations'} />;
}

let s;
const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  header: { backgroundColor: colors.primary, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 22, flexDirection: 'row', alignItems: 'center', borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  heading: { color: '#fff', fontSize: 22, fontWeight: '800' },
  subheading: { color: '#E1F3F3', fontSize: 12, marginTop: 2 },
  profileButton: { padding: 4, marginLeft: 'auto' },
  headerButton: { padding: 6, marginLeft: 6 },
  headerAvatar: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: '#fff' },
  content: { flex: 1 },
  contentInner: { padding: 16, paddingBottom: 32 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  welcomeCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.border, marginBottom: 4 },
  resourceIntro: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.border, marginBottom: 14 },
  reportBannerCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.border, marginTop: 10, marginBottom: 8, shadowColor: '#102A43', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  reportBannerIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E5F4F3', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  reportBannerTitle: { color: colors.text, fontSize: 15, fontWeight: '800', marginBottom: 2 },
  reportBannerButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, borderRadius: 11, minHeight: 42, paddingHorizontal: 12, marginLeft: 8 },
  reportBannerButtonText: { color: '#fff', fontSize: 12, fontWeight: '700', marginLeft: 5 },
  reportButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E5F4F3', borderWidth: 1, borderColor: '#C6E5E3', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  reportButtonText: { color: colors.primary, fontSize: 12, fontWeight: '700', marginLeft: 5 },
  reportModalBackdrop: { flex: 1, justifyContent: 'center', backgroundColor: 'rgba(16, 42, 67, 0.5)', padding: 16 },
  reportModalCard: { width: '100%', maxWidth: 520, maxHeight: '92%', alignSelf: 'center', backgroundColor: colors.card, borderRadius: 22, padding: 18, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  reportModalHeader: { flexDirection: 'row', alignItems: 'center', paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  reportIconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E5F4F3', alignItems: 'center', justifyContent: 'center' },
  reportModalHeading: { color: colors.text, fontSize: 18, fontWeight: '800' },
  reportModalSubheading: { color: colors.muted, fontSize: 13, marginTop: 2 },
  reportSectionLabel: { color: colors.text, fontSize: 13, fontWeight: '700' },
  reportScopeBox: { backgroundColor: colors.bg, borderRadius: 12, padding: 11, marginTop: 8 },
  reportScopeOption: { flex: 1, minHeight: 38, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 8 },
  reportScopeOptionActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  reportScopeOptionText: { color: colors.text, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  reportScopeOptionTextActive: { color: '#fff' },
  reportFormatCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, minHeight: 82, shadowColor: '#102A43', shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  reportFormatIconBox: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  reportFormatTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  reportFormatDesc: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 3 },
  reportLoadingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(255,255,255,0.88)', alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  reportLoadingText: { color: colors.text, fontSize: 13, fontWeight: '600', marginTop: 10 },
  welcomeIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E5F4F3', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  welcomeTitle: { fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 2 },
  resourcesGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 4 },
  resourceTile: { width: '48.5%', minHeight: 86, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 11, marginBottom: 9, flexDirection: 'row', alignItems: 'center' },
  resourceIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#E5F4F3', alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  resourceLabel: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.text },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  count: { color: colors.muted, fontSize: 13 },
  search: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginTop: 10, color: colors.text },
  filterSection: { marginTop: 12 },
  filterLabel: { color: colors.text, fontSize: 13, fontWeight: '700', marginBottom: 4 },
  createButton: { marginTop: 10 },
  empty: { color: colors.muted, textAlign: 'center', paddingVertical: 22 },
  card: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 13, marginTop: 10, shadowColor: '#102A43', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  recordHead: { flexDirection: 'row', alignItems: 'center' },
  recordIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#E5F4F3', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  avatar: { width: 46, height: 46, borderRadius: 23, marginRight: 11, backgroundColor: colors.border },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  cardDetail: { color: colors.muted, fontSize: 13, marginTop: 4 },
  recordPhotos: { marginTop: 10 },
  thumbnail: { width: 78, height: 66, borderRadius: 10, marginRight: 8, backgroundColor: colors.border },
  cardActions: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 8, flexDirection: 'row' },
  actionButton: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingRight: 18 },
  actionText: { color: colors.primary, fontSize: 13, fontWeight: '600', marginLeft: 4 },
  modal: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 18, paddingTop: 46, paddingBottom: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  modalClose: { padding: 5, marginRight: 7 },
  modalTitle: { color: colors.text, fontSize: 20, fontWeight: '800', flex: 1 },
  formScroll: { flex: 1, marginTop: 10 },
  field: { marginBottom: 13 },
  fieldLabel: { color: colors.text, fontWeight: '700', fontSize: 13, marginBottom: 6 },
  fieldInput: { minHeight: 46, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 10, color: colors.text },
  booleanButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 11, paddingHorizontal: 12 },
  booleanText: { color: colors.text, fontWeight: '600', marginLeft: 9 },
  dateTimeRow: { flexDirection: 'row', alignItems: 'center' },
  dateButton: { minHeight: 46, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 11, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateButtonFlexible: { flex: 1 },
  timeInput: { width: 88, minHeight: 46, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 11, paddingHorizontal: 10, color: colors.text, marginLeft: 7, textAlign: 'center' },
  calendar: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: 10, marginTop: 7 },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  calendarNavButton: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E5F4F3' },
  calendarMonth: { color: colors.text, fontSize: 15, fontWeight: '700', textTransform: 'capitalize' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarWeekday: { width: '14.2857%', textAlign: 'center', color: colors.muted, fontSize: 12, fontWeight: '700', paddingVertical: 7 },
  calendarDay: { width: '14.2857%', height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  calendarSelectedDay: { backgroundColor: colors.primary },
  calendarDayText: { color: colors.text, fontSize: 14 },
  calendarSelectedDayText: { color: '#fff', fontWeight: '700' },
  calendarHint: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 7 },
  passwordInputRow: { flexDirection: 'row', alignItems: 'center' },
  passwordInput: { flex: 1 },
  passwordToggle: { position: 'absolute', right: 12, padding: 6 },
  multilineInput: { minHeight: 90, textAlignVertical: 'top' },
  selectButton: { minHeight: 46, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center' },
  selectValue: { flex: 1, color: colors.text },
  selectPlaceholder: { flex: 1, color: colors.muted },
  choicePanel: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 11, padding: 8, marginTop: 6 },
  choiceOptions: { maxHeight: 190 },
  choiceRow: { minHeight: 42, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  choiceText: { flex: 1, color: colors.text, fontSize: 14 },
  emptyChoices: { color: colors.muted, textAlign: 'center', padding: 14 },
  locationCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12 },
  offerList: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 8 },
  offerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  offerNameInput: { flex: 1, minWidth: 0 },
  offerPriceInput: { width: 86, marginLeft: 6 },
  removeOfferButton: { width: 34, alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  addOfferButton: { flexDirection: 'row', alignItems: 'center', padding: 7 },
  addOfferText: { color: colors.primary, fontSize: 13, fontWeight: '700', marginLeft: 6 },
  coordinateText: { color: colors.muted, fontSize: 13, marginTop: 8 },
  mapPickerButton: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.primary, marginTop: 10, justifyContent: 'center' },
  mapPickerButtonText: { color: colors.primary, fontWeight: '700', marginLeft: 7 },
  photoHint: { color: colors.muted, fontSize: 12, marginTop: 8 },
  previewList: { marginTop: 8, flexGrow: 0, marginBottom: 24 },
  photoItem: { position: 'relative' },
  photoRemove: { position: 'absolute', top: 4, right: 12, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
  photoStar: { position: 'absolute', top: 4, left: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
  mainBadge: { position: 'absolute', bottom: 6, left: 4, backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  mainBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  photoPreview: { width: 100, height: 90, borderRadius: 12, marginRight: 8, backgroundColor: colors.border },
  photoSelected: { borderWidth: 3, borderColor: colors.accent },
  modalActions: { flexDirection: 'row', marginTop: 12 },
  modalButton: { flex: 1, marginHorizontal: 4 },
  mapModal: { flex: 1, backgroundColor: colors.bg, paddingTop: 48 },
  mapModalHeader: { paddingHorizontal: 18, paddingBottom: 12 },
  mapView: { flex: 1 },
  mapModalFooter: { backgroundColor: colors.card, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 18, borderTopWidth: 1, borderColor: colors.border },
  previewModal: { flex: 1, backgroundColor: colors.bg },
  previewHero: { height: 240, backgroundColor: colors.primary },
  previewHeroImage: { width: SCREEN_W, height: 240 },
  previewHeroEmpty: { height: 240, alignItems: 'center', justifyContent: 'center' },
  previewCard: { backgroundColor: colors.card, borderRadius: 20, padding: 16, margin: 16, marginTop: -24 },
  previewName: { fontSize: 20, fontWeight: '800', color: colors.text },
  previewBudget: { alignSelf: 'flex-start', marginTop: 8, backgroundColor: '#E6F4F5', color: colors.primary, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, overflow: 'hidden' },
  previewDesc: { color: colors.text, fontSize: 15, lineHeight: 22, paddingHorizontal: 16 },
  previewLabel: { color: colors.muted, fontSize: 13, fontWeight: '600', marginHorizontal: 16, marginTop: 20, marginBottom: 8 },
  previewExploreCard: { backgroundColor: colors.card, borderRadius: 20, marginHorizontal: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  previewExploreImage: { width: '100%', height: 150 },
  fixedGuideCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 12,
    marginTop: 4,
  },
  fixedGuideName: { fontSize: 16, fontWeight: '700', color: colors.text },
  fixedGuideEmail: { fontSize: 13, color: colors.muted, marginTop: 2 },
  fixedGuideBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(42,157,143,0.12)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  fixedGuideBadgeText: { fontSize: 11, fontWeight: '700', color: colors.primary },

  guideCardContent: { paddingBottom: 4 },
  guideCardHeader: { flexDirection: 'row', alignItems: 'center' },
  guideAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.border },
  guideAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideAvatarInitial: { color: '#fff', fontSize: 18, fontWeight: '800' },
  guideNameText: { fontSize: 16, fontWeight: '800', color: colors.text },
  guideEmailRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  guideEmailText: { fontSize: 12, color: colors.muted, marginLeft: 4 },
  guideStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  guideStatusDot: { width: 7, height: 7, borderRadius: 3.5, marginRight: 6 },
  guideStatusText: { fontSize: 12, fontWeight: '700' },
  guidePillRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  guidePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 6,
    marginBottom: 4,
  },
  guidePillText: { fontSize: 12, color: colors.text, fontWeight: '600', marginLeft: 4 },
  guideDetailGrid: { marginTop: 6 },
  guideDetailItem: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  guideDetailLabel: { fontSize: 12, color: colors.text, marginLeft: 5 },
  guideBioBox: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 8,
    marginTop: 8,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  guideBioText: { fontSize: 12, fontStyle: 'italic', color: colors.muted, lineHeight: 16 },

  userCardContent: { paddingBottom: 4 },
  userCardHeader: { flexDirection: 'row', alignItems: 'center' },
  userAvatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.border },
  userAvatarCurrent: { borderWidth: 2.5, borderColor: colors.primary },
  userAvatarFallback: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarInitial: { fontSize: 19, fontWeight: '800' },
  userNameText: { fontSize: 16, fontWeight: '800', color: colors.text },
  userCurrentBadge: {
    backgroundColor: colors.primary,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginLeft: 6,
  },
  userCurrentBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  userEmailRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  userEmailText: { fontSize: 12, color: colors.muted, marginLeft: 4 },
  userRoleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  userRoleText: { fontSize: 11, fontWeight: '700' },
  userPillRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  userPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
    marginRight: 6,
    marginTop: 4,
  },
  userPillText: { fontSize: 11, color: colors.text, fontWeight: '600', marginLeft: 4 },
  userPrefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    backgroundColor: colors.bg,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  userPrefText: { fontSize: 11, color: colors.muted },
});
