const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const { Destination } = require('../models/crud');

const DESTINATION_PHOTOS = [
  {
    regex: /tunco/i,
    urls: [
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1502680390469-be75c86b636f?auto=format&fit=crop&w=1200&q=80'
    ]
  },
  {
    regex: /flores|juay/i,
    urls: [
      'https://images.unsplash.com/photo-1518495973542-4542c06a5843?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80'
    ]
  },
  {
    regex: /coatepeque/i,
    urls: [
      'https://images.unsplash.com/photo-1439853941329-a9a20243e8e5?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80'
    ]
  },
  {
    regex: /centro hist/i,
    urls: [
      'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1577717903315-1691ae25ab3f?auto=format&fit=crop&w=1200&q=80'
    ]
  },
  {
    regex: /suchitoto/i,
    urls: [
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80'
    ]
  },
  {
    regex: /perqu/i,
    urls: [
      'https://elsalvador.travel/system/wp-content/uploads/2021/04/10012021-produccio%CC%81n-Perqui%CC%81n-APPEX-7.jpg',
      'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80'
    ]
  },
  {
    regex: /santa ana|ilamatepec/i,
    urls: [
      'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80'
    ]
  },
  {
    regex: /cuco/i,
    urls: [
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=1200&q=80'
    ]
  },
  {
    regex: /imposible/i,
    urls: [
      'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=1200&q=80'
    ]
  },
  {
    regex: /zonte/i,
    urls: [
      'https://images.unsplash.com/photo-1502680390469-be75c86b636f?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80'
    ]
  },
  {
    regex: /tazumal/i,
    urls: [
      'https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=1200&q=80'
    ]
  },
  {
    regex: /montecristo/i,
    urls: [
      'https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=80'
    ]
  },
  {
    regex: /joya de cer/i,
    urls: [
      'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=1200&q=80'
    ]
  }
];

(async () => {
  if (!process.env.MONGO_URI) {
    console.error('Falta MONGO_URI en backend/.env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('Conectado a MongoDB Atlas. Actualizando fotos a URLs públicas globales...\n');

  const force = process.argv.includes('--force');
  let updated = 0;
  let skipped = 0;
  for (const item of DESTINATION_PHOTOS) {
    const dest = await Destination.findOne({ nombre: item.regex });
    if (dest) {
      if (dest.imagenes && dest.imagenes.length > 0 && !force) {
        console.log(`= Sin cambios: "${dest.nombre}" (ya tiene ${dest.imagenes.length} fotos; usa --force para sobrescribir).`);
        skipped++;
        continue;
      }
      await Destination.updateOne({ _id: dest._id }, { $set: { imagenes: item.urls } });
      console.log(`✔ "${dest.nombre}" actualizado con ${item.urls.length} fotos públicas.`);
      updated++;
    }
  }

  console.log(`\n¡Listo! ${updated} actualizados, ${skipped} conservados sin cambios.`);
  await mongoose.disconnect();
})().catch(e => {
  console.error('Error:', e);
  process.exit(1);
});

