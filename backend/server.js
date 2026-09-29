const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/turismo_sv'; // ES LA DIRECCION DE LA BASE DE DATOS
const JWT_SECRET = 'secreto_super_seguro_turismo';

mongoose.connect(MONGO_URI)
  .then(() => console.log('Conectado a MongoDB turismo_sv'))
  .catch(err => console.error('Error al conectar a MongoDB:', err));

// Esquema alineado exactamente con la colección "users" de MongoDB
const userSchema = new mongoose.Schema({
  uid: { type: String, required: true, unique: true },
  correo: { type: String, required: true, unique: true },
  nombreCompleto: { type: String, required: true },
  fotoPerfil: { type: String, default: "" },
  passwordHash: { type: String, required: true },
  rol: { type: String, enum: ['usuario', 'admin', 'guia'], default: 'usuario' },
  preferencias: {
    tiposDeViaje: { type: [String], default: [] },
    intereses: { type: [String], default: [] },
    categoriaPresupuesto: { type: String, enum: ['Económico', 'Moderado', 'Lujo'], default: 'Económico' }
  },
  creadoEn: { type: Date, default: Date.now }
}, { collection: 'users', versionKey: false });

const User = mongoose.model('User', userSchema);

// Endpoint POST /api/auth/register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { nombre, correo, password } = req.body;

    if (!nombre || !correo || !password) {
      return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    }

    const emailClean = correo.trim().toLowerCase();

    // Comprobar si ya existe el correo
    const existingUser = await User.findOne({ correo: emailClean });
    if (existingUser) {
      return res.status(400).json({ error: 'Ese correo ya está registrado.' });
    }

    // Generar Hash (Bcrypt genera hashes de 60 caracteres, cumpliendo minLength: 20)
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Generar UID único estilo Firebase / Auth
    const uid = 'usr_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

    const newUser = new User({
      uid,
      correo: emailClean,
      nombreCompleto: nombre.trim(),
      fotoPerfil: "",
      passwordHash,
      rol: 'usuario',
      preferencias: {
        tiposDeViaje: [],
        intereses: [],
        categoriaPresupuesto: 'Económico'
      },
      creadoEn: new Date()
    });

    await newUser.save();

    const token = jwt.sign({ uid: newUser.uid, correo: newUser.correo }, JWT_SECRET, { expiresIn: '7d' });

    return res.status(201).json({
      token,
      user: {
        uid: newUser.uid,
        name: newUser.nombreCompleto,
        email: newUser.correo,
        role: newUser.rol,
        prefs: newUser.preferencias
      }
    });

  } catch (error) {
    console.error('Error detallado en el registro:', error);
    return res.status(500).json({ error: 'Error al registrar: ' + error.message });
  }
});

// Endpoint POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { correo, password } = req.body;

    if (!correo || !password) {
      return res.status(400).json({ error: 'Ingresa correo y contraseña.' });
    }

    const emailClean = correo.trim().toLowerCase();
    const user = await User.findOne({ correo: emailClean });

    if (!user) {
      return res.status(400).json({ error: 'Correo o contraseña incorrectos.' });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(400).json({ error: 'Correo o contraseña incorrectos.' });
    }

    const token = jwt.sign({ uid: user.uid, correo: user.correo }, JWT_SECRET, { expiresIn: '7d' });

    return res.json({
      token,
      user: {
        uid: user.uid,
        name: user.nombreCompleto,
        email: user.correo,
        role: user.rol,
        prefs: user.preferencias
      }
    });
  } catch (error) {
    console.error('Error en login:', error);
    return res.status(500).json({ error: 'Error al iniciar sesión.' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Servidor corriendo en el puerto ${PORT}`));