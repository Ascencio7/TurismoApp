// Rutas e indicaciones paso a paso, sin API key.
// Usa los servidores OSRM gratuitos de OpenStreetMap Alemania (routing.openstreetmap.de).
// Son públicos y gratuitos para uso ligero (proyectos, demos); no se debe abusar con muchas peticiones.

const SERVERS = {
  car: 'https://routing.openstreetmap.de/routed-car/route/v1/driving',
  foot: 'https://routing.openstreetmap.de/routed-foot/route/v1/foot',
};

const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;

// Distancia en metros entre dos puntos {lat, lon}
export function meters(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistance(m) {
  if (m < 50) return `${Math.max(5, Math.round(m / 5) * 5)} m`;
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
}

export function formatDuration(s) {
  const min = Math.max(1, Math.round(s / 60));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${min % 60} min`;
}

const MOD = {
  left: 'a la izquierda',
  right: 'a la derecha',
  'slight left': 'ligeramente a la izquierda',
  'slight right': 'ligeramente a la derecha',
  'sharp left': 'bruscamente a la izquierda',
  'sharp right': 'bruscamente a la derecha',
  straight: 'recto',
  uturn: 'en U',
};

const ORD = ['', 'primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta', 'séptima', 'octava'];

// Convierte un paso de OSRM en una indicación en español
export function instruction(step) {
  const { type, modifier, exit } = step.maneuver || {};
  const name = step.name ? ` por ${step.name}` : '';
  const toward = step.name ? ` hacia ${step.name}` : '';
  const mod = MOD[modifier] || '';
  switch (type) {
    case 'depart': return `Comienza${name || ' el recorrido'}`;
    case 'arrive': return 'Llegarás a tu destino';
    case 'turn':
      if (modifier === 'uturn') return `Da la vuelta en U${name}`;
      if (modifier === 'straight') return `Sigue recto${name}`;
      return `Gira ${mod}${toward}`;
    case 'new name':
    case 'continue':
      if (modifier === 'uturn') return `Da la vuelta en U${name}`;
      return modifier && modifier !== 'straight' ? `Continúa ${mod}${name}` : `Sigue recto${name}`;
    case 'merge': return `Incorpórate ${mod}${name}`.replace('  ', ' ');
    case 'on ramp': return `Toma la entrada ${mod}${toward}`;
    case 'off ramp': return `Toma la salida ${mod}${toward}`;
    case 'fork': return `En la bifurcación, mantente ${mod}${toward}`;
    case 'end of road': return `Al final de la calle, gira ${mod}${toward}`;
    case 'roundabout':
    case 'rotary':
      return exit ? `En la rotonda, toma la ${ORD[exit] || `salida ${exit}`}${ORD[exit] ? ' salida' : ''}${toward}` : `Entra a la rotonda${toward}`;
    case 'roundabout turn': return `En la rotonda, gira ${mod}${toward}`;
    case 'exit roundabout':
    case 'exit rotary': return `Sal de la rotonda${toward}`;
    default: return mod ? `Continúa ${mod}${name}` : `Continúa${name}`;
  }
}

// Ícono (Ionicons) para cada indicación
export function maneuverIcon(step) {
  const { type, modifier } = step.maneuver || {};
  if (type === 'arrive') return 'flag';
  if (type === 'depart') return 'navigate';
  if (/roundabout|rotary/.test(type || '')) return 'sync';
  if (modifier === 'uturn') return 'arrow-undo';
  if (/left/.test(modifier || '')) return 'arrow-back';
  if (/right/.test(modifier || '')) return 'arrow-forward';
  return 'arrow-up';
}

// Pide la ruta. mode: 'car' | 'foot'
export async function getRoute(from, to, mode = 'car') {
  const url = `${SERVERS[mode]}/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson&steps=true`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  let json;
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`El servicio de rutas respondió ${res.status}`);
    json = await res.json();
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('El servicio de rutas tardó demasiado. Revisa tu internet e inténtalo de nuevo.');
    throw new Error('No se pudo calcular la ruta. Revisa tu conexión a internet.');
  } finally {
    clearTimeout(timer);
  }
  if (json.code !== 'Ok' || !json.routes?.length) {
    throw new Error(json.code === 'NoRoute' ? 'No hay un camino por calle hasta ese destino.' : 'No se encontró una ruta.');
  }
  const r = json.routes[0];
  const steps = (r.legs || []).flatMap((leg) => leg.steps || []).map((st) => ({
    text: instruction(st),
    icon: maneuverIcon(st),
    distance: st.distance,
    duration: st.duration,
    location: { lat: st.maneuver.location[1], lon: st.maneuver.location[0] },
  }));
  return {
    distance: r.distance,
    duration: r.duration,
    line: r.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
    steps,
  };
}

// Qué tan lejos (m) estás del punto más cercano de la ruta
export function distanceToRoute(me, line) {
  let best = Infinity;
  for (let i = 0; i < line.length; i += 1) {
    const d = meters(me, { lat: line[i][0], lon: line[i][1] });
    if (d < best) best = d;
  }
  return best;
}

// Estado de la guía según tu posición:
// - avanza al siguiente paso cuando llegas (≤ 25 m) a su punto de maniobra
// - calcula distancia al próximo giro, distancia y tiempo restantes
export function progress(routeData, me, currentIndex) {
  const { steps, distance, duration } = routeData;
  let index = currentIndex;
  // el paso "actual" es la maniobra que viene: steps[index + 1]
  while (index + 1 < steps.length && meters(me, steps[index + 1].location) <= 25) index += 1;
  const next = steps[Math.min(index + 1, steps.length - 1)];
  const toNext = meters(me, next.location);
  let remaining = toNext;
  for (let j = index + 2; j < steps.length; j += 1) remaining += steps[j - 1].distance;
  remaining = Math.min(remaining, distance);
  const goal = steps[steps.length - 1].location;
  const arrived = meters(me, goal) <= 30;
  return {
    index,
    next,
    toNext,
    remaining: arrived ? 0 : remaining,
    remainingTime: arrived ? 0 : duration * (remaining / Math.max(distance, 1)),
    arrived,
  };
}
