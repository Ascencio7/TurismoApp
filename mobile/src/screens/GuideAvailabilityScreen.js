import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { Btn } from '../components/UI';
import { colors } from '../theme';

import Input from '../components/Input';
const GUIDE_PRIMARY = colors.primary;

const STATUS_OPTIONS = [
  { label: 'Disponible', color: '#166534', bg: '#DCFCE7', border: '#BBF7D0' },
  { label: 'Reservado', color: '#0369A1', bg: '#E0F2FE', border: '#BAE6FD' },
  { label: 'Bloqueado', color: '#991B1B', bg: '#FEE2E2', border: '#FECACA' },
];

export default function GuideAvailabilityScreen() {
  s = createStyles();
  const {
    guideAvailability,
    addGuideAvailability,
    deleteGuideAvailability,
    reloadGuideData,
  } = useApp();

  const [currentMonth, setCurrentMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedDateStr, setSelectedDateStr] = useState(new Date().toISOString().slice(0, 10));
  const [selectedStatus, setSelectedStatus] = useState('Disponible');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await reloadGuideData?.();
    } finally {
      setRefreshing(false);
    }
  };

  const availabilityMap = useMemo(() => {
    const map = new Map();
    (guideAvailability || []).forEach((item) => {
      if (item.date) {
        const dStr = new Date(item.date).toISOString().slice(0, 10);
        map.set(dStr, item);
      }
    });
    return map;
  }, [guideAvailability]);

  // Días del mes para el calendario
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const startingDayOfWeek = firstDay.getDay(); // 0 domingo, 1 lunes...
    const totalDays = lastDay.getDate();

    const days = [];
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push({ blank: true, key: `blank-${i}` });
    }
    for (let day = 1; day <= totalDays; day++) {
      const dateObj = new Date(year, month, day);
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const record = availabilityMap.get(dateStr);
      days.push({
        blank: false,
        day,
        dateStr,
        record,
        key: dateStr,
      });
    }
    return days;
  }, [currentMonth, availabilityMap]);

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const openAddForDate = (dateStr) => {
    const existing = availabilityMap.get(dateStr);
    setSelectedDateStr(dateStr);
    setSelectedStatus(existing ? existing.status : 'Disponible');
    setNotes(existing ? existing.notes : '');
    setModalVisible(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await addGuideAvailability({
        fecha: new Date(selectedDateStr).toISOString(),
        estado: selectedStatus,
        notas: notes.trim(),
      });
      setModalVisible(false);
      Alert.alert('Guardado', `La fecha ${selectedDateStr} se ha guardado como "${selectedStatus}".`);
    } catch (err) {
      Alert.alert('Error', err.message || 'No se pudo guardar la disponibilidad.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item) => {
    Alert.alert(
      'Eliminar registro de agenda',
      `¿Deseas quitar la fecha ${new Date(item.date).toLocaleDateString('es-SV')} de tu agenda?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteGuideAvailability(item.id);
            } catch (err) {
              Alert.alert('Error', err.message);
            }
          },
        },
      ]
    );
  };

  // Lista ordenada de fechas programadas
  const sortedAvailability = useMemo(() => {
    return [...(guideAvailability || [])].sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [guideAvailability]);

  const monthLabel = currentMonth.toLocaleDateString('es-SV', { month: 'long', year: 'numeric' });

  return (
    <View style={s.page}>
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[GUIDE_PRIMARY]} />}
      >
        {/* Leyenda y Botón Superior */}
        <View style={s.topBar}>
          <View style={s.legendRow}>
            <View style={s.legendItem}>
              <View style={[s.legendDot, { backgroundColor: '#22C55E' }]} />
              <Text style={s.legendText}>Disponible</Text>
            </View>
            <View style={s.legendItem}>
              <View style={[s.legendDot, { backgroundColor: '#0EA5E9' }]} />
              <Text style={s.legendText}>Reservado</Text>
            </View>
            <View style={s.legendItem}>
              <View style={[s.legendDot, { backgroundColor: '#EF4444' }]} />
              <Text style={s.legendText}>Bloqueado</Text>
            </View>
          </View>
          <TouchableOpacity
            style={s.btnNewDate}
            onPress={() => openAddForDate(new Date().toISOString().slice(0, 10))}
          >
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={s.btnNewDateText}>Programar día</Text>
          </TouchableOpacity>
        </View>

        {/* Tarjeta del Calendario */}
        <View style={s.calendarCard}>
          <View style={s.calendarHeader}>
            <TouchableOpacity style={s.monthNavBtn} onPress={handlePrevMonth}>
              <Ionicons name="chevron-back" size={20} color={GUIDE_PRIMARY} />
            </TouchableOpacity>
            <Text style={s.monthTitle}>{monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}</Text>
            <TouchableOpacity style={s.monthNavBtn} onPress={handleNextMonth}>
              <Ionicons name="chevron-forward" size={20} color={GUIDE_PRIMARY} />
            </TouchableOpacity>
          </View>

          {/* Días de la semana */}
          <View style={s.weekHeader}>
            {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((d) => (
              <Text key={d} style={s.weekDayText}>{d}</Text>
            ))}
          </View>

          {/* Rejilla de días */}
          <View style={s.daysGrid}>
            {calendarDays.map((item) => {
              if (item.blank) {
                return <View key={item.key} style={s.dayCellBlank} />;
              }
              const isScheduled = !!item.record;
              const status = item.record?.status;
              const isToday = item.dateStr === new Date().toISOString().slice(0, 10);
              return (
                <TouchableOpacity
                  key={item.key}
                  style={[s.dayCell, isToday && s.dayCellToday, isScheduled && s.dayCellScheduled]}
                  onPress={() => openAddForDate(item.dateStr)}
                  activeOpacity={0.7}
                >
                  <Text style={[s.dayNumText, isToday && s.dayNumTodayText]}>{item.day}</Text>
                  {isScheduled && (
                    <View
                      style={[
                        s.dayDot,
                        status === 'Disponible'
                          ? { backgroundColor: '#22C55E' }
                          : status === 'Reservado'
                          ? { backgroundColor: '#0EA5E9' }
                          : { backgroundColor: '#EF4444' },
                      ]}
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={s.calendarHint}>💡 Toca cualquier día para cambiar su estado o agregar notas.</Text>
        </View>

        {/* Lista de Registros de Agenda */}
        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>Fechas en tu Agenda ({sortedAvailability.length})</Text>
        </View>

        {sortedAvailability.length === 0 ? (
          <View style={s.emptyBox}>
            <Ionicons name="calendar-outline" size={44} color="#9CA3AF" />
            <Text style={s.emptyTitle}>Agenda vacía</Text>
            <Text style={s.emptyDesc}>
              No tienes días programados en tu agenda. Toca en el calendario o en "Programar día" para agregar disponibilidad o bloqueos.
            </Text>
          </View>
        ) : (
          sortedAvailability.map((item) => {
            const opt = STATUS_OPTIONS.find((o) => o.label === item.status) || STATUS_OPTIONS[0];
            return (
              <View key={item.id} style={s.agendaCard}>
                <View style={[s.statusPill, { backgroundColor: opt.bg, borderColor: opt.border }]}>
                  <Text style={[s.statusPillText, { color: opt.color }]}>{item.status}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={s.agendaDateText}>
                    {new Date(item.date).toLocaleDateString('es-SV', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </Text>
                  {!!item.notes ? (
                    <Text style={s.agendaNotesText}>📝 {item.notes}</Text>
                  ) : (
                    <Text style={[s.agendaNotesText, { fontStyle: 'italic', color: colors.muted }]}>
                      Sin notas adicionales
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  style={s.deleteBtn}
                  onPress={() => handleDelete(item)}
                  accessibilityRole="button"
                >
                  <Ionicons name="trash-outline" size={19} color="#DC2626" />
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Modal para Agregar o Modificar Fecha */}
      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={s.modalOverlay}>
          <ScrollView style={s.modalBox} contentContainerStyle={{ paddingBottom: 6 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Programar Fecha</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <Text style={s.modalDatePreview}>
              📅 {selectedDateStr}
            </Text>

            <Text style={s.fieldLabel}>Estado para este día:</Text>
            <View style={s.statusSelectRow}>
              {STATUS_OPTIONS.map((opt) => {
                const selected = selectedStatus === opt.label;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    style={[
                      s.statusOptionBtn,
                      selected && { backgroundColor: opt.bg, borderColor: opt.color },
                    ]}
                    onPress={() => setSelectedStatus(opt.label)}
                  >
                    <View style={[s.statusOptionDot, { backgroundColor: opt.color }]} />
                    <Text style={[s.statusOptionText, selected && { color: opt.color, fontWeight: '800' }]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={s.fieldLabel}>Notas o motivo (opcional):</Text>
            <Input
              style={s.modalInput}
              placeholder="Ej. Tour privado al volcán, día de descanso, etc."
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
              placeholderTextColor="#9CA3AF"
            />

            <View style={s.modalActions}>
              <Btn title="Cancelar" kind="ghost" onPress={() => setModalVisible(false)} style={{ flex: 1 }} />
              <Btn
                title={saving ? 'Guardando…' : 'Guardar en Agenda'}
                onPress={handleSave}
                disabled={saving}
                style={{ flex: 1.4, backgroundColor: GUIDE_PRIMARY }}
              />
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

let s;
const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  legendRow: { flexDirection: 'row', gap: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  btnNewDate: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: GUIDE_PRIMARY,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    gap: 4,
  },
  btnNewDateText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  calendarCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 16,
    shadowColor: '#102A43',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  monthNavBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#E5F4EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  weekHeader: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingBottom: 6,
  },
  weekDayText: { width: '14.28%', textAlign: 'center', fontSize: 12, color: colors.muted, fontWeight: '700' },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellBlank: { width: '14.28%', height: 44 },
  dayCell: {
    width: '14.28%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  dayCellToday: {
    borderWidth: 1,
    borderColor: GUIDE_PRIMARY,
    backgroundColor: '#F0FDF4',
  },
  dayCellScheduled: {
    backgroundColor: colors.card,
  },
  dayNumText: { fontSize: 13, fontWeight: '600', color: colors.text },
  dayNumTodayText: { color: GUIDE_PRIMARY, fontWeight: '800' },
  dayDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 2,
  },
  calendarHint: {
    fontSize: 11,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  sectionHeader: { marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  emptyBox: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: 8 },
  emptyDesc: { fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 4, lineHeight: 18 },
  agendaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusPillText: { fontSize: 11, fontWeight: '800' },
  agendaDateText: { fontSize: 13, fontWeight: '700', color: colors.text, textTransform: 'capitalize' },
  agendaNotesText: { fontSize: 12, color: colors.muted, marginTop: 2 },
  deleteBtn: { padding: 6 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 18,
  },
  modalBox: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    maxHeight: '90%',
    flexGrow: 0,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  modalDatePreview: {
    fontSize: 14,
    fontWeight: '700',
    color: GUIDE_PRIMARY,
    marginBottom: 14,
  },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 6 },
  statusSelectRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  statusOptionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    gap: 5,
  },
  statusOptionDot: { width: 8, height: 8, borderRadius: 4 },
  statusOptionText: { fontSize: 12, color: colors.text, fontWeight: '600' },
  modalInput: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: colors.text,
    minHeight: 70,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  modalActions: { flexDirection: 'row', gap: 10 },
});
