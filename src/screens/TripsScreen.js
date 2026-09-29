import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useApp } from '../context/AppContext';
import { Btn, Section } from '../components/UI';
import { colors } from '../theme';

export default function TripsScreen({ navigation }) {
  const { itineraries, addItinerary, removeItinerary, reservations, cancelReservation, destinations } = useApp();
  const [name, setName] = useState('');

  const create = () => {
    if (!name.trim()) return;
    const id = addItinerary(name.trim());
    setName('');
    navigation.navigate('Itinerario', { id });
  };
  const total = reservations.reduce((s, r) => s + r.price, 0);

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 14 }} keyboardShouldPersistTaps="handled">
      <View style={s.row}>
        <TextInput style={s.input} placeholder="Nombre del nuevo itinerario" value={name} onChangeText={setName} />
        <Btn title="Crear" onPress={create} />
      </View>

      <Section title="🗺️ Mis itinerarios">
        {itineraries.length === 0 && <Text style={s.muted}>Aún no tienes itinerarios. Crea uno arriba.</Text>}
        {itineraries.map((it) => (
          <TouchableOpacity key={it.id} style={s.card} onPress={() => navigation.navigate('Itinerario', { id: it.id })}>
            <View style={{ flex: 1 }}>
              <Text style={s.bold}>{it.name}</Text>
              <Text style={s.muted}>{it.days.length} día(s) · {it.days.flat().length} destino(s)</Text>
            </View>
            <Text style={{ color: colors.danger }} onPress={() => Alert.alert('Eliminar', `¿Eliminar "${it.name}"?`, [{ text: 'No' }, { text: 'Sí', style: 'destructive', onPress: () => removeItinerary(it.id) }])}>Eliminar</Text>
          </TouchableOpacity>
        ))}
      </Section>

      <Section title="🎫 Mis reservas">
        {reservations.length === 0 && <Text style={s.muted}>No tienes reservas.</Text>}
        {reservations.map((r) => (
          <View key={r.id} style={s.card}>
            <View style={{ flex: 1 }}>
              <Text style={s.bold}>{r.name}</Text>
              <Text style={s.muted}>{r.kind} · {destinations.find((d) => d.id === r.destId)?.name} · ${r.price}</Text>
            </View>
            <Text style={{ color: colors.danger }} onPress={() => cancelReservation(r.id)}>Cancelar</Text>
          </View>
        ))}
        {reservations.length > 0 && <Text style={[s.bold, { textAlign: 'right' }]}>Total: ${total}</Text>}
      </Section>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  bold: { fontWeight: '700', color: colors.text },
  muted: { color: colors.muted, fontSize: 13 },
});
