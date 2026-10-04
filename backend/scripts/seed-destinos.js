// Completa los destinos de Atlas con datos reales para la app.
//   npm run seed           → actualiza/inserta
//   npm run seed -- --dry  → solo muestra qué haría, sin escribir
//
// - Si el destino ya existe (se busca por nombre), SOLO agrega presupuesto, alojamientos,
//   actividades e intereses/tipos que falten. No borra ni cambia descripción, fotos ni calificaciones.
// - Si no existe, lo crea completo.
// Los precios son de referencia (USD, 2026) para la demo; ajústenlos si tienen datos mejores.
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const { Destination } = require('../models/crud');

const DRY = process.argv.some((arg) => arg === '--dry' || arg === '--dry-run')
  || process.env.npm_config_dry_run === 'true';
const point = (lat, lon) => ({ type: 'Point', coordinates: [lon, lat] });
const o = (nombre, precio) => ({ nombre, precio });

const DESTINOS = [
  {
    buscar: /tunco/i, nombre: 'Playa El Tunco', ciudad: 'Tamanique, La Libertad', ubicacion: point(13.4924, -89.3826),
    descripcion: 'Playa famosa por sus olas para surf, atardeceres frente a la roca y ambiente nocturno relajado.',
    tipoViaje: ['Aventura', 'Relax'], intereses: ['Playas', 'Surf'], presupuesto: 'Económico',
    alojamientos: [o('Hostal frente a la playa', 20), o('Hotel boutique con piscina', 75)],
    actividades: [o('Clase de surf (2 h)', 30), o('Renta de tabla por día', 15)],
  },
  {
    buscar: /zonte/i, nombre: 'Playa El Zonte', ciudad: 'Chiltiupán, La Libertad', ubicacion: point(13.4949, -89.443),
    descripcion: 'Bahía tranquila de Surf City, conocida por usar bitcoin en el comercio local y por su ambiente bohemio.',
    tipoViaje: ['Relax', 'Aventura'], intereses: ['Playas', 'Surf'], presupuesto: 'Moderado',
    alojamientos: [o('Hostal con vista al mar', 30), o('Eco-lodge en la colina', 90)],
    actividades: [o('Clase de surf para principiantes', 35), o('Yoga al atardecer', 10)],
  },
  {
    buscar: /ruta de las flores|juay/i, nombre: 'Ruta de las Flores', ciudad: 'Juayúa, Sonsonate', ubicacion: point(13.8411, -89.7456),
    descripcion: 'Recorrido por pueblos coloridos (Nahuizalco, Juayúa, Apaneca, Ataco), cafetales y la feria gastronómica de fin de semana.',
    tipoViaje: ['Cultural', 'Gastronómico'], intereses: ['Montañas', 'Pueblos', 'Café'], presupuesto: 'Económico',
    alojamientos: [o('Casa de huéspedes en Juayúa', 30), o('Hotel de montaña en Apaneca', 70)],
    actividades: [o('Tour del café en finca', 20), o('Ruta de las 7 cascadas', 25), o('Feria gastronómica', 10)],
  },
  {
    buscar: /suchitoto/i, nombre: 'Suchitoto', ciudad: 'Suchitoto, Cuscatlán', ubicacion: point(13.9381, -89.0272),
    descripcion: 'Ciudad colonial de calles empedradas junto al lago Suchitlán, con arte, añil y vida cultural.',
    tipoViaje: ['Cultural', 'Relax'], intereses: ['Monumentos históricos', 'Museos', 'Lagos'], presupuesto: 'Moderado',
    alojamientos: [o('Hostal colonial', 35), o('Hotel con vista al lago', 85)],
    actividades: [o('Taller de teñido con añil', 15), o('Paseo en lancha por el Suchitlán', 12), o('Cascada Los Tercios', 8)],
  },
  {
    buscar: /coatepeque/i, nombre: 'Lago de Coatepeque', ciudad: 'El Congo, Santa Ana', ubicacion: point(13.8667, -89.55),
    descripcion: 'Lago volcánico de aguas turquesa rodeado de montañas, ideal para kayak, buceo y restaurantes con muelle.',
    tipoViaje: ['Relax', 'Aventura'], intereses: ['Lagos', 'Montañas'], presupuesto: 'Moderado',
    alojamientos: [o('Cabaña en la orilla', 50), o('Hotel con muelle privado', 110)],
    actividades: [o('Kayak o paddle (1 h)', 10), o('Paseo en lancha a la Isla Teopán', 20)],
  },
  {
    buscar: /ilamatepec|volc[aá]n de santa ana/i, nombre: 'Volcán de Santa Ana (Ilamatepec)', ciudad: 'Cerro Verde, Santa Ana', ubicacion: point(13.853, -89.63),
    descripcion: 'El volcán más alto del país; la caminata guiada termina en un cráter con laguna verde esmeralda.',
    tipoViaje: ['Aventura'], intereses: ['Montañas', 'Volcanes'], presupuesto: 'Económico',
    alojamientos: [o('Cabañas en Cerro Verde', 35)],
    actividades: [o('Ascenso guiado al cráter', 10), o('Entrada al Parque Nacional Cerro Verde', 6)],
  },
  {
    buscar: /joya de cer/i, nombre: 'Joya de Cerén', ciudad: 'San Juan Opico, La Libertad', ubicacion: point(13.8272, -89.3692),
    descripcion: 'Aldea maya sepultada por una erupción hace 1,400 años; Patrimonio de la Humanidad por la UNESCO.',
    tipoViaje: ['Cultural'], intereses: ['Monumentos históricos', 'Museos'], presupuesto: 'Económico',
    alojamientos: [o('Hotel en San Juan Opico', 40)],
    actividades: [o('Entrada al parque arqueológico', 3), o('Visita guiada', 10)],
  },
  {
    buscar: /tazumal/i, nombre: 'Tazumal', ciudad: 'Chalchuapa, Santa Ana', ubicacion: point(13.9789, -89.6739),
    descripcion: 'El sitio arqueológico maya más importante de El Salvador, con pirámide y museo de sitio.',
    tipoViaje: ['Cultural'], intereses: ['Monumentos históricos', 'Museos'], presupuesto: 'Económico',
    alojamientos: [o('Hotel en el centro de Santa Ana', 45)],
    actividades: [o('Entrada al sitio arqueológico', 3), o('Tour Tazumal + Casa Blanca', 15)],
  },
  {
    buscar: /imposible/i, nombre: 'Parque Nacional El Imposible', ciudad: 'Tacuba, Ahuachapán', ubicacion: point(13.8333, -89.95),
    descripcion: 'Bosque tropical con ríos, pozas y senderos de gran biodiversidad; el parque nacional más grande del país.',
    tipoViaje: ['Aventura'], intereses: ['Montañas', 'Naturaleza'], presupuesto: 'Económico',
    alojamientos: [o('Albergue del parque', 25), o('Eco-lodge en Tacuba', 45)],
    actividades: [o('Senderismo guiado', 15), o('Cañonismo en Tacuba', 45)],
  },
  {
    buscar: /centro hist/i, nombre: 'Centro Histórico de San Salvador', ciudad: 'San Salvador', ubicacion: point(13.6989, -89.1914),
    descripcion: 'Catedral, Teatro Nacional, Palacio Nacional y la Biblioteca Nacional en un centro renovado y caminable.',
    tipoViaje: ['Cultural', 'Gastronómico'], intereses: ['Monumentos históricos', 'Museos'], presupuesto: 'Moderado',
    alojamientos: [o('Hostal en la Colonia Escalón', 35), o('Hotel de ciudad', 95)],
    actividades: [o('Recorrido a pie por el centro', 10), o('Visita al Palacio Nacional', 3)],
  },
  {
    buscar: /cuco/i, nombre: 'Playa El Cuco', ciudad: 'Chirilagua, San Miguel', ubicacion: point(13.175, -88.11),
    descripcion: 'Playa amplia del oriente del país, de arena oscura y olas suaves, ideal para ir en familia.',
    tipoViaje: ['Relax'], intereses: ['Playas'], presupuesto: 'Económico',
    alojamientos: [o('Cabañas frente al mar', 30), o('Resort con piscina', 90)],
    actividades: [o('Paseo a caballo por la playa', 10), o('Pesca artesanal con lancheros', 25)],
  },
  {
    buscar: /montecristo/i, nombre: 'Parque Nacional Montecristo', ciudad: 'Metapán, Santa Ana', ubicacion: point(14.4, -89.36),
    descripcion: 'Bosque nuboso en la frontera trinacional (El Salvador, Guatemala, Honduras), con clima fresco y orquídeas.',
    tipoViaje: ['Aventura', 'Relax'], intereses: ['Montañas', 'Naturaleza'], presupuesto: 'Económico',
    alojamientos: [o('Zona de acampar del parque', 10), o('Cabaña en Metapán', 40)],
    actividades: [o('Caminata al Trifinio', 15), o('Entrada al parque', 6)],
  },
  {
    buscar: /perqu/i, nombre: 'Perquín', ciudad: 'Perquín, Morazán', ubicacion: point(13.9575, -88.162),
    descripcion: 'Pueblo de montaña con el Museo de la Revolución, pinares, ríos y el sitio histórico de El Mozote.',
    tipoViaje: ['Cultural', 'Aventura'], intereses: ['Museos', 'Montañas'], presupuesto: 'Económico',
    alojamientos: [o('Hostal de montaña', 25), o('Cabañas entre pinos', 45)],
    actividades: [o('Museo de la Revolución', 3), o('Río Sapo: senderismo y pozas', 10)],
  },
];

(async () => {
  if (!process.env.MONGO_URI) throw new Error('Falta MONGO_URI en backend/.env');
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Conectado. ${DRY ? '(modo prueba, no se escribe nada)' : ''}\n`);
  let creados = 0;
  let actualizados = 0;

  for (const { buscar, ...d } of DESTINOS) {
    const existente = await Destination.findOne({ nombre: buscar });
    if (!existente) {
      if (!DRY) {
        await Destination.create({ ...d, pais: 'El Salvador', imagenes: [], promedioCalificacion: 0, cantidadCalificaciones: 0 });
      }
      creados++;
      console.log(`+ Creado: ${d.nombre}`);
      continue;
    }
    const cambios = {};
    if (!existente.presupuesto) cambios.presupuesto = d.presupuesto;
    if (!existente.alojamientos?.length) cambios.alojamientos = d.alojamientos;
    if (!existente.actividades?.length) cambios.actividades = d.actividades;
    if (!existente.descripcion) cambios.descripcion = d.descripcion;
    const intereses = [...new Set([...(existente.intereses || []), ...d.intereses])];
    if (intereses.length !== (existente.intereses || []).length) cambios.intereses = intereses;
    const tipos = [...new Set([...(existente.tipoViaje || []), ...d.tipoViaje])];
    if (tipos.length !== (existente.tipoViaje || []).length) cambios.tipoViaje = tipos;

    if (!Object.keys(cambios).length) {
      console.log(`= Sin cambios: ${existente.nombre}`);
      continue;
    }
    if (!DRY) await Destination.updateOne({ _id: existente._id }, { $set: cambios });
    actualizados++;
    console.log(`~ Actualizado: ${existente.nombre} → ${Object.keys(cambios).join(', ')}`);
  }

  console.log(`\nListo: ${creados} creados, ${actualizados} actualizados.`);
  const sinFoto = await Destination.countDocuments({ $or: [{ imagenes: { $size: 0 } }, { imagenes: { $exists: false } }] });
  if (sinFoto) console.log(`Ojo: ${sinFoto} destinos todavía no tienen fotos (campo "imagenes"). Se pueden agregar desde la app con una cuenta guía/admin.`);
})()
  .catch((error) => { console.error('Error:', error.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
