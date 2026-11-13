import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

export const toDateValue = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const fromDateValue = (value) => new Date(`${value}T12:00:00`);
export const prettyDate = (value) =>
  fromDateValue(value).toLocaleDateString('es-SV', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

// Campo de fecha con calendario desplegable. value = 'YYYY-MM-DD'. minValue evita fechas pasadas.
export default function DateField({ label, value, onChange, minValue }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => {
    const d = fromDateValue(value);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const year = month.getFullYear();
  const m = month.getMonth();
  const firstWeekday = (new Date(year, m, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, m + 1, 0).getDate();

  return (
    <View style={{ marginTop: 10 }}>
      {!!label && <Text style={[styles.label, { color: colors.text }]}>{label}</Text>}
      <TouchableOpacity
        style={[styles.button, { backgroundColor: colors.bg, borderColor: colors.border }]}
        onPress={() => {
          const d = fromDateValue(value);
          setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
          setOpen((v) => !v);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${label || 'Fecha'}: ${prettyDate(value)}`}
      >
        <Text style={{ color: colors.text, flex: 1, textTransform: 'capitalize' }}>{prettyDate(value)}</Text>
        <Ionicons name="calendar-outline" size={20} color={colors.primary} />
      </TouchableOpacity>

      {open && (
        <View style={[styles.calendar, { backgroundColor: colors.bg, borderColor: colors.border }]}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setMonth(new Date(year, m - 1, 1))} hitSlop={10} accessibilityLabel="Mes anterior">
              <Ionicons name="chevron-back" size={22} color={colors.primary} />
            </TouchableOpacity>
            <Text style={{ color: colors.text, fontWeight: '700', textTransform: 'capitalize' }}>
              {month.toLocaleDateString('es-SV', { month: 'long', year: 'numeric' })}
            </Text>
            <TouchableOpacity onPress={() => setMonth(new Date(year, m + 1, 1))} hitSlop={10} accessibilityLabel="Mes siguiente">
              <Ionicons name="chevron-forward" size={22} color={colors.primary} />
            </TouchableOpacity>
          </View>
          <View style={styles.grid}>
            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((w, i) => (
              <Text key={`w${i}`} style={[styles.weekday, { color: colors.muted }]}>{w}</Text>
            ))}
            {Array.from({ length: firstWeekday }, (_, i) => <View key={`e${i}`} style={styles.day} />)}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const v = toDateValue(new Date(year, m, i + 1));
              const disabled = !!minValue && v < minValue;
              const selected = v === value;
              return (
                <TouchableOpacity
                  key={v}
                  disabled={disabled}
                  style={[styles.day, selected && { backgroundColor: colors.primary, borderRadius: 10 }]}
                  onPress={() => { onChange(v); setOpen(false); }}
                >
                  <Text style={{ color: selected ? '#fff' : disabled ? colors.border : colors.text, fontWeight: selected ? '800' : '400' }}>
                    {i + 1}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, fontWeight: '700', marginBottom: 4 },
  button: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12 },
  calendar: { borderWidth: 1, borderRadius: 12, padding: 10, marginTop: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 11, fontWeight: '700', marginBottom: 4 },
  day: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
});
