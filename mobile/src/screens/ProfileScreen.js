import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useApp } from '../context/AppContext';
import { Btn, Chip, Section } from '../components/UI';
import { TRIP_TYPES, INTERESTS } from '../data/mock';
import { colors } from '../theme';

export default function ProfileScreen({ navigation }) {
  const { user, prefs, togglePref, favorites, destinations, logout } = useApp();
  const favs = destinations.filter((d) => favorites.includes(d.id));

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }}>
      <View style={s.head}>
        <Text style={{ fontSize: 44 }}>🙂</Text>
        <Text style={s.name}>{user.name}</Text>
        <Text style={{ color: colors.muted }}>{user.email}</Text>
      </View>

      <Section title="Mis preferencias de viaje">
        <Text style={s.muted}>Las usamos para sugerirte destinos en Explorar.</Text>
        <Text style={s.label}>Tipos de viaje</Text>
        <View style={s.row}>{TRIP_TYPES.map((t) => <Chip key={t} label={t} active={prefs.types.includes(t)} onPress={() => togglePref('types', t)} />)}</View>
        <Text style={s.label}>Intereses</Text>
        <View style={s.row}>{INTERESTS.map((t) => <Chip key={t} label={t} active={prefs.interests.includes(t)} onPress={() => togglePref('interests', t)} />)}</View>
      </Section>

      <Section title="❤️ Destinos favoritos">
        {favs.length === 0 && <Text style={s.muted}>Guarda destinos desde su pantalla de detalle.</Text>}
        {favs.map((d) => (
          <Text key={d.id} style={s.fav} onPress={() => navigation.navigate('Destino', { id: d.id })}>{d.emoji} {d.name} — {d.country}</Text>
        ))}
      </Section>

      <Btn title="🛟 Atención al cliente" kind="ghost" onPress={() => navigation.navigate('Soporte')} style={{ marginTop: 20 }} />
      <Btn title="Cerrar sesión" kind="danger" onPress={logout} style={{ marginTop: 10 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  head: { alignItems: 'center', paddingVertical: 10 },
  name: { fontSize: 22, fontWeight: '800', color: colors.text },
  label: { fontWeight: '600', color: colors.muted, marginTop: 10, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  muted: { color: colors.muted, fontSize: 13 },
  fav: { backgroundColor: '#fff', padding: 12, borderRadius: 10, marginBottom: 6, borderWidth: 1, borderColor: colors.border },
});
