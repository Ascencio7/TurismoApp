export const TRIP_TYPES = ['Aventura', 'Relax', 'Cultural', 'Gastronómico'];
export const INTERESTS = ['Playas', 'Montañas', 'Monumentos históricos', 'Museos'];
export const BUDGETS = ['Económico', 'Medio', 'Lujo'];
export const TRAVELERS = ['Parejas', 'Familias', 'Mochileros'];
export const SEASONS = ['Alta', 'Baja'];

export const DESTINATIONS = [
  { id: 'd1', name: 'El Tunco', city: 'La Libertad', country: 'El Salvador', region: 'Centroamérica', types: ['Aventura', 'Relax'], interests: ['Playas'], budget: 'Económico', lat: 13.4924, lon: -89.3826, emoji: '🏄', color: '#2A9D8F', rating: 4.6, desc: 'Playa famosa por el surf, atardeceres y vida nocturna relajada.',
    lodging: [{ name: 'Hostal Sunset', price: 25 }, { name: 'Hotel Playa Tunco', price: 60 }],
    activities: [{ name: 'Clase de surf', price: 30 }, { name: 'Tour de atardecer', price: 15 }] },
  { id: 'd2', name: 'Ruta de las Flores', city: 'Sonsonate', country: 'El Salvador', region: 'Centroamérica', types: ['Gastronómico', 'Cultural'], interests: ['Montañas'], budget: 'Económico', lat: 13.8, lon: -89.78, emoji: '🌸', color: '#E76F51', rating: 4.7, desc: 'Pueblos coloridos, cafetales, feria gastronómica y cascadas.',
    lodging: [{ name: 'Casa Juayúa', price: 35 }, { name: 'Hotel Concepción', price: 55 }],
    activities: [{ name: 'Tour del café', price: 20 }, { name: 'Feria gastronómica', price: 12 }] },
  { id: 'd3', name: 'Antigua Guatemala', city: 'Sacatepéquez', country: 'Guatemala', region: 'Centroamérica', types: ['Cultural', 'Gastronómico'], interests: ['Monumentos históricos', 'Museos', 'Montañas'], budget: 'Medio', lat: 14.5586, lon: -90.7295, emoji: '⛪', color: '#8D6E63', rating: 4.8, desc: 'Ciudad colonial patrimonio de la humanidad rodeada de volcanes.',
    lodging: [{ name: 'Posada Colonial', price: 70 }, { name: 'Casa Santo Domingo', price: 180 }],
    activities: [{ name: 'Ascenso al volcán Pacaya', price: 25 }, { name: 'Tour histórico', price: 18 }] },
  { id: 'd4', name: 'Machu Picchu', city: 'Cusco', country: 'Perú', region: 'Sudamérica', types: ['Aventura', 'Cultural'], interests: ['Montañas', 'Monumentos históricos'], budget: 'Lujo', lat: -13.1631, lon: -72.545, emoji: '🏔️', color: '#6D597A', rating: 4.9, desc: 'Ciudadela inca en las alturas de los Andes, maravilla del mundo.',
    lodging: [{ name: 'Hostal Aguas Calientes', price: 45 }, { name: 'Sanctuary Lodge', price: 900 }],
    activities: [{ name: 'Entrada a Machu Picchu', price: 60 }, { name: 'Camino Inca (4 días)', price: 650 }] },
  { id: 'd5', name: 'Cartagena de Indias', city: 'Bolívar', country: 'Colombia', region: 'Sudamérica', types: ['Cultural', 'Relax', 'Gastronómico'], interests: ['Playas', 'Monumentos históricos', 'Museos'], budget: 'Medio', lat: 10.391, lon: -75.4794, emoji: '🏰', color: '#E9C46A', rating: 4.7, desc: 'Ciudad amurallada caribeña con playas, historia y gastronomía.',
    lodging: [{ name: 'Casa Getsemaní', price: 65 }, { name: 'Hotel Charleston', price: 320 }],
    activities: [{ name: 'Islas del Rosario', price: 55 }, { name: 'Tour ciudad amurallada', price: 20 }] },
  { id: 'd6', name: 'Cancún', city: 'Quintana Roo', country: 'México', region: 'Norteamérica', types: ['Relax', 'Aventura'], interests: ['Playas'], budget: 'Lujo', lat: 21.1619, lon: -86.8515, emoji: '🏝️', color: '#00B4D8', rating: 4.5, desc: 'Playas de arena blanca, resorts todo incluido y cenotes cercanos.',
    lodging: [{ name: 'Hostel Zona Hotelera', price: 40 }, { name: 'Resort Todo Incluido', price: 350 }],
    activities: [{ name: 'Snorkel en Isla Mujeres', price: 70 }, { name: 'Cenotes y Tulum', price: 90 }] },
  { id: 'd7', name: 'Barcelona', city: 'Cataluña', country: 'España', region: 'Europa', types: ['Cultural', 'Gastronómico'], interests: ['Museos', 'Monumentos históricos', 'Playas'], budget: 'Lujo', lat: 41.3874, lon: 2.1686, emoji: '🎨', color: '#F4A261', rating: 4.8, desc: 'Gaudí, tapas, museos y playa en una misma ciudad.',
    lodging: [{ name: 'Albergue Gòtic', price: 35 }, { name: 'Hotel Arts', price: 420 }],
    activities: [{ name: 'Sagrada Familia', price: 30 }, { name: 'Ruta de tapas', price: 45 }] },
  { id: 'd8', name: 'Torres del Paine', city: 'Magallanes', country: 'Chile', region: 'Sudamérica', types: ['Aventura'], interests: ['Montañas'], budget: 'Medio', lat: -51.0, lon: -73.0, emoji: '🥾', color: '#457B9D', rating: 4.9, desc: 'Parque nacional con glaciares, lagos y trekking de clase mundial.',
    lodging: [{ name: 'Refugio Paine Grande', price: 90 }, { name: 'Hotel Las Torres', price: 380 }],
    activities: [{ name: 'Trekking Circuito W', price: 200 }, { name: 'Navegación Glaciar Grey', price: 110 }] },
];

export const SEED_REVIEWS = [
  { id: 'r1', destId: 'd1', user: 'Marta', stars: 5, traveler: 'Parejas', season: 'Alta', budget: 'Económico', pros: 'Atardeceres increíbles, buen ambiente', cons: 'Algo de ruido de noche', text: 'Fuimos en diciembre y valió la pena. Recomiendo reservar con tiempo.' },
  { id: 'r2', destId: 'd1', user: 'Luis', stars: 4, traveler: 'Mochileros', season: 'Baja', budget: 'Económico', pros: 'Barato, olas para principiantes', cons: 'Calor fuerte al mediodía', text: 'Ideal para surfear en temporada baja, hay poca gente.' },
  { id: 'r3', destId: 'd2', user: 'Andrea', stars: 5, traveler: 'Familias', season: 'Alta', budget: 'Medio', pros: 'Comida deliciosa, seguro', cons: 'Tráfico los fines de semana', text: 'Los niños disfrutaron las cascadas y la feria de comida.' },
  { id: 'r4', destId: 'd3', user: 'Carlos', stars: 5, traveler: 'Parejas', season: 'Baja', budget: 'Medio', pros: 'Arquitectura, café, volcanes', cons: 'Empedrado incómodo', text: 'Una ciudad de ensueño. Subir al Pacaya es imperdible.' },
  { id: 'r5', destId: 'd4', user: 'Sofía', stars: 5, traveler: 'Mochileros', season: 'Alta', budget: 'Lujo', pros: 'Experiencia única', cons: 'Caro y con mucha gente', text: 'Compra las entradas con meses de anticipación.' },
  { id: 'r6', destId: 'd5', user: 'Diego', stars: 4, traveler: 'Parejas', season: 'Alta', budget: 'Medio', pros: 'Centro histórico hermoso', cons: 'Mucho calor y humedad', text: 'Las islas del Rosario son un plan perfecto de un día.' },
  { id: 'r7', destId: 'd6', user: 'Paola', stars: 4, traveler: 'Familias', season: 'Alta', budget: 'Lujo', pros: 'Resorts con todo incluido', cons: 'Muy turístico', text: 'Muy cómodo para viajar con niños.' },
  { id: 'r8', destId: 'd7', user: 'Iván', stars: 5, traveler: 'Parejas', season: 'Baja', budget: 'Lujo', pros: 'Comida y arte', cons: 'Carterismo en zonas turísticas', text: 'Ve en temporada baja: mejores precios y menos filas.' },
  { id: 'r9', destId: 'd8', user: 'Camila', stars: 5, traveler: 'Mochileros', season: 'Alta', budget: 'Medio', pros: 'Paisajes espectaculares', cons: 'Clima cambiante', text: 'Lleva ropa por capas; el Circuito W es inolvidable.' },
];

export const SEED_POSTS = [
  { id: 'p1', user: 'Marta', title: '¿Mejor época para ir a Guatemala?', text: 'Estoy planeando ir a Antigua, ¿qué mes recomiendan?', likes: 3, replies: [{ id: 'a1', user: 'Carlos', text: 'De noviembre a abril hay menos lluvia.' }] },
  { id: 'p2', user: 'Luis', title: 'Consejos para viajar con poco presupuesto', text: 'Hostales, transporte local y comer en mercados ayudan muchísimo.', likes: 5, replies: [] },
];

export const FAQ = [
  { q: '¿Cómo creo un itinerario?', a: 'Ve a la pestaña Viajes, crea un itinerario y agrega destinos por día.' },
  { q: '¿Puedo usar la app sin internet?', a: 'Sí, los destinos e itinerarios guardados se consultan sin conexión. El clima requiere internet.' },
  { q: '¿Cómo reservo alojamiento?', a: 'Abre un destino y toca "Reservar" en el hotel o actividad que prefieras.' },
];
