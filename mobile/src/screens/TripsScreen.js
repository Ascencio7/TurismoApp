import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Input from '../components/Input';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { Btn, ReportCard, Section } from '../components/UI';
import { colors } from '../theme';
import { exportItinerariesReport, exportReservationsReport } from '../services/reportService';
import { FontAwesome } from '@expo/vector-icons';

const STATUS_STYLE = {
  Pendiente: { bg: '#FEF3C7', fg: '#B45309', icon: 'time-outline', label: 'Pendiente' },
  Confirmado: { bg: '#DCFCE7', fg: '#166534', icon: 'checkmark-circle-outline', label: 'Confirmada' },
  Cancelado: { bg: '#E5E7EB', fg: '#4B5563', icon: 'close-circle-outline', label: 'Cancelada' },
};
const fmtDate = (value) => (value
  ? new Date(`${value}T12:00:00`).toLocaleDateString('es-SV', { day: 'numeric', month: 'short', year: 'numeric' })
  : '');

export default function TripsScreen({ navigation }) {
  s = createStyles();
  const insets = useSafeAreaInsets();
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
  const activeReservations = reservations.filter((r) => r.status !== 'Cancelado');
  const total = activeReservations.reduce((sum, r) => sum + r.price, 0);
  const confirmRemoveItinerary = (itinerary) => Alert.alert(
    'Eliminar itinerario',
    `¿Quieres eliminar “${itinerary.name}”? Esta acción no se puede deshacer.`,
    [
      { text: 'Conservar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeItinerary(itinerary.id);
          } catch (error) {
            Alert.alert('No se eliminó el itinerario', error.message);
          }
        },
      },
    ],
  );
  const confirmCancelReservation = (reservation) => Alert.alert(
    'Cancelar reserva',
    `¿Quieres cancelar “${reservation.name}”?`,
    [
      { text: 'Conservar reserva', style: 'cancel' },
      {
        text: 'Cancelar reserva',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelReservation(reservation.id);
          } catch (error) {
            Alert.alert('No se canceló la reserva', error.message);
          }
        },
      },
    ],
  );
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
    <ScrollView style={s.page} contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
      <View style={s.hero}>
        <View style={s.heroIcon}><Ionicons name="map" size={23} color={colors.primary} /></View>
        <Text style={s.heroEyebrow}>TUS PLANES DE VIAJE</Text>
        <Text style={s.heroTitle}>Cada viaje empieza con una idea.</Text>
        <Text style={s.heroSubtitle}>Organiza itinerarios y mantén tus reservas en un solo lugar.</Text>
        <View style={s.statsRow}>
          <View style={s.stat}>
            <Text style={s.statValue}>{itineraries.length}</Text>
            <Text style={s.statLabel}>itinerarios</Text>
          </View>
          <View style={s.statDivider} />
          <View style={s.stat}>
            <Text style={s.statValue}>{activeReservations.length}</Text>
            <Text style={s.statLabel}>reservas</Text>
          </View>
          <View style={s.statDivider} />
          <View style={s.stat}>
            <Text style={s.statValue}>${total}</Text>
            <Text style={s.statLabel}>en reservas</Text>
          </View>
        </View>
      </View>

      <View style={s.createCard}>
        <View style={s.sectionHeading}>
          <View style={s.sectionIcon}><Ionicons name="add" size={20} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>Crea un itinerario</Text>
            <Text style={s.cardHint}>Ponle un nombre para empezar a planear.</Text>
          </View>
        </View>
        <Input
          style={s.input}
          placeholder="Ej. Fin de semana en la costa"
          placeholderTextColor={colors.muted}
          value={name}
          onChangeText={setName}
          editable={!saving}
        />
        <Btn title={saving ? 'Guardando…' : 'Crear itinerario'} onPress={create} disabled={saving || !name.trim()} />
      </View>

      <Section title="Mis itinerarios">
        {itineraries.length === 0 && (
          <View style={s.emptyCard}>
            <Ionicons name="map-outline" size={30} color={colors.primary} />
            <Text style={s.emptyTitle}>Aún no tienes itinerarios</Text>
            <Text style={s.muted}>Crea uno y agrega los destinos que quieras visitar.</Text>
          </View>
        )}
        {itineraries.map((it) => (
          <View key={it.id} style={s.card}>
            <TouchableOpacity style={s.cardMain} onPress={() => navigation.navigate('Itinerario', { id: it.id })}>
              <View style={s.itemIcon}><Ionicons name="map-outline" size={20} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.bold}>{it.name}</Text>
                <Text style={s.muted}>{it.days.length} día(s) · {it.days.flat().length} destino(s)</Text>
              </View>
              <Ionicons name="chevron-forward" size={19} color={colors.muted} />
            </TouchableOpacity>
            <TouchableOpacity
              style={s.deleteButton}
              onPress={() => confirmRemoveItinerary(it)}
              accessibilityRole="button"
              accessibilityLabel={`Eliminar itinerario ${it.name}`}
            >
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </TouchableOpacity>
          </View>
        ))}
      </Section>

      <Section title="Mis reservas">
        {reservations.length === 0 && (
          <View style={s.emptyCard}>
            <Ionicons name="ticket-outline" size={30} color={colors.primary} />
            <Text style={s.emptyTitle}>Tus reservas aparecerán aquí</Text>
            <Text style={s.muted}>Cuando reserves una experiencia, podrás consultarla en esta sección.</Text>
          </View>
        )}
        {reservations.map((r) => {
          const st = STATUS_STYLE[r.status] || STATUS_STYLE.Pendiente;
          const cancelled = r.status === 'Cancelado';
          const destName = r.destName || destinations.find((d) => d.id === r.destId)?.name || 'Destino';
          return (
            <View key={r.id} style={[s.resCard, cancelled && { opacity: 0.6 }]}>
              <View style={s.resTop}>
                <View style={[s.itemIcon, s.reservationIcon]}><Ionicons name="ticket-outline" size={20} color={colors.primary} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.bold}>{r.name}</Text>
                  <Text style={s.muted}>{r.kind} · {destName}</Text>
                </View>
                <View style={[s.resBadge, { backgroundColor: st.bg }]}>
                  <Ionicons name={st.icon} size={13} color={st.fg} />
                  <Text style={[s.resBadgeText, { color: st.fg }]}>{st.label}</Text>
                </View>
              </View>
              <View style={s.resMetaRow}>
                <View style={s.resMeta}>
                  <Ionicons name="calendar-outline" size={14} color={colors.muted} />
                  <Text style={s.resMetaText}>{fmtDate(r.date)}{r.endDate && r.endDate !== r.date ? ` → ${fmtDate(r.endDate)}` : ''}</Text>
                </View>
                <View style={s.resMeta}>
                  <Ionicons name="people-outline" size={14} color={colors.muted} />
                  <Text style={s.resMetaText}>{r.people} {r.people === 1 ? 'persona' : 'personas'}</Text>
                </View>
                <View style={s.resMeta}>
                  <Ionicons name="cash-outline" size={14} color={colors.muted} />
                  <Text style={s.resMetaText}>${Number(r.price).toFixed(2)}</Text>
                </View>
              </View>
              {!!r.guideUserId && <Text style={s.muted}>Guía: {r.guideName || 'asignado'} · {r.status === 'Pendiente' ? 'esperando su confirmación' : r.status === 'Confirmado' ? 'confirmó tu reserva' : 'no disponible'}</Text>}
              {!!r.notes && <Text style={s.muted}>Nota: {r.notes}</Text>}
              {!cancelled && (
                <TouchableOpacity style={s.cancelBtn} onPress={() => confirmCancelReservation(r)} accessibilityRole="button">
                  <Ionicons name="close-circle-outline" size={17} color={colors.danger} />
                  <Text style={s.cancelBtnText}>Cancelar reserva</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
      </Section>
      {user?.role === 'usuario' && (
        <Section title={<><FontAwesome name="newspaper-o" color={colors.primary} size={18} /> Mis reportes de viaje</>}>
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

let s;
const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  hero: { backgroundColor: colors.primary, borderRadius: 24, padding: 19, marginBottom: 18 },
  heroIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  heroEyebrow: { color: '#BDE4E0', fontSize: 10, letterSpacing: 1.1, fontWeight: '800' },
  heroTitle: { color: '#fff', fontSize: 22, lineHeight: 28, fontWeight: '800', marginTop: 5 },
  heroSubtitle: { color: '#E1F2EF', fontSize: 12, lineHeight: 18, marginTop: 5 },
  statsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 17, paddingTop: 13, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.22)' },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: '#fff', fontSize: 17, fontWeight: '800' },
  statLabel: { color: '#D5EEEE', fontSize: 10, marginTop: 2 },
  statDivider: { width: 1, height: 29, backgroundColor: 'rgba(255,255,255,0.24)' },
  createCard: { backgroundColor: colors.card, borderRadius: 18, padding: 15, borderWidth: 1, borderColor: colors.border, marginBottom: 4 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  sectionIcon: { width: 39, height: 39, borderRadius: 13, backgroundColor: '#E8F4F2', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  cardHint: { color: colors.muted, fontSize: 11, marginTop: 2 },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 13, paddingHorizontal: 13, paddingVertical: 12, color: colors.text, marginBottom: 10 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 16, padding: 10, marginBottom: 9, borderWidth: 1, borderColor: colors.border },
  cardMain: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  itemIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#E8F4F2', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  reservationIcon: { backgroundColor: '#FFF3E7' },
  deleteButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFF1F1', alignItems: 'center', justifyContent: 'center', marginLeft: 7 },
  bold: { fontWeight: '800', color: colors.text, fontSize: 14 },
  muted: { color: colors.muted, fontSize: 12, marginTop: 3 },
  emptyCard: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, alignItems: 'center', padding: 22, marginBottom: 8 },
  resCard: { backgroundColor: colors.card, borderRadius: 16, padding: 12, marginBottom: 9, borderWidth: 1, borderColor: colors.border },
  resTop: { flexDirection: 'row', alignItems: 'center' },
  resBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 12, marginLeft: 6 },
  resBadgeText: { fontSize: 11, fontWeight: '800' },
  resMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 10, marginBottom: 2 },
  resMeta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  resMetaText: { color: colors.text, fontSize: 12, fontWeight: '600' },
  cancelBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 10, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: colors.danger },
  cancelBtnText: { color: colors.danger, fontWeight: '700', fontSize: 13 },
  emptyTitle: { color: colors.text, fontSize: 14, fontWeight: '800', marginTop: 8, marginBottom: 2 },
});
