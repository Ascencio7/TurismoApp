const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const {
  ForumPost,
  Booking,
  Itinerary,
  Review,
  Destination,
  SupportTicket,
} = require('../models/crud');

const resources = [
  { path: 'forum_posts', model: ForumPost, owner: true, privateRead: false },
  { path: 'bookings', model: Booking, owner: true, privateRead: true },
  { path: 'itineraries', model: Itinerary, owner: true, privateRead: true },
  { path: 'reviews', model: Review, owner: true, privateRead: false },
  { path: 'destinations', model: Destination, owner: false, privateRead: false },
  { path: 'support_tickets', model: SupportTicket, owner: true, privateRead: true },
];

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const csv = (value) => String(value).split(',').map((item) => item.trim()).filter(Boolean);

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

// Agrega el nombre del autor (users.nombreCompleto) a publicaciones, respuestas y reseñas.
async function attachAuthors(records) {
  const list = Array.isArray(records) ? records : [records];
  const ids = new Set();
  for (const record of list) {
    if (record.usuarioId) ids.add(String(record.usuarioId));
    for (const reply of record.respuestas || []) if (reply.usuarioId) ids.add(String(reply.usuarioId));
  }
  if (!ids.size || !mongoose.connection.db) return records;
  const users = await mongoose.connection.db.collection('users').find(
    { _id: { $in: [...ids].map((id) => new mongoose.Types.ObjectId(id)) } },
    { projection: { nombreCompleto: 1 } },
  ).toArray();
  const names = new Map(users.map((user) => [String(user._id), user.nombreCompleto]));
  for (const record of list) {
    record.autorNombre = names.get(String(record.usuarioId)) || 'Viajero';
    for (const reply of record.respuestas || []) reply.autorNombre = names.get(String(reply.usuarioId)) || 'Viajero';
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

const withAuthors = new Set(['forum_posts', 'reviews']);

function createCrudRouter(jwtSecret) {
  const router = express.Router();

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
    console.error('Error en CRUD:', error);
    return res.status(500).json({ error: 'Error interno al procesar la solicitud.' });
  }

  for (const resource of resources) {
    const { path, model, owner } = resource;
    const listAuth = resource.privateRead ? [authenticate] : [];
    const writeAuth = owner ? [authenticate] : [authenticate, authorizeDestinationWrites];

    router.get(`/${path}`, ...listAuth, async (req, res) => {
      try {
        const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 50, 1), 100);
        const filter = resource.privateRead ? { usuarioId: req.currentUser._id } : {};
        if (path === 'destinations') Object.assign(filter, destinationFilter(req.query));
        if (path === 'reviews' && req.query.destinoId) {
          if (!mongoose.isValidObjectId(req.query.destinoId)) return res.status(400).json({ error: 'El identificador no es válido.' });
          filter.destinoId = req.query.destinoId;
        }
        const nearby = path === 'destinations' && req.query.lat && req.query.lng;
        // Para "cerca de mí" se revisan todos los destinos y luego se limita por distancia.
        let records = await model.find(filter).sort({ creadoEn: -1, _id: -1 }).limit(nearby ? 0 : limit).lean();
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
        if (resource.privateRead) filter.usuarioId = req.currentUser._id;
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
        if (owner) input.usuarioId = req.currentUser._id;
        if (path === 'support_tickets') { delete input.estado; delete input.respuesta; }
        const record = await model.create(input);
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
          if (owner) filter.usuarioId = req.currentUser._id;
          const record = await model.findOne(filter);
          if (!record) return res.status(404).json({ error: 'Registro no encontrado.' });

          const updates = { ...req.body };
          delete updates._id;
          delete updates.usuarioId;
          delete updates.creadoEn;
          if (path === 'support_tickets' && req.currentUser.rol !== 'admin') {
            delete updates.estado;
            delete updates.respuesta;
          }
          const previousDestino = record.destinoId;
          record.set(updates);
          await record.save();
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
        if (owner) filter.usuarioId = req.currentUser._id;
        const record = await model.findOneAndDelete(filter);
        if (!record) return res.status(404).json({ error: 'Registro no encontrado.' });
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
      if (String(post.respuestas[index].usuarioId) !== String(req.currentUser._id)) {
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