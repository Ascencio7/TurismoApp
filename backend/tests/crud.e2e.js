// Prueba end-to-end del CRUD (crear, ver, cambiar, borrar) contra el servidor en marcha.
// Uso:  node tests/crud.e2e.js            (servidor en http://localhost:5000)
//       API=http://IP:5000/api node tests/crud.e2e.js
// Necesita la misma MONGO_URI del .env para promover un usuario de prueba a admin
// y limpia todo lo que crea al terminar.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');

const API = process.env.API || `http://localhost:${process.env.PORT || 5000}/api`;
let pass = 0;
let fail = 0;
const created = { users: [] };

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
  try { data = await res.json(); } catch { /* vacío */ }
  return { status: res.status, data };
}

async function newUser(tag, extra = {}) {
  const correo = `test_${tag}_${Date.now()}@prueba.local`;
  const r = await call('POST', '/auth/register', { nombre: `Prueba ${tag}`, correo, password: 'Clave123!', ...extra });
  created.users.push(correo);
  return { ...r.data, correo };
}

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;

  console.log(`API: ${API}\n\n# Autenticación`);
  const a = await newUser('a');
  const b = await newUser('b');
  check('registro devuelve token', !!a.token);
  check('registro devuelve id de Mongo', !!a.user?.id);
  await db.collection('users').updateOne(
  { correo: b.correo },
  { $set: { passwordHash: 'Clave123!' } },
  { bypassDocumentValidation: true }
);
  const legacyLogin = await call('POST', '/auth/login', { correo: b.correo, password: 'Clave123!' });
  const migratedUser = await db.collection('users').findOne({ correo: b.correo });
  check('login migra passwordHash en texto a bcrypt', legacyLogin.status === 200 && /^\$2[aby]\$/.test(migratedUser?.passwordHash));
  await db.collection('users').updateOne(
  { correo: b.correo },
  { $set: { password: 'ClaveAlterna123!' }, $unset: { passwordHash: '' } },
  { bypassDocumentValidation: true }
);
  const legacyFieldLogin = await call('POST', '/auth/login', { correo: b.correo, password: 'ClaveAlterna123!' });
  const migratedLegacyField = await db.collection('users').findOne({ correo: b.correo });
  check('login migra el campo password a passwordHash', legacyFieldLogin.status === 200 && /^\$2[aby]\$/.test(migratedLegacyField?.passwordHash) && !migratedLegacyField.password);
  const login = await call('POST', '/auth/login', { correo: a.correo, password: 'Clave123!' });
  check('login correcto', login.status === 200 && !!login.data.token);
  const badLogin = await call('POST', '/auth/login', { correo: a.correo, password: 'mala' });
  check('login con clave mala → 400', badLogin.status === 400);
const ta = a.token;

// Tras las migraciones de hash, la contraseña vigente de b es 'ClaveAlterna123!'.
// Obtenemos un token fresco para que PATCH /auth/password valide contra el hash actual.
const refreshedLogin = await call('POST', '/auth/login', { correo: b.correo, password: 'ClaveAlterna123!' });
const tb = refreshedLogin.data?.token || b.token;

const shortPass = await call('POST', '/auth/register', { nombre: 'x', correo: `x${Date.now()}@prueba.local`, password: '123' });
check('contraseña corta → 400', shortPass.status === 400);

const unauthPassword = await call('PATCH', '/auth/password', { currentPassword: 'ClaveAlterna123!', newPassword: 'ClaveNueva123!' });
check('cambiar contraseña sin sesión → 401', unauthPassword.status === 401);

const wrongCurrent = await call('PATCH', '/auth/password', { currentPassword: 'incorrecta', newPassword: 'ClaveNueva123!' }, tb);
check('cambiar contraseña con clave actual incorrecta → 400', wrongCurrent.status === 400, JSON.stringify(wrongCurrent.data));

const shortNew = await call('PATCH', '/auth/password', { currentPassword: 'ClaveAlterna123!', newPassword: '123' }, tb);
check('nueva contraseña corta → 400', shortNew.status === 400, JSON.stringify(shortNew.data));

const changedPassword = await call('PATCH', '/auth/password', { currentPassword: 'ClaveAlterna123!', newPassword: 'ClaveNueva123!' }, tb);
check('cambiar contraseña autenticado', changedPassword.status === 200, JSON.stringify(changedPassword.data));

const oldPasswordLogin = await call('POST', '/auth/login', { correo: b.correo, password: 'ClaveAlterna123!' });
const newPasswordLogin = await call('POST', '/auth/login', { correo: b.correo, password: 'ClaveNueva123!' });
check('la contraseña anterior deja de funcionar', oldPasswordLogin.status === 400);
check('la nueva contraseña permite iniciar sesión', newPasswordLogin.status === 200 && !!newPasswordLogin.data.token);
  const g = await newUser('guia', { rol: 'guia', preferencias: { categoriaPresupuesto: 'Lujo', intereses: ['Playas'] } });
  check('registro como guía guarda rol y preferencias', g.user?.role === 'guia' && g.user?.prefs?.categoriaPresupuesto === 'Lujo' && g.user?.prefs?.intereses?.[0] === 'Playas');
  const hacker = await newUser('admin', { rol: 'admin' });
  check('no se puede registrar como admin', hacker.user?.role === 'usuario');

  console.log('\n# Perfil (preferencias y favoritos)');
  const me = await call('GET', '/auth/me', null, tb);
  check('GET /auth/me', me.status === 200 && me.data.email === b.correo && !me.data.passwordHash);
  const mePrefs = await call('PATCH', '/auth/me', { preferencias: { tiposDeViaje: ['Aventura'], categoriaPresupuesto: 'Moderado' } }, tb);
  check('guardar preferencias', mePrefs.status === 200 && mePrefs.data.prefs.tiposDeViaje[0] === 'Aventura' && mePrefs.data.prefs.categoriaPresupuesto === 'Moderado');
  const meBad = await call('PATCH', '/auth/me', { favoritos: ['d1'] }, tb);
  check('favorito con id inválido → 400', meBad.status === 400);

  console.log('\n# Destinos (admin)');
  const denied = await call('POST', '/destinations', { nombre: 'X' }, ta);
  check('usuario normal no puede crear destinos → 403', denied.status === 403);
  check('usuario normal no puede listar cuentas de administración → 403', (await call('GET', '/admin/users', null, ta)).status === 403);
  await db.collection('users').updateOne(
  { correo: a.correo },
  { $set: { rol: 'admin' } },
  { bypassDocumentValidation: true }
);
  const adminUsers = await call('GET', '/admin/users', null, ta);
  check('admin lista usuarios sin exponer contraseñas', adminUsers.status === 200 && adminUsers.data.some((u) => u.correo === b.correo) && adminUsers.data.every((u) => !u.passwordHash && !u.password));
  const adminCreatedEmail = `admin_creado_${Date.now()}@prueba.local`;
  created.users.push(adminCreatedEmail);
  const adminCreated = await call('POST', '/admin/users', {
    nombreCompleto: 'Cuenta creada por admin',
    correo: adminCreatedEmail,
    password: 'ClaveAdmin123!',
    rol: 'guia',
  }, ta);
  const adminCreatedLogin = await call('POST', '/auth/login', { correo: adminCreatedEmail, password: 'ClaveAdmin123!' });
  check('admin crea cuenta con contraseña cifrada y rol', adminCreated.status === 201 && adminCreated.data.rol === 'guia' && !adminCreated.data.passwordHash && adminCreatedLogin.status === 200);
  check('admin no crea cuenta con contraseña corta', (await call('POST', '/admin/users', { nombreCompleto: 'Cuenta', correo: `corta_${Date.now()}@prueba.local`, password: '123' }, ta)).status === 400);
  check('admin no crea cuenta con correo duplicado', (await call('POST', '/admin/users', { nombreCompleto: 'Cuenta', correo: b.correo, password: 'Clave123!' }, ta)).status === 409);
  check('admin no puede eliminar su propia cuenta', (await call('DELETE', `/admin/users/${a.user.id}`, null, ta)).status === 400);
  const deleteOtherUser = await call('DELETE', `/admin/users/${hacker.user.id}`, null, ta);
  check('admin puede eliminar otra cuenta', deleteOtherUser.status === 200);
  check('guía no puede subir foto de perfil como admin', (await call('POST', `/admin/users/${b.user.id}/photo`, null, g.token)).status === 403);
  const roleUpdate = await call('PATCH', `/admin/users/${b.user.id}`, { rol: 'guia' }, ta);
  check('admin cambia rol de usuario', roleUpdate.status === 200 && roleUpdate.data.rol === 'guia');
  await call('PATCH', `/admin/users/${b.user.id}`, { rol: 'usuario' }, ta);
  const destBody = {
    nombre: 'Destino Prueba', descripcion: 'Creado por la prueba', pais: 'El Salvador', ciudad: 'Prueba City',
    tipoViaje: ['Aventura'], intereses: ['Playas'],
    ubicacion: { type: 'Point', coordinates: [-89.3826, 13.4924] }, promedioCalificacion: 4.5,
    presupuesto: 'Económico',
    alojamientos: [{ nombre: 'Hostal Prueba', precio: 25 }],
    actividades: [{ nombre: 'Surf', precio: 30 }],
  };
  const dc = await call('POST', '/destinations', destBody, ta);
  check('crear destino → 201', dc.status === 201, JSON.stringify(dc.data));
  const destId = dc.data?._id;
  created.destId = destId;
  check('guía no puede subir fotos al panel admin', (await call('POST', `/admin/destinations/${destId}/photos`, null, g.token)).status === 403);
  check('guarda presupuesto/alojamientos/actividades', dc.data?.presupuesto === 'Económico' && dc.data?.alojamientos?.length === 1 && dc.data?.actividades?.length === 1);
  const invalid = await call('POST', '/destinations', { nombre: 'Sin datos' }, ta);
  check('destino inválido → 400 con details', invalid.status === 400 && !!invalid.data?.details);
  const dl = await call('GET', '/destinations');
  check('listar destinos (público)', dl.status === 200 && dl.data.some((d) => d._id === destId));
  const dg = await call('GET', `/destinations/${destId}`);
  check('ver destino por id', dg.status === 200 && dg.data.nombre === 'Destino Prueba');
  const du = await call('PATCH', `/destinations/${destId}`, { descripcion: 'Editado' }, ta);
  check('editar destino', du.status === 200 && du.data.descripcion === 'Editado');
  const gPhoto = await call('PATCH', `/destinations/${destId}`, { imagenes: ['https://example.com/foto.jpg'] }, g.token);
  check('guía agrega foto al destino', gPhoto.status === 200 && gPhoto.data.imagenes[0] === 'https://example.com/foto.jpg');
  const fav = await call('PATCH', '/auth/me', { favoritos: [destId, destId] }, tb);
  check('guardar favorito (sin duplicados)', fav.status === 200 && fav.data.favorites.length === 1 && fav.data.favorites[0] === destId);
  const favLogin = await call('POST', '/auth/login', { correo: b.correo, password: 'ClaveNueva123!' });
check(
  'login devuelve favoritos y preferencias guardados',
  favLogin.status === 200
    && favLogin.data?.user?.favorites?.[0] === destId
    && favLogin.data?.user?.prefs?.categoriaPresupuesto === 'Moderado',
  JSON.stringify(favLogin.data)
);
  check('login devuelve favoritos y preferencias guardados', favLogin.data.user.favorites[0] === destId && favLogin.data.user.prefs.categoriaPresupuesto === 'Moderado');
  const fCity = await call('GET', '/destinations?ciudad=prueba');
  check('filtro ?ciudad=', fCity.status === 200 && fCity.data.some((d) => d._id === destId));
  const fType = await call('GET', '/destinations?tipoViaje=Relax');
  check('filtro ?tipoViaje= excluye', fType.status === 200 && !fType.data.some((d) => d._id === destId));
  const fRating = await call('GET', '/destinations?minCalificacion=4&presupuesto=Económico');
  check('filtro ?minCalificacion=&presupuesto=', fRating.status === 200 && fRating.data.some((d) => d._id === destId));
  const near = await call('GET', '/destinations?lat=13.49&lng=-89.38&km=5');
  const far = await call('GET', '/destinations?lat=13.0&lng=-88.0&km=5');
  check('cercanos ?lat&lng&km incluye', near.status === 200 && near.data.some((d) => d._id === destId), JSON.stringify(near.data).slice(0, 200));
  check('cercanos ?lat&lng&km excluye lejanos', far.status === 200 && !far.data.some((d) => d._id === destId));
  const badId = await call('GET', '/destinations/123');
  check('id inválido → 400', badId.status === 400);

  console.log('\n# Foro');
  const pc = await call('POST', '/forum_posts', { titulo: 'Hola', contenido: 'Primer post', categoria: 'Consejos' }, tb);
  check('crear publicación', pc.status === 201, JSON.stringify(pc.data));
  const postId = pc.data?._id;
  const noAuth = await call('POST', '/forum_posts', { titulo: 'x', contenido: 'x', categoria: 'Consejos' });
  check('crear sin sesión → 401', noAuth.status === 401);
  const pl = await call('GET', '/forum_posts');
  check('listar publicaciones con nombre de autor', pl.status === 200 && pl.data.find((p) => p._id === postId)?.autorNombre === 'Prueba b');
  const pu = await call('PATCH', `/forum_posts/${postId}`, { contenido: 'Editado' }, tb);
  check('autor edita publicación', pu.status === 200 && pu.data.contenido === 'Editado');
  const puOther = await call('PATCH', `/forum_posts/${postId}`, { contenido: 'Hack' }, g.token);
  check('otro usuario no puede editar → 404', puOther.status === 404);
  const rp = await call('POST', `/forum_posts/${postId}/respuestas`, { comentario: 'Buena idea' }, g.token);
  check('responder publicación', rp.status === 201 && !!rp.data.respuestaId);
  const rdOther = await call('DELETE', `/forum_posts/${postId}/respuestas/${rp.data.respuestaId}`, null, tb);
  check('otro no borra respuesta ajena → 403', rdOther.status === 403);
  const rd = await call('DELETE', `/forum_posts/${postId}/respuestas/${rp.data.respuestaId}`, null, g.token);
  check('autor borra su respuesta', rd.status === 200);

  console.log('\n# Reseñas');
  const rc = await call('POST', '/reviews', {
    destinoId: destId, calificacion: 5, comentario: 'Excelente', tipoViajero: 'Pareja',
    temporada: 'Temporada Alta', tipoPresupuesto: 'Económico', pros: ['Playa'], contras: [],
  }, tb);
  check('crear reseña', rc.status === 201, JSON.stringify(rc.data));
  const revId = rc.data?._id;
  const rBad = await call('POST', '/reviews', { destinoId: destId, calificacion: 7, tipoViajero: 'Pareja', tipoPresupuesto: 'Económico' }, tb);
  check('calificación 7 → 400', rBad.status === 400);
  const rBadDest = await call('POST', '/reviews', { destinoId: 'd1', calificacion: 4, tipoViajero: 'Pareja', tipoPresupuesto: 'Económico' }, tb);
  check('destinoId inválido → 400', rBadDest.status === 400);
  const ru = await call('PATCH', `/reviews/${revId}`, { calificacion: 4 }, tb);
  check('editar reseña', ru.status === 200 && ru.data.calificacion === 4);
  const dAfter = await call('GET', `/destinations/${destId}`);
  check('promedio del destino se recalcula', dAfter.data?.promedioCalificacion === 4 && dAfter.data?.cantidadCalificaciones === 1, JSON.stringify(dAfter.data));

  console.log('\n# Itinerarios (privados)');
  const now = new Date().toISOString();
  const ic = await call('POST', '/itineraries', { titulo: 'Mi viaje', fechaInicio: now, fechaFin: now, dias: [{ numeroDia: 1, actividades: [] }] }, tb);
  check('crear itinerario', ic.status === 201, JSON.stringify(ic.data));
  const itId = ic.data?._id;
  const iu = await call('PATCH', `/itineraries/${itId}`, { dias: [{ numeroDia: 1, actividades: [{ destinoId: destId }] }, { numeroDia: 2, actividades: [] }] }, tb);
  check('agregar destino y día', iu.status === 200 && iu.data.dias.length === 2 && iu.data.dias[0].actividades.length === 1);
  const iOther = await call('GET', `/itineraries/${itId}`, null, g.token);
  check('otro usuario no lo ve → 404', iOther.status === 404);
  const iPub = await call('GET', '/itineraries');
  check('listar sin sesión → 401', iPub.status === 401);
console.log('\n# Notificaciones');
const nc = await call('POST', '/notifications', {
  usuarioId: b.user.id,
  titulo: 'Prueba',
  mensaje: 'Mensaje de prueba',
  tipo: 'Sistema',
}, ta); // idealmente admin o el propio usuario
check('crear notificación', nc.status === 201);
const nl = await call('GET', '/notifications', null, tb);
check('listar mis notificaciones', nl.status === 200 && nl.data.some((n) => n._id === nc.data._id));
const nr = await call('PATCH', `/notifications/${nc.data._id}`, { leido: true }, tb);
check('marcar como leída', nr.status === 200 && nr.data.leido === true);
const nd = await call('DELETE', `/notifications/${nc.data._id}`, null, tb);
check('borrar notificación', nd.status === 200);
  console.log('\n# Reservas (privadas)');
  const bc = await call('POST', '/bookings', { destinoId: destId, tipo: 'Alojamiento', titulo: 'Hostal Prueba', fechaInicio: now, precioTotal: 25, estado: 'Pendiente' }, tb);
  check('crear reserva', bc.status === 201, JSON.stringify(bc.data));
  const bId = bc.data?._id;
  const bl = await call('GET', '/bookings', null, tb);
  check('listar mis reservas', bl.status === 200 && bl.data.some((x) => x._id === bId));
  const blOther = await call('GET', '/bookings', null, g.token);
  check('otro usuario no ve mis reservas', blOther.status === 200 && !blOther.data.some((x) => x._id === bId));
  const blAdmin = await call('GET', '/bookings', null, ta);
  check('admin consulta reservas de todas las cuentas', blAdmin.status === 200 && blAdmin.data.some((x) => x._id === bId));
  const buAdmin = await call('PATCH', `/bookings/${bId}`, { estado: 'Confirmado' }, ta);
  check('admin edita reserva de otra cuenta', buAdmin.status === 200 && buAdmin.data.estado === 'Confirmado');
  const bu = await call('PATCH', `/bookings/${bId}`, { estado: 'Cancelado' }, tb);
  check('cancelar reserva', bu.status === 200 && bu.data.estado === 'Cancelado');
  const bBad = await call('PATCH', `/bookings/${bId}`, { estado: 'Rarísimo' }, tb);
  check('estado inválido → 400', bBad.status === 400);

  console.log('\n# Soporte');
  const tc = await call('POST', '/support_tickets', { asunto: 'Ayuda', mensaje: 'No puedo reservar', estado: 'Respondido' }, tb);
  check('crear consulta (estado inicial Enviado)', tc.status === 201 && tc.data.estado === 'Enviado', JSON.stringify(tc.data));
  const tl = await call('GET', '/support_tickets', null, tb);
  check('listar mis consultas', tl.status === 200 && tl.data.some((t) => t._id === tc.data._id));
  const tlOther = await call('GET', '/support_tickets', null, g.token);
  check('otro usuario no ve mis consultas', !tlOther.data.some((t) => t._id === tc.data._id));
  const tSelf = await call('PATCH', `/support_tickets/${tc.data._id}`, { estado: 'Respondido' }, tb);
  check('usuario no puede marcarla como respondida', tSelf.status === 200 && tSelf.data.estado === 'Enviado');
  check('borrar consulta', (await call('DELETE', `/support_tickets/${tc.data._id}`, null, tb)).status === 200);

  console.log('\n# Borrado');
  check('borrar reserva', (await call('DELETE', `/bookings/${bId}`, null, tb)).status === 200);
  check('borrar itinerario', (await call('DELETE', `/itineraries/${itId}`, null, tb)).status === 200);
  check('otro no borra reseña ajena → 404', (await call('DELETE', `/reviews/${revId}`, null, g.token)).status === 404);
  check('borrar reseña', (await call('DELETE', `/reviews/${revId}`, null, tb)).status === 200);
  const dAfterDel = await call('GET', `/destinations/${destId}`);
  check('promedio vuelve a 0 sin reseñas', dAfterDel.data?.cantidadCalificaciones === 0);
  check('borrar publicación', (await call('DELETE', `/forum_posts/${postId}`, null, tb)).status === 200);
  check('ya no existe → 404', (await call('GET', `/forum_posts/${postId}`)).status === 404);
  check('borrar destino', (await call('DELETE', `/destinations/${destId}`, null, ta)).status === 200);
  created.destId = null;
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
        if (created.destId) await db.collection('destinations').deleteOne({ _id: new mongoose.Types.ObjectId(created.destId) });
        const users = await db.collection('users').find({ correo: { $in: created.users } }).toArray();
        const ids = users.map((u) => u._id);
        for (const c of ['forum_posts', 'reviews', 'itineraries', 'bookings', 'support_tickets']) await db.collection(c).deleteMany({ usuarioId: { $in: ids } });
        await db.collection('users').deleteMany({ correo: { $in: created.users } });
      }
    } catch (e) { console.error('No se pudo limpiar:', e.message); }
    await mongoose.disconnect();
    console.log(`\nResultado: ${pass} OK, ${fail} fallos`);
    process.exit(fail ? 1 : 0);
  });
