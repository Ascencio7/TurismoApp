import React from 'react';
import { Text, TouchableOpacity, View, StyleSheet, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

export const Chip = ({ label, active, onPress }) => {
  const s = createStyles();
  return (
    <TouchableOpacity onPress={onPress} style={[s.chip, active && s.chipOn]}>
      <Text style={[s.chipTxt, active && { color: '#fff' }]}>{label}</Text>
    </TouchableOpacity>
  );
};

export const Btn = ({ title, onPress, kind = 'primary', style, disabled = false }) => {
  const s = createStyles();
  return (
    <TouchableOpacity disabled={disabled} onPress={onPress} style={[s.btn, kind === 'ghost' && s.btnGhost, kind === 'danger' && { backgroundColor: colors.danger }, disabled && { opacity: 0.55 }, style]}>
      <Text style={[s.btnTxt, kind === 'ghost' && { color: colors.primary }]}>{title}</Text>
    </TouchableOpacity>
  );
};

export const ReportCard = ({ title, description, icon = 'document-text-outline', onPdf, onCsv }) => {
  const s = createStyles();
  return (
    <View style={s.reportCard}>
      <View style={s.reportCardHeader}>
        <View style={s.reportCardIcon}>
          <Ionicons name={icon} size={22} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.reportCardTitle}>{title}</Text>
          <Text style={s.reportCardDescription}>{description}</Text>
        </View>
      </View>
      <View style={s.reportCardActions}>
        <TouchableOpacity
          style={[s.reportAction, s.reportPdfAction]}
          onPress={onPdf}
          accessibilityRole="button"
          accessibilityLabel={`Descargar ${title} en PDF`}
        >
          <Ionicons name="document-text-outline" size={18} color="#fff" />
          <Text style={s.reportActionText}>PDF</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.reportAction, s.reportCsvAction]}
          onPress={onCsv}
          accessibilityRole="button"
          accessibilityLabel={`Descargar ${title} en CSV`}
        >
          <Ionicons name="grid-outline" size={18} color="#fff" />
          <Text style={s.reportActionText}>Excel / CSV</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export const Stars = ({ value = 0, size = 16, onChange }) => (
  <View style={{ flexDirection: 'row' }}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Text key={n} onPress={onChange ? () => onChange(n) : undefined} style={{ fontSize: size, color: n <= Math.round(value) ? colors.star : '#CBD2D9' }}>★</Text>
    ))}
  </View>
);

export const Section = ({ title, children }) => {
  const s = createStyles();
  return (
    <View style={{ marginTop: 16 }}>
      <Text style={s.section}>{title}</Text>
      {children}
    </View>
  );
};

// Ícono según el tipo de destino (se usa cuando no hay foto)
const ICONS = [
  ['Playas', 'water'], ['Surf', 'water'], ['Lagos', 'boat'], ['Volcanes', 'flame'], ['Montañas', 'trail-sign'],
  ['Naturaleza', 'leaf'], ['Monumentos históricos', 'business'], ['Museos', 'library'], ['Café', 'cafe'], ['Pueblos', 'home'],
];
export const destIcon = (dest) => ICONS.find(([k]) => [...(dest.interests || []), ...(dest.types || [])].includes(k))?.[1] || 'location';

export const Cover = ({ dest, height = 150, iconSize = 46, children }) => {
  const s = createStyles();
  return (
    <View style={[s.cover, { height, backgroundColor: dest.color }]}>
      {dest.image
        ? <Image source={{ uri: dest.image }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        : <Ionicons name={destIcon(dest)} size={iconSize} color="rgba(255,255,255,.9)" />}
      {children}
    </View>
  );
};

export const DestinationCard = ({ dest, rating, onPress, faved, compact }) => {
  const s = createStyles();
  return (
    <TouchableOpacity onPress={onPress} style={[s.card, compact && { marginBottom: 0 }]} activeOpacity={0.85}>
      <Cover dest={dest} height={compact ? 120 : 150}>
        <View style={s.coverTop}>
          {dest.budget && dest.budget !== 'Sin dato' ? <Text style={s.badge}>{dest.budget}</Text> : <View />}
          {faved && <View style={s.heart}><Ionicons name="heart" size={16} color={colors.danger} /></View>}
        </View>
      </Cover>
      <View style={{ padding: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[s.title, { flex: 1 }]} numberOfLines={1}>{dest.name}</Text>
          <View style={s.ratingPill}>
            <Ionicons name="star" size={12} color={colors.star} />
            <Text style={s.ratingTxt}>{rating > 0 ? rating.toFixed(1) : 'Nuevo'}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
          <Ionicons name="location-outline" size={13} color={colors.muted} />
          <Text style={[s.muted, { marginLeft: 3, flex: 1 }]} numberOfLines={1}>{dest.city}</Text>
        </View>
        {!compact && dest.types.length > 0 && (
          <Text style={[s.muted, { marginTop: 6 }]} numberOfLines={1}>{dest.types.join(' · ')}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
};

const createStyles = () => StyleSheet.create({
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, marginRight: 8, marginBottom: 8 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipTxt: { color: colors.text, fontSize: 13 },
  btn: { backgroundColor: colors.primary, paddingVertical: 12, borderRadius: 10, alignItems: 'center', paddingHorizontal: 16 },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.primary },
  btnTxt: { color: '#fff', fontWeight: '600' },
  reportCard: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 10, shadowColor: '#102A43', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  reportCardHeader: { flexDirection: 'row', alignItems: 'center' },
  reportCardIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#E5F4F3', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  reportCardTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  reportCardDescription: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 2 },
  reportCardActions: { flexDirection: 'row', marginTop: 12, gap: 9 },
  reportAction: { flex: 1, minHeight: 44, borderRadius: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 8 },
  reportPdfAction: { backgroundColor: colors.primary },
  reportCsvAction: { backgroundColor: '#137547' },
  reportActionText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  section: { fontSize: 17, fontWeight: '700', color: colors.text, marginBottom: 8 },
  card: { backgroundColor: colors.card, borderRadius: 16, marginBottom: 14, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  cover: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  coverTop: { position: 'absolute', top: 10, left: 10, right: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { backgroundColor: 'rgba(0,0,0,.55)', color: '#fff', fontSize: 12, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, overflow: 'hidden' },
  heart: { backgroundColor: colors.card, borderRadius: 14, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  ratingPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF7E0', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 8 },
  ratingTxt: { marginLeft: 4, fontSize: 12, fontWeight: '700', color: colors.text },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  muted: { color: colors.muted, fontSize: 13 },
});
