const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const {
  ForumPost,
  Booking,
  Itinerary,
  Review,
  Destination,
} = require('../models/crud');

const resources = [
  { path: 'forum_posts', model: ForumPost, owner: true, privateRead: false },
  { path: 'bookings', model: Booking, owner: true, privateRead: true },
  { path: 'itineraries', model: Itinerary, owner: true, privateRead: true },
  { path: 'reviews', model: Review, owner: true, privateRead: false },
  { path: 'destinations', model: Destination, owner: false, privateRead: false },
];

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
        const records = await model.find(filter).sort({ creadoEn: -1, _id: -1 }).limit(limit).lean();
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
        const record = await model.create(input);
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
          record.set(updates);
          await record.save();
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