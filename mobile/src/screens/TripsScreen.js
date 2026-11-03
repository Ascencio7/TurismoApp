import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useApp } from '../context/AppContext';
import { Btn, ReportCard, Section } from '../components/UI';
import { colors } from '../theme';
import { exportItinerariesReport, exportReservationsReport } from '../services/reportService';
import Fontisto from 'react-native-vector-icons/Fontisto';
import Ionicons from 'react-native-vector-icons/Ionicons';
import FontAwesome from 'react-native-vector-icons/FontAwesome';

export default function TripsScreen({ navigation }) {
  const { itineraries, addItinerary, removeItinerary, reservations, cancelReservation, destinations, user } = useApp();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const create = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const id = await addItinerary(name.trim());
      setName('');
      navigation.navigate('Itinerario', { id });
    } catch (error) {
      Alert.alert('No se creó el itinerario', error.message);
    } finally {
      setSaving(false);
    }
  };
  const total = reservations.reduce((s, r) => s + r.price, 0);
  const downloadReservations = async (format) => {
    try {
      await exportReservationsReport({
        reservations,
        destinations,
        format,
        userName: user?.name || user?.nombreCompleto || 'Viajero',
      });
    } catch (error) {
      Alert.alert('No se generó el reporte', error.message || 'No se pudo descargar el reporte de reservas.');
    }
  };
  const downloadItineraries = async (format) => {
    try {
      await exportItinerariesReport({
        itineraries,
        destinations,
        format,
        userName: user?.name || user?.nombreCompleto || 'Viajero',
      });
    } catch (error) {
      Alert.alert('No se generó el reporte', error.message || 'No se pudo descargar el reporte de itinerarios.');
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 14 }} keyboardShouldPersistTaps="handled">
      <View style={s.row}>
        <TextInput style={s.input} placeholder="Nombre del nuevo itinerario" value={name} onChangeText={setName} />
        <Btn title={saving ? 'Guardando…' : 'Crear'} onPress={create} disabled={saving} />
      </View>

      <Section
        title={
          <>
            <Fontisto name="map" color="#000" size={18} /> Mis itinerarios
          </>
        }
      >
        {itineraries.length === 0 && <Text style={s.muted}>Aún no tienes itinerarios. Crea uno arriba.</Text>}
        {itineraries.map((it) => (
          <TouchableOpacity key={it.id} style={s.card} onPress={() => navigation.navigate('Itinerario', { id: it.id })}>
            <View style={{ flex: 1 }}>
              <Text style={s.bold}>{it.name}</Text>
              <Text style={s.muted}>{it.days.length} día(s) · {it.days.flat().length} destino(s)</Text>
            </View>
            <Text style={{ color: colors.danger }} onPress={() => Alert.alert('Eliminar', `¿Eliminar "${it.name}"?`, [{ text: 'No' }, {
              text: 'Sí', style: 'destructive', onPress: async () => {
                try {
                  await removeItinerary(it.id);
                } catch (error) {
                  Alert.alert('No se eliminó', error.message);
                }
              }
            }])}>Eliminar</Text>
          </TouchableOpacity>
        ))}
      </Section>

      <Section
        title={
          <>
            <Ionicons name="ticket-outline" color="#000" size={24} /> Mis reservas
          </>
        }
      >
        {reservations.length === 0 && <Text style={s.muted}>No tienes reservas.</Text>}
        {reservations.map((r) => (
          <View key={r.id} style={s.card}>
            <View style={{ flex: 1 }}>
              <Text style={s.bold}>{r.name}</Text>
              <Text style={s.muted}>{r.kind} · {destinations.find((d) => d.id === r.destId)?.name} · ${r.price}</Text>
            </View>
            <Text style={{ color: colors.danger }} onPress={async () => {
              try {
                await cancelReservation(r.id);
              } catch (error) {
                Alert.alert('No se canceló', error.message);
              }
            }}>Cancelar</Text>
          </View>
        ))}
        {reservations.length > 0 && <Text style={[s.bold, { textAlign: 'right', marginBottom: 8 }]}>Total: ${total}</Text>}
      </Section>
      {user?.role === 'usuario' && (
        <Section
          title={
            <>
              <FontAwesome name="newspaper-o" color="#000" size={20} /> Mis reportes de viaje
            </>
          }
        >
          <ReportCard
            title="Reporte de itinerarios"
            description="Tus planes de viaje, destinos y rutas organizados por día."
            icon="map-outline"
            onPdf={() => downloadItineraries('pdf')}
            onCsv={() => downloadItineraries('csv')}
          />
          <ReportCard
            title="Reporte de reservas"
            description="El resumen de tus reservas y sus costos."
            icon="ticket-outline"
            onPdf={() => downloadReservations('pdf')}
            onCsv={() => downloadReservations('csv')}
          />
        </Section>
      )}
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
