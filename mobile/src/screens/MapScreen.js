// Mapa de destinos (Android, iPhone y web): Leaflet + OpenStreetMap, sin API key.
// "Cómo llegar" abre la pantalla Ruta dentro de la app.
import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Alert, TouchableOpacity, Platform } from 'react-native';
import * as Location from 'expo-location';
import { useApp } from '../context/AppContext';
import LeafletMap from '../components/LeafletMap';
import { Btn } from '../components/UI';
import { distanceKm, hasCoords } from '../services/api';
import { colors } from '../theme';
import { Ionicons } from '@expo/vector-icons';

const formatKm = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`);

export default function MapScreen({ navigation }) {
  s = createStyles();
  const { destinations } = useApp();
  const points = useMemo(() => destinations.filter(hasCoords), [destinations]);
  const [me, setMe] = useState(null);
  const [nearby, setNearby] = useState([]);
  const [locating, setLocating] = useState(false);
  const [refitKey, setRefitKey] = useState(0);

  const open = useCallback((id) => navigation.navigate('Destino', { id }), [navigation]);

  const locate = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso denegado', 'Activa la ubicación para ver destinos cercanos.');
        return;
      }
      if (Platform.OS !== 'web' && !(await Location.hasServicesEnabledAsync())) {
        Alert.alert('GPS apagado', 'Enciende la ubicación del teléfono e inténtalo de nuevo.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = pos.coords;
      setMe({ lat: latitude, lon: longitude });
      setNearby(points
        .map((d) => ({ ...d, km: distanceKm(latitude, longitude, d.lat, d.lon) }))
        .sort((a, b) => a.km - b.km)
        .slice(0, 3));
      setRefitKey((k) => k + 1);
    } catch (error) {
      Alert.alert('No se pudo obtener tu ubicación', error.message);
    } finally {
      setLocating(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <LeafletMap points={points} me={me} view="all" refitKey={refitKey} onSelect={open} />

      {points.length === 0 && (
        <View style={s.banner}><Text style={{ color: colors.text }}>No hay destinos con ubicación para mostrar.</Text></View>
      )}

      <View style={s.panel}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
         <Btn
  style={{ flex: 1 }}
  title={
    locating ? (
      'Buscando…'
    ) : (
      <>
       <Ionicons name="location-sharp" color="#c51e1e" size={20} /> Cerca de mí
      </>
    )
  }
  onPress={locate}
  disabled={locating}
/>
          <Btn kind="ghost" title="Ver todos" onPress={() => { setNearby([]); setRefitKey((k) => k + 1); }} />
        </View>
        {nearby.map((d) => (
          <View key={d.id} style={s.item}>
            <TouchableOpacity style={{ flex: 1 }} onPress={() => open(d.id)}>
              <Text style={{ fontWeight: '600' }}>{d.name}</Text>
              <Text style={{ color: colors.muted }}>{formatKm(d.km)} en línea recta</Text>
            </TouchableOpacity>
            <Text style={s.link} onPress={() => navigation.navigate('Ruta', { id: d.id })}>Cómo llegar</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

let s;
const createStyles = () => StyleSheet.create({
  panel: { position: 'absolute', bottom: 12, left: 12, right: 12, backgroundColor: colors.card, borderRadius: 14, padding: 12, elevation: 4, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6 },
  banner: { position: 'absolute', top: 12, left: 12, right: 12, backgroundColor: colors.card, borderRadius: 10, padding: 10, elevation: 3 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.border },
  link: { color: colors.primary, fontWeight: '700', paddingLeft: 10 },
});
