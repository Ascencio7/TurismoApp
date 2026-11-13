const mongoose = require('mongoose');

const { Schema } = mongoose;
const objectId = Schema.Types.ObjectId;
const int32 = Schema.Types.Int32;
const double = Schema.Types.Double;
const commonOptions = { versionKey: false };

const replySchema = new Schema({
  respuestaId: { type: objectId, default: () => new mongoose.Types.ObjectId() },
  usuarioId: { type: objectId, required: true },
  comentario: { type: String, required: true, trim: true },
  creadoEn: { type: Date, default: Date.now, required: true },
}, { _id: false });

const forumPostSchema = new Schema({
  usuarioId: { type: objectId, required: true },
  titulo: { type: String, required: true, trim: true },
  contenido: { type: String, required: true, trim: true },
  categoria: {
    type: String,
    required: true,
    enum: ['Consejos', 'Preguntas', 'Experiencias', 'Recomendaciones'],
  },
  respuestas: { type: [replySchema], default: [] },
  creadoEn: { type: Date, default: Date.now, required: true },
}, commonOptions);

const bookingSchema = new Schema({
  usuarioId: { type: objectId, required: true },
  destinoId: objectId,
  tipo: { type: String, required: true, enum: ['Alojamiento', 'Actividad', 'Tour', 'Transporte'] },
  titulo: { type: String, required: true, trim: true },
  fechaInicio: { type: Date, required: true },
  fechaFin: Date,
  precioTotal: { type: double, required: true, min: 0 },
  estado: { type: String, required: true, enum: ['Pendiente', 'Confirmado', 'Cancelado'] },
  // Nuevos: guía dueño del tour, tour reservado, personas y notas del turista
  guiaUsuarioId: { type: objectId, default: null },
  tourId: { type: objectId, default: null },
  cantidadPersonas: { type: int32, default: 1, min: 1 },
  notas: { type: String, trim: true, default: '' },
  creadoEn: { type: Date, default: Date.now },
}, commonOptions);

const activitySchema = new Schema({
  destinoId: objectId,
  titulo: { type: String, trim: true },
  hora: String,
  notas: String,
}, commonOptions);

const daySchema = new Schema({
  numeroDia: {
    type: int32,
    required: true,
    validate: { validator: Number.isInteger, message: 'numeroDia debe ser un entero.' },
  },
  actividades: { type: [activitySchema], default: [] },
}, commonOptions);

const itinerarySchema = new Schema({
  usuarioId: { type: objectId, required: true },
  titulo: { type: String, required: true, trim: true },
  descripcion: { type: String, trim: true },
  fechaInicio: { type: Date, required: true },
  fechaFin: { type: Date, required: true },
  dias: { type: [daySchema], default: [] },
  creadoEn: { type: Date, default: Date.now },
}, commonOptions);

const reviewSchema = new Schema({
  destinoId: { type: objectId, required: true },
  usuarioId: { type: objectId, required: true },
  calificacion: {
    type: int32,
    required: true,
    validate: {
      validator: (value) => Number.isInteger(value) && value >= 1 && value <= 5,
      message: 'calificacion debe ser un entero entre 1 y 5.',
    },
  },
  titulo: { type: String, trim: true },
  comentario: { type: String, trim: true },
  tipoViajero: { type: String, required: true, enum: ['Pareja', 'Familia', 'Mochilero', 'Solo', 'Amigos'] },
  temporada: { type: String, enum: ['Temporada Alta', 'Temporada Baja'] },
  tipoPresupuesto: { type: String, required: true, enum: ['Económico', 'Moderado', 'Lujo'] },
  pros: { type: [String], default: [] },
  contras: { type: [String], default: [] },
  fotos: { type: [String], default: [] },
  creadoEn: { type: Date, default: Date.now, required: true },
}, commonOptions);

const locationSchema = new Schema({
  type: { type: String, required: true, enum: ['Point'] },
  coordinates: {
    type: [Number],
    required: true,
    validate: {
      validator: (coordinates) => coordinates.length === 2 && coordinates.every(Number.isFinite),
      message: 'ubicacion.coordinates debe contener [longitud, latitud].',
    },
  },
}, { _id: false });

// Alojamientos y actividades que se pueden reservar desde la app.
const offerSchema = new Schema({
  nombre: { type: String, required: true, trim: true },
  precio: { type: double, required: true, min: 0 },
}, { _id: false });

const destinationSchema = new Schema({
  nombre: { type: String, required: true, trim: true },
  descripcion: { type: String, trim: true },
  pais: { type: String, required: true, enum: ['El Salvador'] },
  ciudad: { type: String, required: true, trim: true },
  tipoViaje: { type: [String], required: true },
  intereses: { type: [String], default: [] },
  ubicacion: { type: locationSchema, required: true },
  imagenes: { type: [String], default: [] },
  presupuesto: { type: String, enum: ['Económico', 'Moderado', 'Lujo'] },
  alojamientos: { type: [offerSchema], default: undefined },
  actividades: { type: [offerSchema], default: undefined },
  promedioCalificacion: { type: double, required: true, min: 0, max: 5 },
  cantidadCalificaciones: {
    type: int32,
    validate: {
      validator: (value) => Number.isInteger(value) && value >= 0,
      message: 'cantidadCalificaciones debe ser un entero no negativo.',
    },
  },
  creadoEn: { type: Date, default: Date.now },
}, commonOptions);

const supportTicketSchema = new Schema({
  usuarioId: { type: objectId, required: true },
  asunto: { type: String, required: true, trim: true, maxlength: 120 },
  mensaje: { type: String, required: true, trim: true, maxlength: 2000 },
  estado: { type: String, enum: ['Enviado', 'En revisión', 'Respondido'], default: 'Enviado' },
  respuesta: { type: String, trim: true },
  creadoEn: { type: Date, default: Date.now },
}, commonOptions);

const eventSchema = new Schema({
  destinoId: { type: objectId, required: true },
  titulo: { type: String, required: true, trim: true },
  descripcion: { type: String, trim: true, default: '' },
  fechaInicio: { type: Date, required: true },
  fechaFin: { type: Date, required: true },
  esGratuito: { type: Boolean, default: false },
  precioEntrada: { type: double, min: 0, default: 0 },
  estado: { type: String, required: true, enum: ['Programado', 'En Curso', 'Finalizado', 'Cancelado'] },
  creadoEn: { type: Date, default: Date.now },
}, commonOptions);

const tourServiceSchema = new Schema({
  guiaUsuarioId: { type: objectId, required: true },
  destinoId: { type: objectId, required: true },
  titulo: { type: String, required: true, trim: true },
  descripcion: { type: String, trim: true, default: '' },
  duracionHoras: { type: double, min: 0.1 },
  precioPorPersona: { type: double, required: true, min: 0 },
  incluye: { type: [String], default: [] },
  activo: { type: Boolean, required: true, default: true },
  creadoEn: { type: Date, default: Date.now },
}, commonOptions);

const notificationSchema = new Schema({
  usuarioId: { type: objectId, required: true },
  titulo: { type: String, required: true, trim: true },
  mensaje: { type: String, required: true, trim: true },
  tipo: { type: String, required: true, enum: ['Reserva', 'Foro', 'Sistema', 'Promocion'] },
  enlaceAccion: { type: String, trim: true, default: '' },
  leido: { type: Boolean, required: true, default: false },
  creadoEn: { type: Date, required: true, default: Date.now },
}, commonOptions);

const savedPlaceSchema = new Schema({
  usuarioId: { type: objectId, required: true },
  destinoId: { type: objectId, required: true },
  coleccionPersonal: { type: String, trim: true, default: 'Favoritos' },
  guardadoEn: { type: Date, required: true, default: Date.now },
}, commonOptions);

const customTourRequestSchema = new Schema({
  usuarioId: { type: objectId, required: true },
  guiaUsuarioId: { type: objectId, default: null },
  destinoId: { type: objectId, required: true },
  detallesRequerimiento: { type: String, trim: true, default: '' },
  fechaPropuesta: { type: Date, required: true },
  cantidadPersonas: {
    type: int32,
    required: true,
    validate: {
      validator: (value) => Number.isInteger(value) && value >= 1,
      message: 'cantidadPersonas debe ser un entero mayor o igual a 1.',
    },
  },
  presupuestoOfrecido: { type: double, default: 0, min: 0 },
  estado: {
    type: String,
    required: true,
    enum: ['Pendiente', 'Aceptado', 'Rechazado', 'Completado'],
    default: 'Pendiente',
  },
  creadoEn: { type: Date, default: Date.now, required: true },
}, commonOptions);

const guideAvailabilitySchema = new Schema({
  guiaUsuarioId: { type: objectId, required: true },
  fecha: { type: Date, required: true },
  estado: {
    type: String,
    required: true,
    enum: ['Disponible', 'Reservado', 'Bloqueado'],
    default: 'Disponible',
  },
  reservaId: { type: objectId, default: null },
  notas: { type: String, trim: true, default: '' },
}, commonOptions);

const guideProfileSchema = new Schema({
  usuarioId: { type: objectId, required: true, unique: true },
  licenciaTurismo: { type: String, required: true, trim: true },
  biografia: { type: String, trim: true, default: '' },
  idiomas: { type: [String], required: true, default: ['Español'] },
  departamentosCobertura: { type: [String], default: [] },
  tarifaPorHora: { type: double, default: 0, min: 0 },
  experienciaAnos: {
    type: int32,
    default: 0,
    validate: {
      validator: (value) => Number.isInteger(value) && value >= 0,
      message: 'experienciaAnos debe ser un entero no negativo.',
    },
  },
  disponible: { type: Boolean, required: true, default: true },
  creadoEn: { type: Date, default: Date.now },
}, commonOptions);

module.exports = {
  SupportTicket: mongoose.models.SupportTicket || mongoose.model('SupportTicket', supportTicketSchema, 'support_tickets'),
  ForumPost: mongoose.models.ForumPost || mongoose.model('ForumPost', forumPostSchema, 'forum_posts'),
  Booking: mongoose.models.Booking || mongoose.model('Booking', bookingSchema, 'bookings'),
  Itinerary: mongoose.models.Itinerary || mongoose.model('Itinerary', itinerarySchema, 'itineraries'),
  Review: mongoose.models.Review || mongoose.model('Review', reviewSchema, 'reviews'),
  Destination: mongoose.models.Destination || mongoose.model('Destination', destinationSchema, 'destinations'),
  Event: mongoose.models.Event || mongoose.model('Event', eventSchema, 'events'),
  TourService: mongoose.models.TourService || mongoose.model('TourService', tourServiceSchema, 'tour_services'),
  Notification: mongoose.models.Notification || mongoose.model('Notification', notificationSchema, 'notifications'),
  SavedPlace: mongoose.models.SavedPlace || mongoose.model('SavedPlace', savedPlaceSchema, 'saved_places'),
  CustomTourRequest: mongoose.models.CustomTourRequest || mongoose.model('CustomTourRequest', customTourRequestSchema, 'custom_tour_requests'),
  GuideAvailability: mongoose.models.GuideAvailability || mongoose.model('GuideAvailability', guideAvailabilitySchema, 'guide_availability'),
  GuideProfile: mongoose.models.GuideProfile || mongoose.model('GuideProfile', guideProfileSchema, 'guide_profiles'),
};