// Mapa para Android y iPhone: Leaflet dentro de un WebView (sin API key de Google).
// Props: points (destinos), me, route, dest, view ('all' | 'route' | 'follow'), refitKey, onSelect(id)
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';
import { buildMapHtml } from './leafletHtml';
import { Btn } from './UI';
import { useApp } from '../context/AppContext';
import { colors } from '../theme';

export default function LeafletMap({ points = [], me, route, dest, selection, view = 'all', refitKey, onSelect, onCoordinateSelect, style }) {
  const { darkMode } = useApp();
  const ref = useRef(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // El HTML solo se reconstruye si cambian los destinos (no con cada movimiento del GPS)
  const pointsKey = points.map((p) => `${p.id}:${p.lat}:${p.lon}`).join('|');
  const html = useMemo(() => buildMapHtml(points, 'native'), [pointsKey, darkMode]);

  useEffect(() => { setReady(false); }, [html, reloadKey]);

  useEffect(() => {
    if (!ready || !ref.current) return;
    const state = { me, route, dest, selection, view, refit: refitKey };
    ref.current.injectJavaScript(`window.api && window.api.update(${JSON.stringify(state)}); true;`);
  }, [ready, me, route, dest, selection, view, refitKey]);

  const onMessage = (event) => {
    let data;
    try { data = JSON.parse(event.nativeEvent.data); } catch { return; }
    if (data.mapReady) setReady(true);
    if (data.turismoDest) onSelect?.(data.turismoDest);
    if (data.turismoCoordinates) onCoordinateSelect?.(data.turismoCoordinates);
    if (data.mapError) console.warn('Mapa:', data.mapError);
  };

  if (failed) {
    return (
      <View style={[s.center, { backgroundColor: colors.bg }, style]}>
        <Text style={{ color: colors.muted, textAlign: 'center' }}>No se pudo cargar el mapa. Revisa tu conexión a internet.</Text>
        <Btn title="Reintentar" kind="ghost" style={{ marginTop: 12 }} onPress={() => { setFailed(false); setReloadKey((k) => k + 1); }} />
      </View>
    );
  }

  return (
    <WebView
      key={reloadKey}
      ref={ref}
      originWhitelist={['*']}
      source={{ html, baseUrl: 'https://turismoapp.local/' }}
      onMessage={onMessage}
      onError={() => setFailed(true)}
      startInLoadingState
      renderLoading={() => <View style={[s.center, { backgroundColor: colors.bg }]}><ActivityIndicator size="large" color={colors.primary} /></View>}
      javaScriptEnabled
      domStorageEnabled
      forceDarkOn={false}
      mixedContentMode="always"
      setSupportMultipleWindows={false}
      style={[{ flex: 1, backgroundColor: colors.bg }, style]}
    />
  );
}

const s = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#e8eef0' },
});
