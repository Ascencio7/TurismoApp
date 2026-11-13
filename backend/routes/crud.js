const express = require('express');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { Double, Int32 } = require('mongodb');
const {
  ForumPost,
  Booking,
  Itinerary,
  Review,
  Destination,
  SupportTicket,
  Event,
  TourService,
  Notification,
  SavedPlace,
  CustomTourRequest,
  GuideAvailability,
  GuideProfile,
} = require('../models/crud');

const resources = [
  { path: 'forum_posts', model: ForumPost, owner: true, privateRead: false },
  { path: 'bookings', model: Booking, owner: true, privateRead: true },
  { path: 'itineraries', model: Itinerary, owner: true, privateRead: true },
  { path: 'reviews', model: Review, owner: true, privateRead: false },
  { path: 'destinations', model: Destination, owner: false, privateRead: false },
  { path: 'support_tickets', model: SupportTicket, owner: true, privateRead: true },
  { path: 'events', model: Event, owner: false, privateRead: false, writeAccess: 'admin' },
  { path: 'tour_services', model: TourService, ownerField: 'guiaUsuarioId', privateRead: false, writeAccess: 'guide' },
  { path: 'notifications', model: Notification, owner: true, privateRead: true, writeAccess: 'notifications' },
  { path: 'saved_places', model: SavedPlace, owner: true, privateRead: true },
  { path: 'custom_tour_requests', model: CustomTourRequest, ownerField: 'usuarioId', privateRead: false },
  { path: 'guide_availability', model: GuideAvailability, ownerField: 'guiaUsuarioId', privateRead: false, writeAccess: 'guide' },
  { path: 'guide_profiles', model: GuideProfile, ownerField: 'usuarioId', privateRead: false, writeAccess: 'guide' },
];

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const csv = (value) => String(value).split(',').map((item) => item.trim()).filter(Boolean);
// Atlas valida estos campos como BSON double o int32; Mongoose serializa según esquema.
// Los envolvemos con Double o Int32 para que cumplan el validador $jsonSchema de Atlas.
const DOUBLE_FIELDS = {
  bookings: ['precioTotal'],
  events: ['precioEntrada'],
  tour_services: ['duracionHoras', 'precioPorPersona'],
  destinations: ['alojamientos.$[].precio', 'actividades.$[].precio'],
  custom_tour_requests: ['presupuestoOfrecido'],
  guide_profiles: ['tarifaPorHora'],
};

const INT_FIELDS = {
  bookings: ['cantidadPersonas'],
  custom_tour_requests: ['cantidadPersonas'],
  guide_profiles: ['experienciaAnos'],
};
const userCollection = () => mongoose.connection.db.collection('users');

function normalizeDoubles(path, obj) {
  const fields = DOUBLE_FIELDS[path] || [];
  for (const field of fields) {
    if (field.includes('$[]')) continue; // los arrays anidados se normalizan abajo
    if (obj[field] !== undefined && obj[field] !== null && obj[field] !== '') {
      const n = Number(obj[field]);
      if (!Number.isFinite(n)) return `El campo ${field} debe ser un número válido.`;
      obj[field] = new Double(n);
    }
  }
  const intFields = INT_FIELDS[path] || [];
  for (const field of intFields) {
    if (obj[field] !== undefined && obj[field] !== null && obj[field] !== '') {
      const n = Number(obj[field]);
      if (!Number.isFinite(n) || !Number.isInteger(n)) return `El campo ${field} debe ser un número entero válido.`;
      obj[field] = new Int32(n);
    }
  }
  if (obj.fecha && typeof obj.fecha === 'string') {
    const d = new Date(obj.fecha);
    if (Number.isFinite(d.getTime())) obj.fecha = d;
  }
  if (obj.fechaPropuesta && typeof obj.fechaPropuesta === 'string') {
    const d = new Date(obj.fechaPropuesta);
    if (Number.isFinite(d.getTime())) obj.fechaPropuesta = d;
  }
  if (path === 'custom_tour_requests' && obj.estado) {
    if (obj.estado === 'Aceptada') obj.estado = 'Aceptado';
    if (obj.estado === 'Rechazada') obj.estado = 'Rechazado';
    if (obj.estado === 'Completada') obj.estado = 'Completado';
  }
  // Arrays de ofertas en destinations
  if (path === 'destinations') {
    for (const listName of ['alojamientos', 'actividades']) {
      if (Array.isArray(obj[listName])) {
        for (const item of obj[listName]) {
          if (item && item.precio !== undefined) {
            const n = Number(item.precio);
            if (!Number.isFinite(n)) return `El campo ${listName}.precio debe ser un número válido.`;
            item.precio = new Double(n);
          }
        }
      }
    }
  }
  return null;
}
// Filtros de búsqueda para GET /destinations
// ?q=texto  ?ciudad=  ?tipoViaje=Aventura,Relax  ?intereses=Playas  ?presupuesto=Económico
// ?minCalificacion=4   (y ?lat=13.69&lng=-89.19&km=30 para cercanos, ver nearbyOnly)
function destinationFilter(query) {
  const filter = {};
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ nombre: rx }, { ciudad: rx }, { descripcion: rx }];
  }
  if (query.ciudad) filter.ciudad = new RegExp(escapeRegex(query.ciudad), 'i');
  if (query.tipoViaje) filter.tipoViaje = { $in: csv(query.tipoViaje) };
  if (query.intereses) filter.intereses = { $in: csv(query.intereses) };
  if (query.presupuesto) filter.presupuesto = { $in: csv(query.presupuesto) };
  const minRating = Number.parseFloat(query.minCalificacion);
  if (Number.isFinite(minRating)) filter.promedioCalificacion = { $gte: minRating };
  return filter;
}

function distanceKm(lat1, lon1, lat2, lon2) {
  const rad = (deg) => (deg * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ?lat=&lng=&km= → deja solo los destinos dentro del radio, agrega distanciaKm y ordena del más cercano.
function nearbyOnly(records, query) {
  const lat = Number.parseFloat(query.lat);
  const lng = Number.parseFloat(query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return records;
  const km = Number.parseFloat(query.km) || 50;
  return records
    .map((record) => {
      const [lon, la] = record.ubicacion?.coordinates || [];
      return { ...record, distanciaKm: Number.isFinite(la) ? Math.round(distanceKm(lat, lng, la, lon) * 10) / 10 : Infinity };
    })
    .filter((record) => record.distanciaKm <= km)
    .sort((a, b) => a.distanciaKm - b.distanciaKm);
}

// Agrega el nombre del autor y datos relacionados a publicaciones, reseñas, solicitudes y perfiles.
async function attachAuthors(records) {
  const list = Array.isArray(records) ? records : [records];
  const userIds = new Set();
  const destIds = new Set();
  for (const record of list) {
    if (record.usuarioId) userIds.add(String(record.usuarioId));
    if (record.guiaUsuarioId) userIds.add(String(record.guiaUsuarioId));
    if (record.destinoId) destIds.add(String(record.destinoId));
    for (const reply of record.respuestas || []) if (reply.usuarioId) userIds.add(String(reply.usuarioId));
  }
  if (!mongoose.connection.db) return records;
  const [users, destinations] = await Promise.all([
    userIds.size ? mongoose.connection.db.collection('users').find(
      { _id: { $in: [...userIds].map((id) => new mongoose.Types.ObjectId(id)) } },
      { projection: { nombreCompleto: 1, correo: 1, fotoPerfil: 1, rol: 1 } },
    ).toArray() : [],
    destIds.size ? Destination.find(
      { _id: { $in: [...destIds].map((id) => new mongoose.Types.ObjectId(id)) } },
      { nombre: 1, ciudad: 1, imagenes: 1 },
    ).lean() : [],
  ]);
  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const destMap = new Map(destinations.map((d) => [String(d._id), d]));
  for (const record of list) {
    const author = userMap.get(String(record.usuarioId));
    const guide = userMap.get(String(record.guiaUsuarioId));
    const destination = destMap.get(String(record.destinoId));

    if (author) {
      record.nombreCompleto = record.nombreCompleto || author.nombreCompleto;
      record.correo = record.correo || author.correo;
      record.fotoPerfil = record.fotoPerfil || author.fotoPerfil || '';
      record.usuarioNombre = author.nombreCompleto;
      record.usuarioCorreo = author.correo || '';
      record.usuarioFoto = author.fotoPerfil || '';
      record.usuarioRol = author.rol || '';
      record.autorNombre = author.nombreCompleto;
      record.turistaNombre = author.nombreCompleto;
      record.turistaCorreo = author.correo || '';
      record.turistaFoto = author.fotoPerfil || '';
      if (!record.guiaNombre || author.rol === 'guia') {
        record.guiaNombre = author.nombreCompleto;
        record.guiaCorreo = author.correo || '';
        record.guiaFoto = author.fotoPerfil || '';
      }
    } else {
      record.autorNombre = record.autorNombre || 'Viajero';
      record.turistaNombre = record.turistaNombre || 'Viajero';
      record.usuarioNombre = record.usuarioNombre || 'Usuario';
    }

    if (guide) {
      record.guiaNombre = guide.nombreCompleto;
      record.guiaCorreo = guide.correo || '';
      record.guiaFoto = guide.fotoPerfil || '';
    }

    if (destination) {
      record.destinoNombre = destination.nombre;
      record.destinoCiudad = destination.ciudad;
      record.destinoFoto = destination.imagenes?.[0] || '';
    }

    for (const reply of record.respuestas || []) {
      const replyUser = userMap.get(String(reply.usuarioId));
      reply.autorNombre = replyUser?.nombreCompleto || 'Viajero';
      reply.autorCorreo = replyUser?.correo || '';
      reply.autorFoto = replyUser?.fotoPerfil || '';
    }
  }
  return records;
}

// Recalcula promedioCalificacion y cantidadCalificaciones del destino a partir de sus reseñas.
async function refreshDestinationRating(destinoId) {
  if (!destinoId || !mongoose.isValidObjectId(destinoId)) return;
  const id = new mongoose.Types.ObjectId(String(destinoId));
  const ratings = await Review.find({ destinoId: id }, { calificacion: 1 }).lean();
  const cantidad = ratings.length;
  const promedio = cantidad ? Math.round((ratings.reduce((sum, r) => sum + r.calificacion, 0) / cantidad) * 10) / 10 : 0;
  await Destination.updateOne(
    { _id: id },
    { $set: { promedioCalificacion: promedio, cantidadCalificaciones: cantidad } },
  );
}

const withAuthors = new Set([
  'forum_posts',
  'reviews',
  'custom_tour_requests',
  'guide_availability',
  'guide_profiles',
  'bookings',
  'itineraries',
  'support_tickets',
  'events',
  'tour_services',
  'notifications',
  'saved_places',
]);
const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      callback(new Error('El archivo debe ser una imagen JPG, PNG o WEBP.'));
      return;
    }
    callback(null, true);
  },
});
const IMAGE_EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const cloudinaryCredentials = {
  cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  apiKey: process.env.CLOUDINARY_API_KEY,
  apiSecret: process.env.CLOUDINARY_API_SECRET,
};
const hasCloudinaryCredentials = Object.values(cloudinaryCredentials).every(Boolean);
const hasPartialCloudinaryCredentials = Object.values(cloudinaryCredentials).some(Boolean);
if (hasCloudinaryCredentials) {
  cloudinary.config({
    cloud_name: cloudinaryCredentials.cloudName,
    api_key: cloudinaryCredentials.apiKey,
    api_secret: cloudinaryCredentials.apiSecret,
    secure: true,
  });
}

// Limpia pros, contras y fotos de una reseña (máx. 8 pros/contras y 4 fotos).
function sanitizeReview(obj) {
  const clean = (list, max, limit) => (Array.isArray(list) ? list : [])
    .map((item) => String(item || '').trim().slice(0, limit))
    .filter(Boolean)
    .slice(0, max);
  if (obj.pros !== undefined) obj.pros = clean(obj.pros, 8, 120);
  if (obj.contras !== undefined) obj.contras = clean(obj.contras, 8, 120);
  if (obj.fotos !== undefined) obj.fotos = clean(obj.fotos, 4, 500).filter((url) => /^(https?:\/\/|\/uploads\/)/i.test(url));
}

function createCrudRouter(jwtSecret, uploadsDirectory, temporaryUploadsDirectory = uploadsDirectory) {
  const router = express.Router();

  async function createUserNotification({ userId, title, message, type, actionLink = '' }) {
    try {
      await Notification.create({
        usuarioId: userId,
        titulo: title,
        mensaje: message,
        tipo: type,
        enlaceAccion: actionLink,
      });
    } catch (error) {
      console.error(`No se pudo crear la notificación "${title}" para ${userId}:`, error);
    }
  }

  async function notifyAllUsers({ title, message, type, actionLink = '', excludeUserId }) {
    try {
      const filter = { rol: { $ne: 'admin' } };
      if (excludeUserId) filter._id = { $ne: excludeUserId };
      const recipients = await userCollection().find(filter, { projection: { _id: 1 } }).toArray();
      if (!recipients.length) return;
      await Notification.insertMany(recipients.map(({ _id }) => ({
        usuarioId: _id,
        titulo: title,
        mensaje: message,
        tipo: type,
        enlaceAccion: actionLink,
      })));
    } catch (error) {
      console.error(`No se pudieron crear las notificaciones "${title}":`, error);
    }
  }

  // Avisa a TODOS los guías (p. ej. solicitudes personalizadas que aún no tienen guía asignado).
  async function notifyGuides({ title, message, type, actionLink = '' }) {
    try {
      const guides = await userCollection().find({ rol: 'guia' }, { projection: { _id: 1 } }).toArray();
      if (!guides.length) return;
      await Notification.insertMany(guides.map(({ _id }) => ({
        usuarioId: _id,
        titulo: title,
        mensaje: message,
        tipo: type,
        enlaceAccion: actionLink,
      })));
    } catch (error) {
      console.error(`No se pudieron notificar a los guías "${title}":`, error);
    }
  }

  // Valida fechas/personas de una reserva y, si es un Tour, toma guía y precio del tour (no del cliente).
  async function prepareBooking(input) {
    const people = Number(input.cantidadPersonas ?? 1);
    if (!Number.isInteger(people) || people < 1) return 'La cantidad de personas debe ser un entero mayor o igual a 1.';
    input.cantidadPersonas = people;

    const start = new Date(input.fechaInicio);
    if (!Number.isFinite(start.getTime())) return 'La fecha de inicio no es válida.';
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    today.setDate(today.getDate() - 1); // margen por zona horaria
    if (start < today) return 'La fecha de inicio no puede estar en el pasado.';
    if (input.fechaFin) {
      const end = new Date(input.fechaFin);
      if (!Number.isFinite(end.getTime())) return 'La fecha de fin no es válida.';
      if (end < start) return 'La fecha de fin no puede ser anterior a la de inicio.';
    }

    delete input.guiaUsuarioId; // nunca se confía en el cliente
    if (input.tipo === 'Tour' && input.tourId) {
      if (!mongoose.isValidObjectId(input.tourId)) return 'El tour indicado no es válido.';
      const tour = await TourService.findOne({ _id: input.tourId, activo: true }).lean();
      if (!tour) return 'Ese tour ya no está disponible.';
      input.guiaUsuarioId = tour.guiaUsuarioId;
      input.destinoId = tour.destinoId;
      input.titulo = tour.titulo;
      input.precioTotal = Number(tour.precioPorPersona) * people;
    } else {
      delete input.tourId;
    }
    input.estado = 'Pendiente'; // una reserva nueva siempre empieza pendiente
    return null;
  }

  async function authenticate(req, res, next) {
    const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: 'Se requiere iniciar sesión.' });

    try {
      const payload = jwt.verify(token, jwtSecret);
      if (!payload.uid) {
        return res.status(401).json({ error: 'La sesión no es válida.' });
      }
      if (!mongoose.connection.db) {
        return res.status(503).json({ error: 'La base de datos todavía no está disponible.' });
      }

      const user = await mongoose.connection.db.collection('users').findOne(
        { uid: payload.uid },
        { projection: { _id: 1, rol: 1 } },
      );
      if (!user) return res.status(401).json({ error: 'La sesión no es válida.' });

      req.currentUser = user;
      return next();
    } catch (error) {
      if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
        return res.status(401).json({ error: 'La sesión no es válida o expiró.' });
      }
      return next(error);
    }
  }

  function authorizeDestinationWrites(req, res, next) {
    if (!['admin', 'guia'].includes(req.currentUser.rol)) {
      return res.status(403).json({ error: 'Solo administradores y guías pueden modificar destinos.' });
    }
    return next();
  }

  function authorizeAdmin(req, res, next) {
    if (req.currentUser.rol !== 'admin') {
      return res.status(403).json({ error: 'Solo administradores pueden gestionar estos datos.' });
    }
    return next();
  }

  function authorizeSelfOrAdmin(req, res, next) {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'El identificador no es válido.' });
    }
    if (req.currentUser.rol !== 'admin' && String(req.currentUser._id) !== req.params.id) {
      return res.status(403).json({ error: 'Solo puedes actualizar tu propia foto de perfil.' });
    }
    return next();
  }

  function authorizeGuide(req, res, next) {
    if (!['admin', 'guia'].includes(req.currentUser.rol)) {
      return res.status(403).json({ error: 'Solo guías y administradores pueden gestionar tours.' });
    }
    return next();
  }

  function uploadAdminPhoto(req, res, next) {
    photoUpload.single('photo')(req, res, (error) => {
      if (error) {
        const message = error.code === 'LIMIT_FILE_SIZE'
          ? 'La foto no puede superar 5 MB.'
          : error.message || 'No se pudo leer la foto.';
        return res.status(400).json({ error: message });
      }
      if (!req.file) return res.status(400).json({ error: 'Selecciona una foto para subir.' });
      const { buffer, mimetype } = req.file;
      const validSignature = mimetype === 'image/jpeg'
        ? buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
        : mimetype === 'image/png'
          ? buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
          : buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
      if (!validSignature) return res.status(400).json({ error: 'El contenido del archivo no coincide con una imagen válida.' });
      return next();
    });
  }

  async function persistPhoto(req, res, photoType) {
    if (hasCloudinaryCredentials) {
      return new Promise((resolve, reject) => {
        const upload = cloudinary.uploader.upload_stream(
          { folder: `turismoapp/${photoType}`, resource_type: 'image' },
          (error, result) => {
            if (error) return reject(error);
            if (!result?.secure_url || !result.public_id) {
              return reject(new Error('Cloudinary no devolvió una URL o identificador para la imagen.'));
            }
            return resolve({ url: result.secure_url, publicId: result.public_id });
          },
        );
        upload.end(req.file.buffer);
      });
    }
    if (hasPartialCloudinaryCredentials) {
      throw new Error('La configuración de Cloudinary está incompleta. Revisa CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET.');
    }

    const filename = `${crypto.randomUUID()}${IMAGE_EXTENSIONS[req.file.mimetype]}`;
    const directories = [...new Set([uploadsDirectory, temporaryUploadsDirectory])];
    let storageError;
    for (const directory of directories) {
      const filePath = path.join(directory, filename);
      try {
        await fs.mkdir(directory, { recursive: true });
        await fs.writeFile(filePath, req.file.buffer, { flag: 'wx' });
        if (directory !== uploadsDirectory) {
          console.warn(`PHOTO_UPLOAD_DIR no está disponible (${storageError?.code || 'error'}); guardando temporalmente en ${directory}.`);
        }
        const publicBase = (process.env.PUBLIC_URL || '').replace(/\/+$/, '') || `${req.protocol}://${req.get('host')}`;
        return {
          url: `${publicBase}/uploads/${filename}`,
          relativeUrl: `/uploads/${filename}`,
          filePath,
        };
      } catch (error) {
        const fallbackCodes = ['EACCES', 'EROFS', 'ENOSPC', 'ENOTDIR', 'ENOENT'];
        if (directory === uploadsDirectory && directories.length > 1 && fallbackCodes.includes(error.code)) {
          storageError = error;
          continue;
        }
        throw error;
      }
    }
    throw storageError || new Error('No hay un directorio disponible para guardar la foto.');
  }

  async function removePersistedPhoto(photo, description) {
    if (!photo) return;
    try {
      if (photo.publicId) {
        const result = await cloudinary.uploader.destroy(photo.publicId, { resource_type: 'image' });
        if (!['ok', 'not found'].includes(result.result)) {
          console.error(`No se pudo limpiar ${description} en Cloudinary:`, result.result);
        }
      } else {
        await fs.unlink(photo.filePath);
      }
    } catch (error) {
      console.error(`No se pudo limpiar ${description}:`, error);
    }
  }

  function handleError(error, res) {
    if (error.name === 'ValidationError') {
      const details = Object.fromEntries(
        Object.entries(error.errors).map(([field, issue]) => [field, issue.message]),
      );
      return res.status(400).json({ error: 'Los datos enviados no son válidos.', details });
    }
    if (error.name === 'CastError' || error.name === 'BSONError') {
      return res.status(400).json({ error: 'El identificador o uno de los datos enviados no es válido.' });
    }
    if (error.code === 11000) return res.status(409).json({ error: 'Ya existe un registro con esos datos.' });
    if (error.code === 121) {
      // Rechazado por el validador ($jsonSchema) de la colección en Atlas
      return res.status(400).json({ error: 'Atlas rechazó los datos: no cumplen el esquema de la colección.', details: error.errInfo?.details });
    }
    if (error.http_code === 401 || error.message?.includes('cloud_name') || error.message?.includes('Cloudinary') || error.message?.includes('Must supply')) {
      return res.status(400).json({
        error: `Error en Cloudinary: ${error.message}. Revisa CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET en Render.`,
      });
    }
    console.error('Error en CRUD:', error);
    return res.status(500).json({ error: 'Error interno al procesar la solicitud.' });
  }

  function handleProfilePhotoError(error, res) {
    console.error('Error al actualizar foto de perfil:', error);
    if (['EACCES', 'EROFS', 'ENOSPC', 'ENOTDIR'].includes(error.code)) {
      return res.status(500).json({
        error: 'El servidor no pudo guardar el archivo. Revisa PHOTO_UPLOAD_DIR y los permisos del almacenamiento.',
      });
    }
    return handleError(error, res);
  }

  router.get('/admin/users', authenticate, authorizeAdmin, async (req, res) => {
    try {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 50, 1), 100);
    const skip = Math.max(Number.parseInt(req.query.skip, 10) || 0, 0);
    const users = await mongoose.connection.db.collection('users').find(
      {},
      { projection: { password: 0, passwordHash: 0 } },
    ).sort({ creadoEn: -1, _id: -1 }).skip(skip).limit(limit).toArray();
    return res.json(users);
    } catch (error) {
    return handleError(error, res);
    }
  });

  router.post('/admin/users', authenticate, authorizeAdmin, async (req, res) => {
    const { nombreCompleto, correo, password, rol } = req.body || {};
    if (typeof nombreCompleto !== 'string' || !nombreCompleto.trim()) {
      return res.status(400).json({ error: 'Ingresa el nombre completo.' });
    }
    if (typeof correo !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      return res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'La contraseña inicial debe tener al menos 6 caracteres.' });
    }
    if (rol !== undefined && !['usuario', 'guia', 'admin'].includes(rol)) {
      return res.status(400).json({ error: 'El tipo de cuenta debe ser usuario, guia o admin.' });
    }

    try {
      const users = mongoose.connection.db.collection('users');
      const cleanEmail = correo.trim().toLowerCase();
      if (await users.findOne({ correo: cleanEmail }, { projection: { _id: 1 } })) {
        return res.status(409).json({ error: 'Ese correo ya está registrado.' });
      }

      const account = {
        uid: `usr_${crypto.randomUUID()}`,
        correo: cleanEmail,
        nombreCompleto: nombreCompleto.trim(),
        fotoPerfil: '',
        passwordHash: await bcrypt.hash(password, 10),
        rol: rol || 'usuario',
        preferencias: {
          tiposDeViaje: [],
          intereses: [],
          categoriaPresupuesto: 'Económico',
        },
        creadoEn: new Date(),
      };
      const result = await users.insertOne(account);
      const { passwordHash: _passwordHash, ...safeAccount } = account;
      return res.status(201).json({ ...safeAccount, _id: result.insertedId });
    } catch (error) {
      return handleError(error, res);
    }
  });

  router.patch('/admin/users/:id', authenticate, authorizeAdmin, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'El identificador no es válido.' });
    }
    if (!req.body || Array.isArray(req.body) || typeof req.body !== 'object') {
    return res.status(400).json({ error: 'El cuerpo debe ser un objeto JSON.' });
    }

    try {
    const db = mongoose.connection.db;
    const users = db.collection('users');
    const target = await users.findOne({ _id: new mongoose.Types.ObjectId(req.params.id) });
    if (!target) return res.status(404).json({ error: 'Usuario no encontrado.' });

    const updates = {};
    const { nombreCompleto, correo, rol, fotoPerfil, preferencias, favoritos } = req.body;
    if (nombreCompleto !== undefined) {
      if (typeof nombreCompleto !== 'string' || !nombreCompleto.trim()) {
        return res.status(400).json({ error: 'nombreCompleto no puede estar vacío.' });
      }
      updates.nombreCompleto = nombreCompleto.trim();
    }
    if (correo !== undefined) {
      if (typeof correo !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
        return res.status(400).json({ error: 'El correo no es válido.' });
      }
      updates.correo = correo.trim().toLowerCase();
    }
    if (rol !== undefined) {
      if (!['usuario', 'guia', 'admin'].includes(rol)) {
        return res.status(400).json({ error: 'El rol debe ser usuario, guia o admin.' });
      }
      if (String(target._id) === String(req.currentUser._id) && rol !== 'admin') {
        return res.status(400).json({ error: 'No puedes quitarte tu propio rol de administrador.' });
      }
      if (target.rol === 'admin' && rol !== 'admin') {
        const adminCount = await users.countDocuments({ rol: 'admin' });
        if (adminCount <= 1) return res.status(400).json({ error: 'No se puede quitar el último administrador.' });
      }
      updates.rol = rol;
    }
    if (fotoPerfil !== undefined) {
      if (typeof fotoPerfil !== 'string') return res.status(400).json({ error: 'fotoPerfil debe ser texto.' });
      updates.fotoPerfil = fotoPerfil;
    }
    if (preferencias !== undefined) {
      if (!preferencias || typeof preferencias !== 'object' || Array.isArray(preferencias)) {
        return res.status(400).json({ error: 'preferencias debe ser un objeto.' });
      }
      const { tiposDeViaje, intereses, categoriaPresupuesto } = preferencias;
      if (tiposDeViaje !== undefined && (!Array.isArray(tiposDeViaje) || tiposDeViaje.some((item) => typeof item !== 'string'))) {
        return res.status(400).json({ error: 'preferencias.tiposDeViaje debe ser una lista de textos.' });
      }
      if (intereses !== undefined && (!Array.isArray(intereses) || intereses.some((item) => typeof item !== 'string'))) {
        return res.status(400).json({ error: 'preferencias.intereses debe ser una lista de textos.' });
      }
      if (categoriaPresupuesto !== undefined && !['Económico', 'Moderado', 'Lujo'].includes(categoriaPresupuesto)) {
        return res.status(400).json({ error: 'categoriaPresupuesto debe ser Económico, Moderado o Lujo.' });
      }
      updates.preferencias = { ...target.preferencias, ...preferencias };
    }
    if (favoritos !== undefined) {
      if (!Array.isArray(favoritos) || favoritos.length > 200 || !favoritos.every((id) => mongoose.isValidObjectId(id))) {
        return res.status(400).json({ error: 'favoritos debe ser una lista de hasta 200 ids válidos.' });
      }
      updates.favoritos = [...new Set(favoritos.map(String))].map((id) => new mongoose.Types.ObjectId(id));
    }

    if (updates.correo && updates.correo !== target.correo) {
      const duplicate = await users.findOne({ correo: updates.correo, _id: { $ne: target._id } }, { projection: { _id: 1 } });
      if (duplicate) return res.status(409).json({ error: 'Ese correo ya está registrado.' });
    }
    if (Object.keys(updates).length) await users.updateOne({ _id: target._id }, { $set: updates });
    const updated = await users.findOne({ _id: target._id }, { projection: { password: 0, passwordHash: 0 } });
    return res.json(updated);
    } catch (error) {
    return handleError(error, res);
    }
  });

  router.delete('/admin/users/:id', authenticate, authorizeAdmin, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'El identificador no es válido.' });
    }

    try {
      const users = mongoose.connection.db.collection('users');
      const userId = new mongoose.Types.ObjectId(req.params.id);
      if (String(userId) === String(req.currentUser._id)) {
        return res.status(400).json({ error: 'No puedes eliminar la cuenta de administrador con la que iniciaste sesión.' });
      }

      const target = await users.findOne({ _id: userId }, { projection: { _id: 1, rol: 1 } });
      if (!target) return res.status(404).json({ error: 'Usuario no encontrado.' });
      if (target.rol === 'admin' && await users.countDocuments({ rol: 'admin' }) <= 1) {
        return res.status(400).json({ error: 'No se puede eliminar el último administrador.' });
      }

      const result = await users.deleteOne({ _id: userId });
      if (!result.deletedCount) return res.status(404).json({ error: 'Usuario no encontrado.' });
      return res.json({ message: 'La cuenta se eliminó correctamente.' });
    } catch (error) {
      return handleError(error, res);
    }
  });

  router.post('/admin/users/:id/photo', authenticate, authorizeSelfOrAdmin, uploadAdminPhoto, async (req, res) => {
    let savedPhoto;
    try {
      const users = mongoose.connection.db.collection('users');
      const userId = new mongoose.Types.ObjectId(req.params.id);
      if (!await users.findOne({ _id: userId }, { projection: { _id: 1 } })) {
        return res.status(404).json({ error: 'Usuario no encontrado.' });
      }
      savedPhoto = await persistPhoto(req, res, 'profiles');
      await users.updateOne({ _id: userId }, { $set: { fotoPerfil: savedPhoto.url } });
      return res.json({ fotoPerfil: savedPhoto.url });
    } catch (error) {
      await removePersistedPhoto(savedPhoto, 'la foto de perfil incompleta');
      return handleProfilePhotoError(error, res);
    }
  });

  // Foto para una reseña: la puede subir cualquier usuario con sesión. Devuelve la URL para guardarla en `fotos`.
  router.post('/review_photos', authenticate, uploadAdminPhoto, async (req, res) => {
    let savedPhoto;
    try {
      savedPhoto = await persistPhoto(req, res, 'reviews');
      return res.json({ url: savedPhoto.url });
    } catch (error) {
      await removePersistedPhoto(savedPhoto, 'la foto de la reseña incompleta');
      return handleProfilePhotoError(error, res);
    }
  });

  router.post('/admin/destinations/:id/photos', authenticate, authorizeAdmin, uploadAdminPhoto, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'El identificador no es válido.' });
    }
    let savedPhoto;
    try {
      const destination = await Destination.findById(req.params.id);
      if (!destination) return res.status(404).json({ error: 'Destino no encontrado.' });
      savedPhoto = await persistPhoto(req, res, 'destinations');
      destination.imagenes = [...(destination.imagenes || []), savedPhoto.url];
      await destination.save();
      return res.json({ imagenes: destination.imagenes });
    } catch (error) {
      await removePersistedPhoto(savedPhoto, 'la foto del destino incompleta');
      return handleError(error, res);
    }
  });

  router.get('/guide_profiles/me', authenticate, async (req, res) => {
    try {
      let profile = await GuideProfile.findOne({ usuarioId: req.currentUser._id }).lean();
      if (!profile) {
        profile = {
          usuarioId: req.currentUser._id,
          licenciaTurismo: '',
          biografia: '',
          idiomas: ['Español'],
          departamentosCobertura: [],
          tarifaPorHora: 0,
          experienciaAnos: 0,
          disponible: true,
          creadoEn: new Date(),
          noCreadoAun: true,
        };
      }
      await attachAuthors(profile);
      return res.json(profile);
    } catch (error) {
      return handleError(error, res);
    }
  });

  router.patch('/guide_profiles/me', authenticate, async (req, res) => {
    try {
      const updates = { ...req.body };
      delete updates._id;
      delete updates.usuarioId;
      delete updates.creadoEn;
      delete updates.noCreadoAun;
      const doubleError = normalizeDoubles('guide_profiles', updates);
      if (doubleError) return res.status(400).json({ error: doubleError });

      let profile = await GuideProfile.findOneAndUpdate(
        { usuarioId: req.currentUser._id },
        { $set: updates },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
      );
      await attachAuthors(profile);
      return res.json(profile);
    } catch (error) {
      return handleError(error, res);
    }
  });

  for (const resource of resources) {
    const { path, model, owner } = resource;
    const ownerField = resource.ownerField || (owner ? 'usuarioId' : null);
    const listAuth = resource.privateRead || ['tour_services', 'custom_tour_requests', 'guide_availability', 'guide_profiles'].includes(path) ? [authenticate] : [];
    const writeAuth = resource.writeAccess === 'admin'
      ? [authenticate, authorizeAdmin]
      : resource.writeAccess === 'guide'
        ? [authenticate, authorizeGuide]
        : ownerField
          ? [authenticate]
          : [authenticate, authorizeDestinationWrites];

    router.get(`/${path}`, ...listAuth, async (req, res) => {
      try {
        const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 50, 1), 100);
        const isAdmin = req.currentUser?.rol === 'admin';
        const filter = resource.privateRead && !isAdmin ? { [ownerField]: req.currentUser._id } : {};
        // Reservas asignadas al guía (?comoGuia=true): las que los turistas hicieron sobre sus tours.
        if (path === 'bookings' && req.query.comoGuia === 'true' && req.currentUser?.rol === 'guia') {
          delete filter.usuarioId;
          filter.guiaUsuarioId = req.currentUser._id;
        }
        if (path === 'destinations') Object.assign(filter, destinationFilter(req.query));
        if (path === 'tour_services' && req.currentUser?.rol === 'guia') filter.guiaUsuarioId = req.currentUser._id;
        else if (path === 'tour_services' && req.currentUser?.rol !== 'admin') filter.activo = true;
        if (path === 'custom_tour_requests') {
          if (req.currentUser?.rol === 'guia') {
            filter.$or = [
              { guiaUsuarioId: req.currentUser._id },
              { guiaUsuarioId: null },
              { guiaUsuarioId: { $exists: false } },
            ];
          } else if (req.currentUser?.rol !== 'admin') {
            filter.usuarioId = req.currentUser._id;
          }
          if (req.query.estado) filter.estado = req.query.estado;
        }
        if (path === 'guide_availability') {
          if (req.query.guiaUsuarioId && mongoose.isValidObjectId(req.query.guiaUsuarioId)) {
            filter.guiaUsuarioId = new mongoose.Types.ObjectId(req.query.guiaUsuarioId);
          } else if (req.currentUser?.rol === 'guia') {
            filter.guiaUsuarioId = req.currentUser._id;
          }
          if (req.query.estado) filter.estado = req.query.estado;
        }
        if (path === 'guide_profiles') {
          if (req.query.usuarioId && mongoose.isValidObjectId(req.query.usuarioId)) {
            filter.usuarioId = new mongoose.Types.ObjectId(req.query.usuarioId);
          }
          if (req.query.disponible !== undefined) {
            filter.disponible = req.query.disponible === 'true';
          }
        }
        if (path === 'reviews' && req.query.destinoId) {
          if (!mongoose.isValidObjectId(req.query.destinoId)) return res.status(400).json({ error: 'El identificador no es válido.' });
          filter.destinoId = req.query.destinoId;
        }
        const nearby = path === 'destinations' && req.query.lat && req.query.lng;
        const skip = Math.max(Number.parseInt(req.query.skip, 10) || 0, 0);
        // Para "cerca de mí" se revisan todos los destinos y luego se limita por distancia.
        let records = await model.find(filter).sort({ creadoEn: -1, _id: -1 }).skip(nearby ? 0 : skip).limit(nearby ? 0 : limit).lean();
        if (nearby) records = nearbyOnly(records, req.query).slice(0, limit);
        if (withAuthors.has(path)) await attachAuthors(records);
        return res.json(records);
      } catch (error) {
        return handleError(error, res);
      }
    });

    router.get(`/${path}/:id`, ...listAuth, async (req, res) => {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ error: 'El identificador no es válido.' });
      }
      try {
        const filter = { _id: req.params.id };
        if (resource.privateRead && req.currentUser.rol !== 'admin') filter[ownerField] = req.currentUser._id;
        if (path === 'bookings' && req.currentUser.rol === 'guia') {
          delete filter.usuarioId;
          filter.$or = [{ usuarioId: req.currentUser._id }, { guiaUsuarioId: req.currentUser._id }];
        }
        if (path === 'tour_services' && req.currentUser.rol === 'guia') filter.guiaUsuarioId = req.currentUser._id;
        else if (path === 'tour_services' && req.currentUser.rol !== 'admin') filter.activo = true;
        if (path === 'custom_tour_requests') {
          if (req.currentUser.rol === 'guia') {
            filter.$or = [
              { guiaUsuarioId: req.currentUser._id },
              { guiaUsuarioId: null },
              { guiaUsuarioId: { $exists: false } },
            ];
          } else if (req.currentUser.rol !== 'admin') {
            filter.usuarioId = req.currentUser._id;
          }
        }
        const record = await model.findOne(filter).lean();
        if (!record) return res.status(404).json({ error: 'Registro no encontrado.' });
        if (withAuthors.has(path)) await attachAuthors(record);
        return res.json(record);
      } catch (error) {
        return handleError(error, res);
      }
    });

    router.post(`/${path}`, ...writeAuth, async (req, res) => {
      if (!req.body || Array.isArray(req.body) || typeof req.body !== 'object') {
        return res.status(400).json({ error: 'El cuerpo debe ser un objeto JSON.' });
      }
      try {
        const input = { ...req.body };
        delete input._id;
        if (path === 'notifications' && req.currentUser.rol !== 'admin') {
          return res.status(403).json({ error: 'Solo administradores pueden emitir notificaciones.' });
        }
        if (ownerField) {
          const ownerId = req.currentUser.rol === 'admin' && Object.prototype.hasOwnProperty.call(input, ownerField)
            ? input[ownerField]
            : req.currentUser._id;
          if (!mongoose.isValidObjectId(ownerId)) {
            return res.status(400).json({ error: `${ownerField} debe ser un identificador válido.` });
          }
          if (req.currentUser.rol === 'admin' || path === 'tour_services') {
            const account = await mongoose.connection.db.collection('users').findOne(
              { _id: new mongoose.Types.ObjectId(String(ownerId)) },
              { projection: { _id: 1, rol: 1 } },
            );
            if (!account) return res.status(400).json({ error: 'No existe el usuario indicado en usuarioId.' });
            if (path === 'tour_services' && account.rol !== 'guia') {
              return res.status(400).json({ error: 'El tour debe pertenecer a una cuenta con rol de guía.' });
            }
          }
          input[ownerField] = ownerId;
        }
        if (path === 'support_tickets') {
          delete input.estado;
          delete input.respuesta;
        }
        if (path === 'reviews') sanitizeReview(input);
        if (path === 'bookings') {
          const bookingError = await prepareBooking(input);
          if (bookingError) return res.status(400).json({ error: bookingError });
        }
        const doubleError = normalizeDoubles(path, input);
        if (doubleError) return res.status(400).json({ error: doubleError });
        const record = await model.create(input);
        if (path === 'bookings') {
          await createUserNotification({
            userId: record.usuarioId,
            title: 'Reserva recibida',
            message: `Recibimos tu reserva "${record.titulo}" y está pendiente de confirmación.`,
            type: 'Reserva',
            actionLink: `/bookings/${record._id}`,
          });
          if (record.guiaUsuarioId) {
            await createUserNotification({
              userId: record.guiaUsuarioId,
              title: 'Nueva reserva de tu tour',
              message: `Un turista reservó "${record.titulo}" para ${record.cantidadPersonas} persona(s). Revisa y confirma la solicitud.`,
              type: 'Reserva',
              actionLink: `/bookings/${record._id}`,
            });
          }
        } else if (path === 'custom_tour_requests') {
          const payload = {
            title: 'Nueva solicitud de tour',
            message: 'Hay una nueva solicitud de tour personalizado para revisar.',
            type: 'Reserva',
            actionLink: `/custom_tour_requests/${record._id}`,
          };
          if (record.guiaUsuarioId) await createUserNotification({ userId: record.guiaUsuarioId, ...payload });
          else await notifyGuides(payload); // sin guía asignado: lo ven todos los guías
        } else if (path === 'forum_posts') {
          await notifyAllUsers({
            title: 'Nueva publicación en el foro',
            message: record.titulo,
            type: 'Foro',
            actionLink: `/forum_posts/${record._id}`,
            excludeUserId: record.usuarioId,
          });
        } else if (path === 'events' || path === 'destinations') {
          const destinationId = path === 'events' ? record.destinoId : record._id;
          await notifyAllUsers({
            title: path === 'events' ? 'Nueva actividad' : 'Nuevo destino',
            message: record.titulo || record.nombre,
            type: 'Promocion',
            actionLink: destinationId ? `/destinations/${destinationId}` : '',
            excludeUserId: req.currentUser._id,
          });
        }
        if (path === 'saved_places') {
          await userCollection().updateOne(
            { _id: record.usuarioId },
            { $addToSet: { favoritos: record.destinoId } },
          );
        }
        if (path === 'reviews') await refreshDestinationRating(record.destinoId);
        return res.status(201).json(record);
      } catch (error) {
        return handleError(error, res);
      }
    });

    for (const method of ['put', 'patch']) {
      router[method](`/${path}/:id`, ...writeAuth, async (req, res) => {
        if (!mongoose.isValidObjectId(req.params.id)) {
          return res.status(400).json({ error: 'El identificador no es válido.' });
        }
        if (!req.body || Array.isArray(req.body) || typeof req.body !== 'object') {
          return res.status(400).json({ error: 'El cuerpo debe ser un objeto JSON.' });
        }
        try {
          const filter = { _id: req.params.id };
          if (path === 'bookings' && req.currentUser.rol === 'guia') {
            filter.$or = [{ usuarioId: req.currentUser._id }, { guiaUsuarioId: req.currentUser._id }];
          } else if (path === 'custom_tour_requests') {
            if (req.currentUser.rol === 'guia') {
              filter.$or = [
                { guiaUsuarioId: req.currentUser._id },
                { guiaUsuarioId: null },
                { guiaUsuarioId: { $exists: false } },
              ];
            } else if (req.currentUser.rol !== 'admin') {
              filter.usuarioId = req.currentUser._id;
            }
          } else if (ownerField && req.currentUser.rol !== 'admin') {
            filter[ownerField] = req.currentUser._id;
          }
          const record = await model.findOne(filter);
          if (!record) return res.status(404).json({ error: 'Registro no encontrado.' });

          const updates = { ...req.body };
          delete updates._id;
          if (ownerField && path !== 'custom_tour_requests') delete updates[ownerField];
          delete updates.creadoEn;
          if (path === 'notifications' && req.currentUser.rol !== 'admin') {
            if (Object.keys(updates).some((key) => key !== 'leido') || typeof updates.leido !== 'boolean') {
              return res.status(403).json({ error: 'Solo puedes marcar tus notificaciones como leídas o no leídas.' });
            }
          }
          if (path === 'support_tickets' && req.currentUser.rol !== 'admin') {
            delete updates.estado;
            delete updates.respuesta;
          }
          if (path === 'reviews') sanitizeReview(updates);
          if (path === 'bookings' && req.currentUser.rol !== 'admin') {
            const isOwner = String(record.usuarioId) === String(req.currentUser._id);
            if (!isOwner) {
              // Guía asignado: solo puede confirmar o rechazar (cancelar) la reserva.
              if (Object.keys(updates).some((key) => key !== 'estado') || !['Confirmado', 'Cancelado'].includes(updates.estado)) {
                return res.status(403).json({ error: 'Como guía solo puedes confirmar o rechazar la reserva.' });
              }
            } else {
              // Turista: no puede confirmarse a sí mismo ni cambiar guía/tour/precio.
              if (['Pendiente', 'Confirmado'].includes(updates.estado)) {
                return res.status(403).json({ error: 'Solo puedes cancelar tu reserva; el guía es quien la confirma.' });
              }
              for (const key of ['guiaUsuarioId', 'tourId', 'precioTotal', 'tipo']) delete updates[key];
            }
          }
          const doubleError = normalizeDoubles(path, updates);
          if (doubleError) return res.status(400).json({ error: doubleError });
          const previousDestino = record.destinoId;
          const previousBookingStatus = path === 'bookings' ? record.estado : null;
          
          if (path === 'custom_tour_requests' && updates.estado === 'Aceptado' && !record.guiaUsuarioId && req.currentUser.rol === 'guia') {
            updates.guiaUsuarioId = req.currentUser._id;
          }
          
          record.set(updates);
          await record.save();
          if (path === 'bookings' && previousBookingStatus !== record.estado) {
            if (String(record.usuarioId) !== String(req.currentUser._id)) {
              await createUserNotification({
                userId: record.usuarioId,
                title: record.estado === 'Confirmado' ? '¡Reserva confirmada!' : 'Actualización de tu reserva',
                message: record.estado === 'Confirmado'
                  ? `El guía confirmó tu reserva "${record.titulo}".`
                  : `Tu reserva "${record.titulo}" ahora está: ${record.estado}.`,
                type: 'Reserva',
                actionLink: `/bookings/${record._id}`,
              });
            } else if (record.guiaUsuarioId && record.estado === 'Cancelado') {
              await createUserNotification({
                userId: record.guiaUsuarioId,
                title: 'Reserva cancelada',
                message: `El turista canceló la reserva "${record.titulo}".`,
                type: 'Reserva',
                actionLink: `/bookings/${record._id}`,
              });
            }
          }
          if (path === 'custom_tour_requests' && updates.estado && String(record.usuarioId) !== String(req.currentUser._id)) {
            await createUserNotification({
              userId: record.usuarioId,
              title: updates.estado === 'Aceptado' ? '¡Solicitud aceptada!' : `Solicitud de tour: ${updates.estado}`,
              message: `Tu solicitud de tour ahora está: ${updates.estado}.`,
              type: 'Reserva',
              actionLink: `/custom_tour_requests/${record._id}`,
            });
          }
          if (path === 'saved_places' && String(previousDestino) !== String(record.destinoId)) {
            await userCollection().updateOne(
              { _id: record.usuarioId },
              { $addToSet: { favoritos: record.destinoId } },
            );
            const previousStillSaved = await SavedPlace.exists({ usuarioId: record.usuarioId, destinoId: previousDestino });
            if (!previousStillSaved) {
              await userCollection().updateOne(
                { _id: record.usuarioId },
                { $pull: { favoritos: previousDestino } },
              );
            }
          }
          if (path === 'reviews') {
            await refreshDestinationRating(record.destinoId);
            if (String(previousDestino) !== String(record.destinoId)) await refreshDestinationRating(previousDestino);
          }
          return res.json(record);
        } catch (error) {
          return handleError(error, res);
        }
      });
    }

    router.delete(`/${path}/:id`, ...writeAuth, async (req, res) => {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ error: 'El identificador no es válido.' });
      }
      try {
        const filter = { _id: req.params.id };
        if (path === 'custom_tour_requests') {
          if (req.currentUser.rol !== 'admin') {
            filter.usuarioId = req.currentUser._id;
          }
        } else if (ownerField && req.currentUser.rol !== 'admin') {
          filter[ownerField] = req.currentUser._id;
        }
        const record = await model.findOneAndDelete(filter);
        if (!record) return res.status(404).json({ error: 'Registro no encontrado.' });
        if (path === 'saved_places') {
          const stillSaved = await SavedPlace.exists({ usuarioId: record.usuarioId, destinoId: record.destinoId });
          if (!stillSaved) {
            await userCollection().updateOne(
              { _id: record.usuarioId },
              { $pull: { favoritos: record.destinoId } },
            );
          }
        }
        if (path === 'reviews') await refreshDestinationRating(record.destinoId);
        return res.json({ message: 'Registro eliminado correctamente.' });
      } catch (error) {
        return handleError(error, res);
      }
    });
  }

  router.post('/forum_posts/:id/respuestas', authenticate, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'El identificador no es válido.' });
    }
    const comentario = req.body?.comentario?.trim();
    if (!comentario) return res.status(400).json({ error: 'El comentario es obligatorio.' });
    try {
      const post = await ForumPost.findById(req.params.id);
      if (!post) return res.status(404).json({ error: 'Publicación no encontrada.' });
      post.respuestas.push({ usuarioId: req.currentUser._id, comentario });
      await post.save();
      if (String(post.usuarioId) !== String(req.currentUser._id)) {
        await createUserNotification({
          userId: post.usuarioId,
          title: 'Respondieron a tu publicación',
          message: `Hay una nueva respuesta en "${post.titulo}".`,
          type: 'Foro',
          actionLink: `/forum_posts/${post._id}`,
        });
      }
      return res.status(201).json(post.respuestas.at(-1));
    } catch (error) {
      return handleError(error, res);
    }
  });

  router.delete('/forum_posts/:id/respuestas/:respuestaId', authenticate, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.respuestaId)) {
      return res.status(400).json({ error: 'El identificador no es válido.' });
    }
    try {
      const post = await ForumPost.findById(req.params.id);
      if (!post) return res.status(404).json({ error: 'Publicación no encontrada.' });
      const index = post.respuestas.findIndex((reply) => String(reply.respuestaId) === req.params.respuestaId);
      if (index < 0) return res.status(404).json({ error: 'Respuesta no encontrada.' });
      if (String(post.respuestas[index].usuarioId) !== String(req.currentUser._id) && req.currentUser.rol !== 'admin') {
        return res.status(403).json({ error: 'Solo puedes eliminar tus propias respuestas.' });
      }
      post.respuestas.splice(index, 1);
      await post.save();
      return res.json({ message: 'Respuesta eliminada correctamente.' });
    } catch (error) {
      return handleError(error, res);
    }
  });

  return router;
}

module.exports = createCrudRouter;