import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, FlatList, ScrollView, StyleSheet, RefreshControl, TouchableOpacity, Image, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { Chip, DestinationCard } from '../components/UI';
import { TRIP_TYPES, INTERESTS, BUDGETS } from '../data/mock';
import { colors } from '../theme';

const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export default function HomeScreen({ navigation }) {
  s = createStyles();
  const insets = useSafeAreaInsets();
  const { user, destinations, prefs, favorites, ratingOf, dataSource, refresh, logout } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [q, setQ] = useState('');
  const [types, setTypes] = useState([]);
  const [interests, setInterests] = useState([]);
  const [budget, setBudget] = useState(null);
  const [minRating, setMinRating] = useState(null);

  // Opciones de filtro: las fijas + las que existan en los datos de Atlas.
  const tripTypes = useMemo(() => [...new Set([...TRIP_TYPES, ...destinations.flatMap((d) => d.types)])], [destinations]);
  const interestOpts = useMemo(() => [...new Set([...INTERESTS, ...destinations.flatMap((d) => d.interests)])], [destinations]);
  const onRefresh = async () => { setRefreshing(true); try { await refresh(); } finally { setRefreshing(false); } };
  const tog = (arr, set, v) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const results = useMemo(() => destinations.filter((d) => {
    const text = norm(`${d.name} ${d.city} ${d.country} ${d.desc}`);
    return (!q || text.includes(norm(q)))
      && (!types.length || types.some((t) => d.types.includes(t)))
      && (!interests.length || interests.some((i) => d.interests.includes(i)))
      && (!budget || d.budget === budget)
      && (!minRating || ratingOf(d.id, d.rating) >= minRating);
  }), [destinations, q, types, interests, budget, minRating, ratingOf]);

  const suggested = useMemo(() => {
    if (!prefs.types.length && !prefs.interests.length) return [];
    return destinations
      .map((d) => ({
        d,
        score: d.types.filter((t) => prefs.types.includes(t)).length
          + d.interests.filter((i) => prefs.interests.includes(i)).length
          + (prefs.budget && d.budget === prefs.budget ? 0.5 : 0),
      }))
      .filter((x) => x.score >= 1).sort((a, b) => b.score - a.score).slice(0, 6).map((x) => x.d);
  }, [destinations, prefs]);

  const extraFilters = interests.length + (budget ? 1 : 0) + (minRating ? 1 : 0);
  const filtering = q || types.length || extraFilters;
  const clearAll = () => { setQ(''); setTypes([]); setInterests([]); setBudget(null); setMinRating(null); };
  const open = (d) => navigation.navigate('Destino', { id: d.id });
  const firstName = (user?.name || '').split(' ')[0];
  const handleLogout = () => Alert.alert('Cerrar sesión', '¿Deseas salir de tu cuenta?', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Cerrar sesión', style: 'destructive', onPress: logout },
  ]);
  const header = (
    <View>
      <View style={[s.hero, { paddingTop: insets.top + 10 }]}>
        <View style={s.heroTop}>
          <View style={s.badge}>
            <Ionicons name="compass" size={14} color="#fff" />
            <Text style={s.badgeText}>Panel de Turista</Text>
          </View>
          <TouchableOpacity
            style={s.logoutButton}
            onPress={handleLogout}
            accessibilityRole="button"
            accessibilityLabel="Cerrar sesión"
          >
            <Ionicons name="log-out-outline" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={s.profileCardRow}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Perfil')}
            accessibilityRole="button"
            accessibilityLabel="Abrir perfil"
          >
            {user?.photo
              ? <Image source={{ uri: user.photo }} style={s.avatar} />
              : <View style={[s.avatar, s.avatarFallback]}><Ionicons name="person" size={27} color="#fff" /></View>}
          </TouchableOpacity>
          <View style={s.identityDetails}>
            <Text style={s.hello}>¡Hola, {firstName || 'viajero'}!</Text>
            <Text style={s.heroSubtitle}>Encuentra lugares para tu próxima aventura.</Text>
          </View>
        </View>
      </View>

      {dataSource !== 'atlas' && (
        <Text style={s.offline}>
          {dataSource === 'cache'
            ? '📴 Sin conexión con el servidor: mostrando los últimos destinos guardados. Desliza hacia abajo para reintentar.'
            : '📴 Sin conexión con el servidor: mostrando destinos de ejemplo (no se pueden reservar ni reseñar). Desliza hacia abajo para reintentar.'}
        </Text>
      )}

      <View style={s.discoveryHead}>
        <Text style={s.discoveryTitle}>¿Qué te gustaría descubrir?</Text>
        <Text style={s.discoveryHint}>Busca por destino, ciudad o experiencia</Text>
        <View style={s.searchRow}>
          <View style={s.search}>
            <Ionicons name="search" size={19} color={colors.primary} />
            <TextInput style={s.searchInput} placeholder="Ej. playas, café, montaña" value={q} onChangeText={setQ} placeholderTextColor={colors.muted} />
            {!!q && <Ionicons name="close-circle" size={18} color={colors.muted} onPress={() => setQ('')} />}
          </View>
          <TouchableOpacity style={[s.filterBtn, (showFilters || extraFilters > 0) && s.filterBtnOn]} onPress={() => setShowFilters(!showFilters)}>
            <Ionicons name="options" size={20} color={showFilters || extraFilters > 0 ? '#fff' : colors.primary} />
            {extraFilters > 0 && <Text style={s.filterCount}>{extraFilters}</Text>}
          </TouchableOpacity>
        </View>
      </View>

      <Text style={s.categoryHeading}>Explora por estilo</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
        {tripTypes.map((t) => <Chip key={t} label={t} active={types.includes(t)} onPress={() => tog(types, setTypes, t)} />)}
      </ScrollView>

      {showFilters && (
        <View style={s.panel}>
          <Text style={s.label}>Intereses</Text>
          <View style={s.row}>{interestOpts.map((t) => <Chip key={t} label={t} active={interests.includes(t)} onPress={() => tog(interests, setInterests, t)} />)}</View>
          <Text style={s.label}>Presupuesto</Text>
          <View style={s.row}>{BUDGETS.map((t) => <Chip key={t} label={t} active={budget === t} onPress={() => setBudget(budget === t ? null : t)} />)}</View>
          <Text style={s.label}>Calificación mínima</Text>
          <View style={s.row}>{[3, 4, 4.5].map((n) => <Chip key={n} label={`★ ${n}+`} active={minRating === n} onPress={() => setMinRating(minRating === n ? null : n)} />)}</View>
        </View>
      )}

      {!filtering && suggested.length > 0 && (
        <View style={{ marginTop: 12 }}>
          <View style={s.sectionHeading}>
            <View>
              <Text style={s.eyebrowLight}>HECHO PARA TI</Text>
              <Text style={s.section}>Sugerencias para ti</Text>
            </View>
            <Ionicons name="sparkles" size={19} color={colors.accent} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {suggested.map((d) => (
              <View key={d.id} style={{ width: 240, marginRight: 12 }}>
                <DestinationCard compact dest={d} rating={ratingOf(d.id, d.rating)} faved={favorites.includes(d.id)} onPress={() => open(d)} />
              </View>
            ))}
          </ScrollView>
        </View>
      )}
      {!filtering && suggested.length === 0 && (
        <TouchableOpacity style={s.preferenceBanner} onPress={() => navigation.navigate('Perfil')} activeOpacity={0.85}>
          <View style={s.preferenceIcon}>
            <Ionicons name="options-outline" size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.preferenceTitle}>Personaliza tus recomendaciones</Text>
            <Text style={s.preferenceText}>Elige tus gustos de viaje en tu perfil.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.primary} />
        </TouchableOpacity>
      )}

      <View style={s.resultsHead}>
        <View>
          <Text style={s.eyebrowLight}>{filtering ? 'TU BÚSQUEDA' : 'LUGARES PARA INSPIRARTE'}</Text>
          <Text style={s.section}>{filtering ? `Resultados (${results.length})` : 'Destinos populares'}</Text>
        </View>
        {!!filtering && <Text style={s.clear} onPress={clearAll}>Limpiar filtros</Text>}
      </View>
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={s.listContent}
      data={results}
      keyExtractor={(d) => d.id}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListEmptyComponent={<Text style={s.hint}>No se encontraron destinos con esos criterios.</Text>}
      renderItem={({ item }) => (
        <DestinationCard dest={item} rating={ratingOf(item.id, item.rating)} faved={favorites.includes(item.id)} onPress={() => open(item)} />
      )}
    />
  );
}

let s;
const createStyles = () => StyleSheet.create({
  listContent: { padding: 16, paddingTop: 0, paddingBottom: 30 },
  hero: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 18, marginHorizontal: -16, marginBottom: 20, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  badge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, gap: 5 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  logoutButton: { backgroundColor: 'rgba(0,0,0,0.15)', padding: 6, borderRadius: 14 },
  profileCardRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  avatar: { width: 54, height: 54, borderRadius: 27, borderWidth: 2, borderColor: '#fff' },
  avatarFallback: { backgroundColor: '#0F5132', alignItems: 'center', justifyContent: 'center' },
  identityDetails: { flex: 1, marginLeft: 12 },
  hello: { fontSize: 20, lineHeight: 26, fontWeight: '800', color: '#fff' },
  heroSubtitle: { color: '#E1F3E8', fontSize: 13, marginTop: 2 },
  discoveryHead: { marginBottom: 8 },
  discoveryTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  discoveryHint: { color: colors.muted, fontSize: 12, marginTop: 3, marginBottom: 11 },
  searchRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 15, paddingHorizontal: 13, borderWidth: 1, borderColor: colors.border, height: 50, shadowColor: '#174B4B', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 15, color: colors.text, height: '100%' },
  filterBtn: { width: 50, height: 50, borderRadius: 15, borderWidth: 1, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginLeft: 8, backgroundColor: colors.card },
  filterBtnOn: { backgroundColor: colors.primary },
  filterCount: { position: 'absolute', top: -6, right: -6, backgroundColor: colors.accent, color: '#fff', fontSize: 11, fontWeight: '800', minWidth: 18, height: 18, borderRadius: 9, textAlign: 'center', overflow: 'hidden' },
  categoryHeading: { color: colors.text, fontSize: 14, fontWeight: '800', marginTop: 8, marginBottom: 9 },
  panel: { backgroundColor: colors.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.border, marginTop: 4 },
  label: { fontWeight: '600', color: colors.muted, marginTop: 4, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  eyebrowLight: { color: colors.primary, fontSize: 9, fontWeight: '800', letterSpacing: 1.1, marginBottom: 3 },
  section: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 10 },
  resultsHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 20, marginBottom: 10 },
  clear: { color: colors.primary, fontWeight: '600' },
  hint: { color: colors.muted, marginTop: 12, textAlign: 'center' },
  offline: { backgroundColor: '#FFF4E5', color: '#8A4B00', padding: 10, borderRadius: 10, marginBottom: 10, fontSize: 13 },
  preferenceBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EAF4F2', borderRadius: 16, borderWidth: 1, borderColor: '#D5E9E5', padding: 13, marginTop: 12 },
  preferenceIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  preferenceTitle: { color: colors.text, fontSize: 13, fontWeight: '800' },
  preferenceText: { color: colors.muted, fontSize: 11, marginTop: 3 },
});
