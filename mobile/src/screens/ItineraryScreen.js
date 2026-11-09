import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Modal, TouchableOpacity, Alert } from 'react-native';
import { useApp } from '../context/AppContext';
import { Btn, ReportCard } from '../components/UI';
import { colors } from '../theme';
import { exportItineraryReport } from '../services/reportService';
import { Ionicons } from '@expo/vector-icons';

export default function ItineraryScreen({ route, navigation }) {
  s = createStyles();
  const { itineraries, destinations, addDay, addToDay, removeFromDay, user } = useApp();
  const it = itineraries.find((i) => i.id === route.params.id);
  const [pick, setPick] = useState(null); // índice del día donde se agrega
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (it) navigation.setOptions({ title: it.name }); }, [it?.name]);
  if (!it) return null;

  const byId = (id) => destinations.find((d) => d.id === id);
  const saveChange = async (change, afterSave) => {
    setSaving(true);
    try {
      await change();
      afterSave?.();
    } catch (error) {
      Alert.alert('No se guardó el itinerario', error.message);
    } finally {
      setSaving(false);
    }
  };
  const downloadReport = async (format) => {
    try {
      await exportItineraryReport({
        itinerary: it,
        destinations,
        format,
        userName: user?.name || user?.nombreCompleto || 'Viajero',
      });
    } catch (error) {
      Alert.alert('No se generó el reporte', error.message || 'No se pudo descargar el reporte del itinerario.');
    }
  };
  const confirmRemoveDestination = (dayIndex, destinationIndex, destinationName) => Alert.alert(
    'Quitar destino',
    `¿Quieres quitar ${destinationName} de este día?`,
    [
      { text: 'Conservar', style: 'cancel' },
      {
        text: 'Quitar',
        style: 'destructive',
        onPress: () => saveChange(() => removeFromDay(it.id, dayIndex, destinationIndex)),
      },
    ],
  );

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 14, paddingBottom: 40 }}>
      {it.days.map((day, n) => (
        <View key={n} style={s.day}>
          <Text style={s.h}>Día {n + 1}</Text>
          {day.length === 0 && <Text style={s.muted}>Sin destinos todavía.</Text>}
          {day.map((id, idx) => {
            const d = byId(id);
            return (
              <View key={idx} style={s.item}>
                <View style={{ flex: 1 }}>
                  {d ? (
                    <>
                      <Text style={s.bold}><Ionicons name="location-sharp" color="#c51e1e" size={20} /> {d.name}</Text>
                      {d.activities.length > 0 && <Text style={s.muted}><Ionicons name="bulb-outline" color={colors.accent} size={16} />{' '}
                        Sugerido: {d.activities.map((a) => a.name).join(' · ')}</Text>}
                    </>
                  ) : (
                    <Text style={s.muted}>Destino no disponible (eliminado o sin conexión)</Text>
                  )}
                </View>
                <Text
                  style={{ color: colors.danger }}
                  onPress={() => confirmRemoveDestination(n, idx, d?.name || 'este destino')}
                >
                  Quitar
                </Text>
              </View>
            );
          })}
          <Btn title="+ Agregar destino" kind="ghost" onPress={() => setPick(n)} style={{ marginTop: 6 }} />
        </View>
      ))}
      <Btn title={saving ? 'Guardando…' : '+ Agregar día'} disabled={saving} onPress={() => saveChange(() => addDay(it.id))} />
      {user?.role === 'usuario' && (
        <ReportCard
          title="Reporte del itinerario"
          description="Guarda o comparte el plan de viaje en el formato que prefieras."
          icon="map-outline"
          onPdf={() => downloadReport('pdf')}
          onCsv={() => downloadReport('csv')}
        />
      )}

      <Modal visible={pick !== null} transparent animationType="slide" onRequestClose={() => setPick(null)}>
        <View style={s.overlay}>
          <View style={s.sheet}>
            <Text style={s.h}>Elige un destino</Text>
            <ScrollView style={{ maxHeight: 380 }}>
              {destinations.map((d) => (
                <TouchableOpacity key={d.id} style={s.opt} onPress={() => saveChange(() => addToDay(it.id, pick, d.id), () => setPick(null))}>
                  <Text style={s.bold}>{d.emoji} {d.name}</Text>
                  <Text style={s.muted}>{d.city}, {d.country}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Btn title="Cerrar" kind="ghost" onPress={() => setPick(null)} style={{ marginTop: 8 }} />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

let s;
const createStyles = () => StyleSheet.create({
  day: { backgroundColor: colors.card, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  h: { fontSize: 17, fontWeight: '700', marginBottom: 8, color: colors.text },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderColor: colors.border },
  bold: { fontWeight: '700', color: colors.text },
  muted: { color: colors.muted, fontSize: 13 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, padding: 18, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  opt: { padding: 12, borderBottomWidth: 1, borderColor: colors.border },
});
