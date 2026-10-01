import React from 'react';
import { Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { colors } from '../theme';

export const Chip = ({ label, active, onPress }) => (
  <TouchableOpacity onPress={onPress} style={[s.chip, active && s.chipOn]}>
    <Text style={[s.chipTxt, active && { color: '#fff' }]}>{label}</Text>
  </TouchableOpacity>
);

export const Btn = ({ title, onPress, kind = 'primary', style, disabled = false }) => (
  <TouchableOpacity disabled={disabled} onPress={onPress} style={[s.btn, kind === 'ghost' && s.btnGhost, kind === 'danger' && { backgroundColor: colors.danger }, disabled && { opacity: 0.55 }, style]}>
    <Text style={[s.btnTxt, kind === 'ghost' && { color: colors.primary }]}>{title}</Text>
  </TouchableOpacity>
);

export const Stars = ({ value = 0, size = 16, onChange }) => (
  <View style={{ flexDirection: 'row' }}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Text key={n} onPress={onChange ? () => onChange(n) : undefined} style={{ fontSize: size, color: n <= Math.round(value) ? colors.star : '#CBD2D9' }}>★</Text>
    ))}
  </View>
);

export const Section = ({ title, children }) => (
  <View style={{ marginTop: 16 }}>
    <Text style={s.section}>{title}</Text>
    {children}
  </View>
);

export const DestinationCard = ({ dest, rating, onPress, faved }) => (
  <TouchableOpacity onPress={onPress} style={s.card}>
    <View style={[s.cover, { backgroundColor: dest.color }]}>
      <Text style={{ fontSize: 44 }}>{dest.emoji}</Text>
    </View>
    <View style={{ flex: 1, padding: 12 }}>
      <Text style={s.title}>{dest.name} {faved ? '❤️' : ''}</Text>
      <Text style={s.muted}>{dest.city}, {dest.country}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
        <Stars value={rating} />
        <Text style={[s.muted, { marginLeft: 6 }]}>{rating.toFixed(1)} · {dest.budget}</Text>
      </View>
      <Text style={s.muted} numberOfLines={1}>{dest.types.join(' · ')}</Text>
    </View>
  </TouchableOpacity>
);

export const s = StyleSheet.create({
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', marginRight: 8, marginBottom: 8 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipTxt: { color: colors.text, fontSize: 13 },
  btn: { backgroundColor: colors.primary, paddingVertical: 12, borderRadius: 10, alignItems: 'center', paddingHorizontal: 16 },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.primary },
  btnTxt: { color: '#fff', fontWeight: '600' },
  section: { fontSize: 17, fontWeight: '700', color: colors.text, marginBottom: 8 },
  card: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 12, marginBottom: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  cover: { width: 92, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  muted: { color: colors.muted, fontSize: 13 },
});
