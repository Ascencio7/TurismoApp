import { colors } from '../theme';
import { LEAFLET_JS, LEAFLET_CSS } from './leafletAssets';

const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeScript = (code) => code.replace(/<\/script/gi, '<\\/script');

export function buildMapHtml(points, send = 'web') {
  const markers = points.map((d) => ({ id: d.id, lat: d.lat, lon: d.lon, name: escapeHtml(d.name), place: escapeHtml(d.city) }));
  const sendFn = send === 'native'
    ? 'function send(msg){ window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(msg)); }'
    : "function send(msg){ parent.postMessage(Object.assign({ turismoMap: true }, msg), '*'); }";
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<meta name="color-scheme" content="light only">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>${LEAFLET_CSS}</style>
<style>
html,body,#m{height:100%;margin:0;background:${colors.bg};font-family:sans-serif;color-scheme:light}
#msg{display:none;position:absolute;top:12px;left:12px;right:12px;z-index:1000;background:${colors.card};border-radius:10px;padding:10px;font-size:14px;color:${colors.text};box-shadow:0 2px 8px rgba(0,0,0,.15)}
.leaflet-popup-content-wrapper,.leaflet-popup-tip{background:${colors.card};color:${colors.text}}
.leaflet-popup-content{color:${colors.text}}
.pin{width:18px;height:18px;border-radius:50%;background:${colors.primary};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)}
.goal{width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${colors.danger};border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.4)}
.me{width:20px;height:20px;border-radius:50%;background:#1d4ed8;border:4px solid #fff;box-shadow:0 0 0 6px rgba(29,78,216,.25)}
.go{color:${colors.primary};font-weight:bold;display:inline-block;margin-top:6px}
</style></head>
<body><div id="m"></div><div id="msg"></div>
<script>${safeScript(LEAFLET_JS)}</script>
<script>
${sendFn}
function showMsg(t){ var e=document.getElementById('msg'); e.textContent=t; e.style.display='block'; }
window.onerror = function (m) { showMsg('Error del mapa: ' + m); send({ mapError: String(m) }); };
try {
  var map = L.map('m', { zoomControl: false }).setView([13.75, -88.9], 8);

  // Mapa base, sin API key. Si un proveedor falla, se pasa al siguiente.
  var PROVIDERS = [
    { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', opt: { maxZoom: 19, attribution: '&copy; OpenStreetMap' } },
    { url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', opt: { subdomains: 'abc', maxZoom: 19, attribution: '&copy; OpenStreetMap France' } },
    { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', opt: { maxZoom: 19, attribution: 'Tiles &copy; Esri' } }
  ];
  var current = -1, layer = null, fails = 0, loaded = 0, warned = false;
  function nextProvider(){
    if (layer) map.removeLayer(layer);
    current++;
    if (current >= PROVIDERS.length) {
      if (!warned) { warned = true; showMsg('No se pudieron descargar las imágenes del mapa. Revisa que el celular tenga internet.'); send({ mapError: 'tiles' }); }
      return;
    }
    fails = 0; loaded = 0;
    layer = L.tileLayer(PROVIDERS[current].url, PROVIDERS[current].opt);
    layer.on('tileload', function(){ loaded++; if (!warned) document.getElementById('msg').style.display='none'; });
    layer.on('tileerror', function(){ fails++; if (fails >= 4 && loaded === 0) nextProvider(); });
    layer.addTo(map);
  }
  nextProvider();

  // El WebView a veces mide 0 px al inicio: recalcular tamaño antes de encuadrar
  // Se guarda el último encuadre para repetirlo si cambia el tamaño (y el usuario no ha movido el mapa)
  var lastFit = null, userMoved = false, selectionMode = false, selectionMarker = null;
  map.on('dragstart', function(){ userMoved = true; });
  function fit(b, opts){
    if (!b.length) return;
    lastFit = [b, opts]; userMoved = false;
    map.invalidateSize(false);
    if (map.getSize().y > 50) map.fitBounds(b, opts);
  }
  window.addEventListener('resize', function(){
    map.invalidateSize(false);
    if (lastFit && !userMoved && map.getSize().y > 50) map.fitBounds(lastFit[0], lastFit[1]);
  });

  // Destinos
  var pin = L.divIcon({ className: '', html: '<div class="pin"></div>', iconSize: [24, 24], iconAnchor: [12, 12], popupAnchor: [0, -10] });
  var pts = ${JSON.stringify(markers)};
  var allBounds = [];
  var destLayer = L.layerGroup().addTo(map);
  pts.forEach(function (p) {
    allBounds.push([p.lat, p.lon]);
    var popup = document.createElement('div');
    popup.innerHTML = '<b>' + p.name + '</b><br>' + p.place + '<br><span class="go">Ver detalle →</span>';
    popup.onclick = function () { send({ turismoDest: p.id }); };
    L.marker([p.lat, p.lon], { icon: pin }).addTo(destLayer).bindPopup(popup);
  });

  // Ubicación, ruta y destino de la ruta
  var meMarker = null, routeLine = null, routeCasing = null, goalMarker = null, lastView = null;
  var meIcon = L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [28, 28], iconAnchor: [14, 14] });
  var goalIcon = L.divIcon({ className: '', html: '<div class="goal"></div>', iconSize: [32, 32], iconAnchor: [16, 30] });
  map.on('click', function (event) {
    if (!selectionMode) return;
    var point = { lat: event.latlng.lat, lon: event.latlng.lng };
    if (!selectionMarker) selectionMarker = L.marker([point.lat, point.lon], { icon: goalIcon }).addTo(map);
    else selectionMarker.setLatLng([point.lat, point.lon]);
    send({ turismoCoordinates: point });
  });

  window.api = {
    update: function (st) {
      st = st || {};
      selectionMode = st.view === 'select';
      if (st.me) {
        if (!meMarker) meMarker = L.marker([st.me.lat, st.me.lon], { icon: meIcon, zIndexOffset: 1000 }).addTo(map);
        else meMarker.setLatLng([st.me.lat, st.me.lon]);
      } else if (meMarker) { map.removeLayer(meMarker); meMarker = null; }

      if (routeLine) { map.removeLayer(routeLine); map.removeLayer(routeCasing); routeLine = routeCasing = null; }
      if (st.route && st.route.length > 1) {
        routeCasing = L.polyline(st.route, { color: '#ffffff', weight: 10, opacity: 0.9 }).addTo(map);
        routeLine = L.polyline(st.route, { color: '${colors.primary}', weight: 6, opacity: 0.95 }).addTo(map);
      }
      if (goalMarker) { map.removeLayer(goalMarker); goalMarker = null; }
      if (st.dest) goalMarker = L.marker([st.dest.lat, st.dest.lon], { icon: goalIcon }).addTo(map).bindPopup(String(st.dest.name || 'Destino'));
      if (selectionMarker) { map.removeLayer(selectionMarker); selectionMarker = null; }
      if (st.selection) selectionMarker = L.marker([st.selection.lat, st.selection.lon], { icon: goalIcon }).addTo(map);

      // En modo ruta se ocultan los demás destinos para que se vea limpio
      if (st.view === 'route' || st.view === 'follow') { if (map.hasLayer(destLayer)) map.removeLayer(destLayer); }
      else if (!map.hasLayer(destLayer)) destLayer.addTo(map);

      var view = st.view || 'all';
      map.invalidateSize(false);
      if (view === 'select') {
        if (st.selection) map.setView([st.selection.lat, st.selection.lon], Math.max(map.getZoom(), 14));
        else if (view !== lastView) map.setView([13.75, -88.9], 9);
      } else if (view === 'follow' && st.me) {
        map.setView([st.me.lat, st.me.lon], Math.max(map.getZoom(), 17), { animate: true });
      } else if (view !== lastView || st.refit) {
        var b = [];
        if (view === 'route' && st.route) b = st.route.slice();
        else b = allBounds.slice();
        if (st.me) b.push([st.me.lat, st.me.lon]);
        if (st.dest) b.push([st.dest.lat, st.dest.lon]);
        // deja espacio arriba para el aviso y abajo para el panel de la app
        fit(b, { paddingTopLeft: [40, view === 'route' ? 60 : 40], paddingBottomRight: [40, view === 'route' ? 230 : 180], maxZoom: 15 });
      }
      lastView = view;
    }
  };
  fit(allBounds, { paddingTopLeft: [40, 40], paddingBottomRight: [40, 180], maxZoom: 13 });
  setTimeout(function(){ if (lastFit && !userMoved) fit(lastFit[0], lastFit[1]); }, 500);
  send({ mapReady: true });
} catch (e) { showMsg('Error del mapa: ' + e.message); send({ mapError: e.message }); }
</script></body></html>`;
}