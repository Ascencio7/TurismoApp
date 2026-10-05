// Algunos routers/DNS en Windows no resuelven registros SRV (mongodb+srv://) → error querySrv ECONNREFUSED.
// Usar DNS públicos lo evita.
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

const path = require('path');
const os = require('os');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const frontendDirectory = path.resolve(__dirname, '..', 'mobile', 'dist');
const uploadsDirectory = path.resolve(process.env.PHOTO_UPLOAD_DIR || path.join(__dirname, 'uploads'));
const temporaryUploadsDirectory = path.join(os.tmpdir(), 'turismoapp-uploads');

const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const createCrudRouter = require('./routes/crud');

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
app.use(cors());
const uploadStaticOptions = { fallthrough: true, dotfiles: 'deny' };
app.use('/uploads', express.static(uploadsDirectory, uploadStaticOptions));
if (temporaryUploadsDirectory !== uploadsDirectory) {
  app.use('/uploads', express.static(temporaryUploadsDirectory, uploadStaticOptions));
}

// Se remueve el fallback local para asegurar conexión exclusiva con Atlas
const MONGO_URI = process.env.MONGO_URI;
const JWT_SECRET = process.env.JWT_SECRET || 'secreto_super_seguro_turismo';

if (!MONGO_URI) {
  console.error('ERROR CRÍTICO: No se encontró MONGO_URI en el archivo .env');
  process.exit(1);
}

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log(`Conectado exitosamente a MongoDB en: ${MONGO_URI.includes('mongodb+srv') ? 'Atlas (Nube)' : 'Local'}`);
  })
  .catch(err => console.error('Error al conectar a MongoDB:', err));

// Esquema alineado con la colección "users"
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
  favoritos: { type: [mongoose.Schema.Types.ObjectId], default: [] },
  creadoEn: { type: Date, default: Date.now }
}, { collection: 'users', versionKey: false });

const User = mongoose.model('User', userSchema);

const PRESUPUESTOS = ['Económico', 'Moderado', 'Lujo'];
const cleanList = (value) => (Array.isArray(value) ? value.map(String).map((v) => v.trim()).filter(Boolean).slice(0, 30) : []);
const isBcryptHash = (value) => typeof value === 'string' && /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(value);
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const verifyPassword = (candidate, storedValue) => (
  isBcryptHash(storedValue)
    ? bcrypt.compare(candidate, storedValue)
    : Promise.resolve(candidate === storedValue)
);

// Lo que la app recibe del usuario (nunca el passwordHash)
const userPayload = (user) => ({
  id: String(user._id),
  uid: user.uid,
  name: user.nombreCompleto,
  email: user.correo,
  role: user.rol,
  photo: user.fotoPerfil || '',
  prefs: user.preferencias,
  favorites: (user.favoritos || []).map(String),
});

// Middleware: valida el token y carga el usuario en req.user
async function requireUser(req, res, next) {
  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Se requiere iniciar sesión.' });
  try {
    const { uid } = jwt.verify(token, JWT_SECRET);
    const user = await User.findOne({ uid });
    if (!user) return res.status(401).json({ error: 'La sesión no es válida.' });
    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'La sesión no es válida o expiró.' });
  }
}

// Middleware para monitorear peticiones entrantes
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);
  next();
});

// Endpoint POST /api/auth/register
app.post('/api/auth/register', async (req, res) => {
  console.log('Procesando petición en /api/auth/register');
  try {
    const { nombre, correo, password, rol, preferencias } = req.body;

    if (!nombre || !correo || !password) {
      return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(correo).trim())) {
      return res.status(400).json({ error: 'El correo no es válido.' });
    }

    const emailClean = correo.trim().toLowerCase();

    // Comprobar si ya existe el correo
    const existingUser = await User.findOne({ correo: emailClean });
    if (existingUser) {
      console.log(`Intento de registro duplicado para: ${emailClean}`);
      return res.status(400).json({ error: 'Ese correo ya está registrado.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const uid = 'usr_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

    const newUser = new User({
      uid,
      correo: emailClean,
      nombreCompleto: nombre.trim(),
      fotoPerfil: "",
      passwordHash,
      // Desde la app solo se puede elegir Turista o Guía; admin se asigna en Atlas.
      rol: rol === 'guia' ? 'guia' : 'usuario',
      preferencias: {
        tiposDeViaje: cleanList(preferencias?.tiposDeViaje),
        intereses: cleanList(preferencias?.intereses),
        categoriaPresupuesto: PRESUPUESTOS.includes(preferencias?.categoriaPresupuesto) ? preferencias.categoriaPresupuesto : 'Económico'
      },
      creadoEn: new Date()
    });

    await newUser.save();
    console.log(`Usuario guardado con éxito en Atlas: ${emailClean} (UID: ${uid})`);

    const token = jwt.sign({ uid: newUser.uid, correo: newUser.correo }, JWT_SECRET, { expiresIn: '7d' });

    return res.status(201).json({
      token,
      user: userPayload(newUser)
    });

  } catch (error) {
    console.error('Error en el registro:', error);
    return res.status(500).json({ error: 'Error al registrar: ' + error.message });
  }
});

// Endpoint POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  console.log('Procesando petición en /api/auth/login');
  try {
    const { correo, password } = req.body;

    if (typeof correo !== 'string' || typeof password !== 'string' || !correo || !password) {
      return res.status(400).json({ error: 'Ingresa correo y contraseña.' });
    }

    const emailClean = correo.trim().toLowerCase();
    const users = User.collection;
    const user = await users.findOne({ correo: emailClean })
      || await users.findOne({ correo: { $regex: `^${escapeRegex(emailClean)}$`, $options: 'i' } });

    if (!user) {
      return res.status(400).json({ error: 'Correo o contraseña incorrectos.' });
    }

    const storedPassword = user.passwordHash ?? user.password;
    const validPassword = await verifyPassword(password, storedPassword);
    if (!validPassword) {
      return res.status(400).json({ error: 'Correo o contraseña incorrectos.' });
    }

    // Migra contraseñas en texto o guardadas en el campo legado "password".
    if (!isBcryptHash(storedPassword) || !user.passwordHash) {
      const passwordHash = await bcrypt.hash(password, 10);
      await users.updateOne(
        { _id: user._id },
        { $set: { passwordHash }, $unset: { password: '' } }
      );
      user.passwordHash = passwordHash;
      delete user.password;
    }

    const token = jwt.sign({ uid: user.uid, correo: user.correo }, JWT_SECRET, { expiresIn: '7d' });

    console.log('Sesión iniciada con éxito.');
    return res.json({
      token,
      user: userPayload(User.hydrate(user))
    });
  } catch (error) {
    console.error('Error en login:', error);
    return res.status(500).json({ error: 'Error al iniciar sesión.' });
  }
});

// Cambia la contraseña de la sesión actual después de verificar la contraseña vigente.
app.patch('/api/auth/password', requireUser, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || !currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Ingresa tu contraseña actual y la nueva.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
    }

    const validPassword = await verifyPassword(currentPassword, req.user.passwordHash);
    if (!validPassword) {
      return res.status(400).json({ error: 'La contraseña actual es incorrecta.' });
    }

    req.user.passwordHash = await bcrypt.hash(newPassword, 10);
    await req.user.save();
    return res.json({ message: 'La contraseña se actualizó correctamente.' });
  } catch (error) {
    console.error('Error al cambiar contraseña:', error);
    return res.status(500).json({ error: 'No se pudo actualizar la contraseña.' });
  }
});

// Usuario de la sesión actual
app.get('/api/auth/me', requireUser, (req, res) => res.json(userPayload(req.user)));

// Actualiza nombre, preferencias y/o favoritos del usuario de la sesión
// Body (todo opcional): { nombre, preferencias: { tiposDeViaje, intereses, categoriaPresupuesto }, favoritos: [destinoId] }
app.patch('/api/auth/me', requireUser, async (req, res) => {
  try {
    const { nombre, preferencias, favoritos } = req.body || {};
    const user = req.user;
    if (typeof nombre === 'string' && nombre.trim()) user.nombreCompleto = nombre.trim();
    if (preferencias && typeof preferencias === 'object') {
      if (preferencias.tiposDeViaje !== undefined) user.preferencias.tiposDeViaje = cleanList(preferencias.tiposDeViaje);
      if (preferencias.intereses !== undefined) user.preferencias.intereses = cleanList(preferencias.intereses);
      if (preferencias.categoriaPresupuesto !== undefined) {
        if (!PRESUPUESTOS.includes(preferencias.categoriaPresupuesto)) {
          return res.status(400).json({ error: 'categoriaPresupuesto debe ser Económico, Moderado o Lujo.' });
        }
        user.preferencias.categoriaPresupuesto = preferencias.categoriaPresupuesto;
      }
    }
    if (favoritos !== undefined) {
  if (!Array.isArray(favoritos) || !favoritos.every((id) => mongoose.isValidObjectId(id))) {
    return res.status(400).json({ error: 'favoritos debe ser una lista de ids de destinos.' });
  }
  user.favoritos = [...new Set(favoritos.map(String))].slice(0, 200);
}
    await user.save();
    return res.json(userPayload(user));
  } catch (error) {
    console.error('Error al actualizar usuario:', error);
    if (error.code === 121) return res.status(400).json({ error: 'Atlas rechazó los datos: no cumplen el esquema de la colección users.' });
    return res.status(500).json({ error: 'No se pudo guardar el perfil.' });
  }
});

app.use('/api', createCrudRouter(JWT_SECRET, uploadsDirectory, temporaryUploadsDirectory));

app.use(express.static(frontendDirectory));
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
    return next();
  }
  return res.sendFile(path.join(frontendDirectory, 'index.html'), (error) => {
    if (error) next(error);
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Servidor corriendo en el puerto ${PORT}`));