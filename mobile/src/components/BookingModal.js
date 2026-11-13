import React, { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import BottomSheet from './BottomSheet';
import DateField, { fromDateValue, toDateValue } from './DateField';
import Input from './Input';
import { Btn } from './UI';
import { colors } from '../theme';

const nightsBetween = (start, end) => Math.max(1, Math.round((fromDateValue(end) - fromDateValue(start)) / 86400000));

// Formulario de reserva: fechas, personas, notas y total estimado.
// item = { name, price, tourId? }, kind = 'Alojamiento' | 'Actividad' | 'Tour'
export default function BookingModal({ visible, onClose, kind, item, destName, onConfirm }) {
  const today = toDateValue(new Date());
  const tomorrow = toDateValue(new Date(Date.now() + 86400000));
  const [start, setStart] = useState(tomorrow);
  const [end, setEnd] = useState(toDateValue(new Date(Date.now() + 2 * 86400000)));
  const [people, setPeople] = useState(2);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const isLodging = kind === 'Alojamiento';

  useEffect(() => {
    if (visible) { setStart(tomorrow); setEnd(toDateValue(new Date(Date.now() + 2 * 86400000))); setPeople(2); setNotes(''); }
  }, [visible, item?.name]);

  // Si la salida queda antes de la entrada, la corrige.
  useEffect(() => { if (end <= start) setEnd(toDateValue(new Date(fromDateValue(start).getTime() + 86400000))); }, [start]);

  const nights = isLodging ? nightsBetween(start, end) : 1;
  const total = useMemo(() => {
    const price = Number(item?.price) || 0;
    return isLodging ? price * nights : price * people; // alojamiento: por noche · tour/actividad: por persona
  }, [item, nights, people, isLodging]);

  if (!item) return null;

  const submit = async () => {
    setSaving(true);
    try {
      await onConfirm({
        start, end: isLodging ? end : null, people, notes: notes.trim(), total,
      });
    } catch (error) {
      Alert.alert('No se guardó la reserva', error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={() => !saving && onClose()}>
      <Text style={[styles.h, { color: colors.text }]}>Reservar</Text>
      <Text style={{ color: colors.text, fontWeight: '700' }}>{item.name}</Text>
      <Text style={{ color: colors.muted, marginBottom: 4 }}>{kind} · {destName}</Text>

      <DateField label={isLodging ? 'Fecha de entrada' : 'Fecha de la visita'} value={start} minValue={today} onChange={setStart} />
      {isLodging && <DateField label="Fecha de salida" value={end} minValue={start} onChange={setEnd} />}

      <Text style={[styles.label, { color: colors.text }]}>{isLodging ? 'Huéspedes' : 'Personas'}</Text>
      <View style={styles.counter}>
        <TouchableOpacity style={[styles.round, { borderColor: colors.border }]} onPress={() => setPeople((p) => Math.max(1, p - 1))} accessibilityLabel="Menos personas">
          <Ionicons name="remove" size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={[styles.count, { color: colors.text }]}>{people}</Text>
        <TouchableOpacity style={[styles.round, { borderColor: colors.border }]} onPress={() => setPeople((p) => Math.min(30, p + 1))} accessibilityLabel="Más personas">
          <Ionicons name="add" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <Text style={[styles.label, { color: colors.text }]}>Notas para el anfitrión o guía (opcional)</Text>
      <Input
        style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.border, minHeight: 70, textAlignVertical: 'top' }]}
        value={notes}
        onChangeText={setNotes}
        multiline
        maxLength={300}
        placeholder="Alergias, hora preferida, necesidades especiales…"
      />

      <View style={[styles.summary, { backgroundColor: colors.bg, borderColor: colors.border }]}>
        <Text style={{ color: colors.muted }}>
          {isLodging ? `${nights} noche(s) × $${item.price}` : `${people} persona(s) × $${item.price}`}
        </Text>
        <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800' }}>${total.toFixed(2)}</Text>
      </View>
      {kind === 'Tour' && <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>El guía debe confirmar tu reserva. Te avisaremos en Alertas.</Text>}

      <Btn title={saving ? 'Reservando…' : 'Confirmar reserva'} onPress={submit} disabled={saving} style={{ marginTop: 14 }} />
      <Btn title="Cancelar" kind="ghost" onPress={onClose} disabled={saving} style={{ marginTop: 8 }} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  h: { fontSize: 20, fontWeight: '800', marginBottom: 6 },
  label: { fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 4 },
  counter: { flexDirection: 'row', alignItems: 'center' },
  round: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  count: { fontSize: 20, fontWeight: '800', minWidth: 54, textAlign: 'center' },
  input: { borderWidth: 1, borderRadius: 10, padding: 12 },
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 16 },
});
