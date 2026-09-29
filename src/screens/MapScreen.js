import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, Alert, TouchableOpacity } from 'react-native';
import MapView, { Marker, Callout } from 'react-native-maps';
import * as Location from 'expo-location';
import { useApp } from '../context/AppContext';
import { Btn } from '../components/UI';
import { distanceKm } from '../services/api';
import { colors } from '../theme';

export default function MapScreen({ navigation }) {
  const { destinations } = useApp();
  const map = useRef(null);
  const [me, setMe] = useState(null);
  const [nearby, setNearby] = useState([]);

  const locate = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return Alert.alert('Permiso denegado', 'Activa la ubicación para ver destinos cercanos.');
    const pos = await Location.getCurrentPositionAsync({});
    const { latitude, longitude } = pos.coords;
    setMe({ latitude, longitude });
    const list = destinations
      .map((d) => ({ ...d, km: distanceKm(latitude, longitude, d.lat, d.lon) }))
      .sort((a, b) => a.km - b.km).slice(0, 3);
    setNearby(list);
    map.current?.animateToRegion({ latitude, longitude, latitudeDelta: 20, longitudeDelta: 20 }, 800);
  };

  return (
    <View style={{ flex: 1 }}>
      <MapView ref={map} style={{ flex: 1 }} initialRegion={{ latitude: 14, longitude: -80, latitudeDelta: 90, longitudeDelta: 90 }} showsUserLocation>
        {destinations.map((d) => (
          <Marker key={d.id} coordinate={{ latitude: d.lat, longitude: d.lon }} title={d.name} description={`${d.city}, ${d.country}`}>
            <Callout onPress={() => navigation.navigate('Destino', { id: d.id })}>
              <View style={{ width: 160 }}>
                <Text style={{ fontWeight: '700' }}>{d.emoji} {d.name}</Text>
                <Text style={{ color: colors.muted }}>{d.city}, {d.country}</Text>
                <Text style={{ color: colors.primary, marginTop: 4 }}>Ver detalle →</Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>
      <View style={s.panel}>
        <Btn title="📍 Destinos cerca de mí" onPress={locate} />
        {nearby.map((d) => (
          <TouchableOpacity key={d.id} onPress={() => navigation.navigate('Destino', { id: d.id })} style={s.item}>
            <Text style={{ fontWeight: '600' }}>{d.emoji} {d.name}</Text>
            <Text style={{ color: colors.muted }}>{Math.round(d.km).toLocaleString()} km</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  panel: { position: 'absolute', bottom: 12, left: 12, right: 12, backgroundColor: '#fff', borderRadius: 14, padding: 12, elevation: 4 },
  item: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.border },
});
