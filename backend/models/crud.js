const mongoose = require('mongoose');

const { Schema } = mongoose;
const objectId = Schema.Types.ObjectId;
const int32 = Schema.Types.Int32;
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
  precioTotal: { type: Number, required: true, min: 0 },
  estado: { type: String, required: true, enum: ['Pendiente', 'Confirmado', 'Cancelado'] },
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

const destinationSchema = new Schema({
  nombre: { type: String, required: true, trim: true },
  descripcion: { type: String, trim: true },
  pais: { type: String, required: true, enum: ['El Salvador'] },
  ciudad: { type: String, required: true, trim: true },
  tipoViaje: { type: [String], required: true },
  intereses: { type: [String], default: [] },
  ubicacion: { type: locationSchema, required: true },
  imagenes: { type: [String], default: [] },
  promedioCalificacion: { type: Number, required: true, min: 0, max: 5 },
  cantidadCalificaciones: {
    type: int32,
    validate: {
      validator: (value) => Number.isInteger(value) && value >= 0,
      message: 'cantidadCalificaciones debe ser un entero no negativo.',
    },
  },
  creadoEn: { type: Date, default: Date.now },
}, commonOptions);

module.exports = {
  ForumPost: mongoose.models.ForumPost || mongoose.model('ForumPost', forumPostSchema, 'forum_posts'),
  Booking: mongoose.models.Booking || mongoose.model('Booking', bookingSchema, 'bookings'),
  Itinerary: mongoose.models.Itinerary || mongoose.model('Itinerary', itinerarySchema, 'itineraries'),
  Review: mongoose.models.Review || mongoose.model('Review', reviewSchema, 'reviews'),
  Destination: mongoose.models.Destination || mongoose.model('Destination', destinationSchema, 'destinations'),
};