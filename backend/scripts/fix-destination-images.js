const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const { Destination } = require('../models/crud');

const TARGET_HOST = process.env.PUBLIC_URL || 'https://turismoapp-ev2s.onrender.com';
const DRY = process.argv.includes('--dry');
const TO_RELATIVE = process.argv.includes('--relative');

(async () => {
  if (!process.env.MONGO_URI) {
    console.error('ERROR: No se encontró MONGO_URI en backend/.env');
    process.exit(1);
  }

  console.log(`Conectando a MongoDB Atlas...`);
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Conectado. Modo: ${DRY ? 'DRY-RUN (solo lectura)' : 'ACTUALIZAR'}`);
  console.log(`Destino de sustitución: ${TO_RELATIVE ? 'Ruta relativa (/uploads/...)' : TARGET_HOST}\n`);

  const destinations = await Destination.find({});
  let modifiedCount = 0;

  for (const dest of destinations) {
    const rawImages = dest.imagenes || [];
    let changed = false;

    const newImages = rawImages.map((img) => {
      if (typeof img !== 'string') return img;
      
      // Reemplaza localhost o IP privada (ej. 192.168.0.216:5000)
      const isPrivateOrLocal = /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?(\/uploads\/[^\s]+)$/i;
      const match = img.match(isPrivateOrLocal);
      if (match) {
        changed = true;
        const uploadPath = match[3]; // /uploads/archivo.jpg
        return TO_RELATIVE ? uploadPath : `${TARGET_HOST.replace(/\/+$/, '')}${uploadPath}`;
      }
      return img;
    });

    if (changed) {
      modifiedCount++;
      console.log(`Destino: "${dest.nombre}"`);
      console.log(`  Antes:  ${rawImages[0]}`);
      console.log(`  Ahora:  ${newImages[0]}`);
      if (!DRY) {
        await Destination.updateOne({ _id: dest._id }, { $set: { imagenes: newImages } });
      }
    }
  }

  console.log(`\nProceso completado. ${modifiedCount} destinos actualizados.`);
  await mongoose.disconnect();
})().catch((err) => {
  console.error('Error durante la migración:', err);
  process.exit(1);
});

