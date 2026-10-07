// Prueba end-to-end específica para las colecciones y flujos de Guías:
// - custom_tour_requests
// - guide_availability
// - guide_profiles
//
// Uso: node tests/guide.e2e.js
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');

const API = process.env.API || `http://localhost:${process.env.PORT || 5000}/api`;
let pass = 0;
let fail = 0;
const created = { users: [], requests: [], availabilities: [], profiles: [] };

function check(name, cond, extra = '') {
  if (cond) { pass++; console.log(`  ✔ ${name}`); }
  else { fail++; console.log(`  ✘ ${name} ${extra}`); }
}

async function call(method, url, body, token) {
  const res = await fetch(API + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* vacio */ }
  return { status: res.status, data };
}

async function newUser(tag, rol = 'turista') {
  const correo = `test_${tag}_${Date.now()}@prueba.local`;
  const r = await call('POST', '/auth/register', { nombre: `Prueba ${tag}`, correo, password: 'Clave123!' });
  created.users.push(correo);
  const token = r.data.token;
  const user = r.data.user;

  // Si rol != turista, actualizar en base de datos
  if (rol !== 'turista') {
    const db = mongoose.connection.db;
    await db.collection('users').updateOne(
      { _id: new mongoose.Types.ObjectId(user.id) },
      { $set: { rol } }
    );
  }
  return { ...r.data, correo, token, user };
}

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;

  console.log(`API: ${API}\n\n# Preparando usuarios de prueba: Turista y Guía`);
  const turista = await newUser('turista', 'turista');
  const guia = await newUser('guia', 'guia');

  check('turista registrado', !!turista.token && !!turista.user?.id);
  check('guia registrado', !!guia.token && !!guia.user?.id);

  console.log('\n# Perfil de Guía (guide_profiles)');
  // 1. Crear / Guardar perfil de guía
  const profilePayload = {
    licenciaTurismo: 'MITUR-RN-2026-99',
    biografia: 'Guía certificado especializado en senderismo y volcanes de El Salvador.',
    idiomas: ['Español', 'Inglés'],
    departamentosCobertura: ['Santa Ana', 'Sonsonate', 'Ahuachapán'],
    tarifaPorHora: 25.5,
    experienciaAnos: 6,
    disponible: true
  };

  const pSave = await call('PATCH', '/guide_profiles/me', profilePayload, guia.token);
  check('crear perfil de guía con BSON types (double y int32)', pSave.status === 200, JSON.stringify(pSave.data));
  if (pSave.data?._id) created.profiles.push(pSave.data._id);

  // 2. Obtener mi perfil como guía
  const pGet = await call('GET', '/guide_profiles/me', null, guia.token);
  check('consultar mi perfil como guía', pGet.status === 200 && pGet.data?.licenciaTurismo === 'MITUR-RN-2026-99');
  check('tarifaPorHora preservada', pGet.data?.tarifaPorHora === 25.5);
  check('experienciaAnos preservada', pGet.data?.experienciaAnos === 6);

  // 3. Modificar perfil
  const pUpdate = await call('PATCH', '/guide_profiles/me', { tarifaPorHora: 30, disponible: false }, guia.token);
  check('actualizar tarifa y estado en perfil', pUpdate.status === 200 && pUpdate.data?.tarifaPorHora === 30 && pUpdate.data?.disponible === false);

  console.log('\n# Disponibilidad de Guía (guide_availability)');
  // 1. Agregar fecha disponible
  const availPayload1 = {
    fecha: '2026-11-15',
    estado: 'Disponible',
    notas: 'Día completo disponible para rutas del volcán'
  };
  const a1 = await call('POST', '/guide_availability', availPayload1, guia.token);
  check('crear disponibilidad para guía', a1.status === 201 && a1.data?.estado === 'Disponible', JSON.stringify(a1.data));
  if (a1.data?._id) created.availabilities.push(a1.data._id);

  // 2. Agregar fecha bloqueada
  const availPayload2 = {
    fecha: '2026-11-20',
    estado: 'Bloqueado',
    notas: 'Mantenimiento de equipo'
  };
  const a2 = await call('POST', '/guide_availability', availPayload2, guia.token);
  check('crear fecha bloqueada', a2.status === 201 && a2.data?.estado === 'Bloqueado');
  if (a2.data?._id) created.availabilities.push(a2.data._id);

  // 3. Listar disponibilidad del guía
  const aList = await call('GET', '/guide_availability', null, guia.token);
  check('guia puede ver sus fechas agendadas', aList.status === 200 && aList.data.length >= 2);

  // 4. Turista no puede crear disponibilidad de guía
  const aBadTurista = await call('POST', '/guide_availability', { fecha: '2026-11-25', estado: 'Disponible' }, turista.token);
  check('turista no puede crear disponibilidad de guía (restringido)', aBadTurista.status === 403);

  console.log('\n# Solicitudes Personalizadas (custom_tour_requests)');
  // 1. Turista crea solicitud de tour personalizado
  const destList = await call('GET', '/destinations');
  const testDestId = destList.data?.[0]?._id || (new mongoose.Types.ObjectId()).toString();

  const reqPayload = {
    destinoId: testDestId,
    detallesRequerimiento: 'Queremos subir el Volcán de Santa Ana al amanecer con equipo fotográfico.',
    fechaPropuesta: '2026-11-15',
    cantidadPersonas: 4,
    presupuestoOfrecido: 120.00
  };
  const rCreate = await call('POST', '/custom_tour_requests', reqPayload, turista.token);
  check('turista solicita tour personalizado (validador int y double)', rCreate.status === 201 && rCreate.data?.estado === 'Pendiente', JSON.stringify(rCreate.data));
  const reqId = rCreate.data?._id;
  if (reqId) created.requests.push(reqId);

  // 2. Guía puede consultar solicitudes pendientes
  const rGuideList = await call('GET', '/custom_tour_requests', null, guia.token);
  check('guía ve solicitudes abiertas/pendientes', rGuideList.status === 200 && rGuideList.data.some(r => r._id === reqId));

  // 3. Guía acepta la solicitud (enviando 'Aceptada' que se normaliza al enum de Atlas 'Aceptado')
  const rAccept = await call('PATCH', `/custom_tour_requests/${reqId}`, { estado: 'Aceptada' }, guia.token);
  check('guía acepta solicitud personalizada (normaliza a Aceptado)', rAccept.status === 200 && rAccept.data?.estado === 'Aceptado', JSON.stringify(rAccept.data));
  check('solicitud asignada al guía que aceptó', rAccept.data?.guiaUsuarioId?.toString() === guia.user.id.toString());

  // 4. Turista ve la solicitud aceptada
  const rTouristList = await call('GET', '/custom_tour_requests', null, turista.token);
  const acceptedReq = rTouristList.data.find(r => r._id === reqId);
  check('turista ve el estado actualizado a Aceptado', acceptedReq && acceptedReq.estado === 'Aceptado');

  // 5. Guía marca solicitud como Completada
  const rComplete = await call('PATCH', `/custom_tour_requests/${reqId}`, { estado: 'Completada' }, guia.token);
  check('guía completa la solicitud (normaliza a Completado)', rComplete.status === 200 && rComplete.data?.estado === 'Completado');

  console.log('\n# Limpieza y Borrado');
  if (a1.data?._id) {
    const delAvail = await call('DELETE', `/guide_availability/${a1.data._id}`, null, guia.token);
    check('borrar disponibilidad', delAvail.status === 200);
  }
})()
  .catch((e) => {
    fail++;
    if (e?.code === 121) {
      console.error('Error inesperado: MongoServerError: Document failed validation (código 121)');
      console.error('Detalle del validador de Atlas:');
      console.error(JSON.stringify(e.errInfo, null, 2));
    } else {
      console.error('Error inesperado:', e);
    }
  })
  .finally(async () => {
    try {
      const db = mongoose.connection.db;
      if (db) {
        const users = await db.collection('users').find({ correo: { $in: created.users } }).toArray();
        const ids = users.map(u => u._id);
        await db.collection('custom_tour_requests').deleteMany({ usuarioId: { $in: ids } });
        await db.collection('guide_availability').deleteMany({ guiaUsuarioId: { $in: ids } });
        await db.collection('guide_profiles').deleteMany({ usuarioId: { $in: ids } });
        await db.collection('users').deleteMany({ correo: { $in: created.users } });
      }
    } catch (e) {
      console.error('Error al limpiar datos de prueba:', e.message);
    }
    await mongoose.disconnect();
    console.log(`\nResultado pruebas Guía: ${pass} OK, ${fail} fallos\n`);
    process.exit(fail ? 1 : 0);
  });
