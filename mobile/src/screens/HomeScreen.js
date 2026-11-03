import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, FlatList, ScrollView, StyleSheet, RefreshControl, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { Chip, DestinationCard } from '../components/UI';
import { TRIP_TYPES, INTERESTS, BUDGETS } from '../data/mock';
import { colors } from '../theme';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export default function HomeScreen({ navigation }) {
  const { user, destinations, prefs, favorites, ratingOf, dataSource, refresh } = useApp();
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

  const header = (
    <View>
  <Text style={s.hello}>
  {firstName ? (
    <>
      Hola, {firstName}{' '}
      <MaterialCommunityIcons
        name="hand-wave-outline"
        color="#000"
        size={22}
      />
      {'\n\n'}
    </>
  ) : (
    <>
      Hola{' '}
      <MaterialCommunityIcons
        name="hand-wave-outline"
        color="#000"
        size={20}
      />
    </>
  )}
</Text>

      {dataSource !== 'atlas' && (
        <Text style={s.offline}>
          {dataSource === 'cache'
            ? 'Sin conexión con el servidor: mostrando los últimos destinos guardados. Desliza hacia abajo para reintentar.'
            : 'Sin conexión con el servidor: mostrando destinos de ejemplo (no se pueden reservar ni reseñar). Desliza hacia abajo para reintentar.'}
        </Text>
      )}

      <View style={s.searchRow}>
        <View style={s.search}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput style={s.searchInput} placeholder="Busca por nombre o ciudad" value={q} onChangeText={setQ} placeholderTextColor={colors.muted} />
          {!!q && <Ionicons name="close-circle" size={18} color={colors.muted} onPress={() => setQ('')} />}
        </View>
        <TouchableOpacity style={[s.filterBtn, (showFilters || extraFilters > 0) && s.filterBtnOn]} onPress={() => setShowFilters(!showFilters)}>
          <Ionicons name="options" size={20} color={showFilters || extraFilters > 0 ? '#fff' : colors.primary} />
          {extraFilters > 0 && <Text style={s.filterCount}>{extraFilters}</Text>}
        </TouchableOpacity>
      </View>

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
          <Text style={s.section}><Entypo name="star" color="#ffe600" size={24} /> Sugerencias para ti</Text>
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
        <TouchableOpacity onPress={() => navigation.navigate('Perfil')}>
          <Text style={s.hint}>

 <Ionicons name="bulb-outline" color="#000" size={20} />Elige tus preferencias en <Text style={{ color: colors.primary, fontWeight: '700' }}>Perfil</Text> para recibir sugerencias.</Text>
        </TouchableOpacity>
      )}

      <View style={s.resultsHead}>
        <Text style={s.section}>{filtering ? `Resultados (${results.length})` : `Todos los destinos (${destinations.length})`}</Text>
        {!!filtering && <Text style={s.clear} onPress={clearAll}>Limpiar filtros</Text>}
      </View>
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16 }}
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

const s = StyleSheet.create({
  hello: { fontSize: 24, fontWeight: '800', color: colors.text },
  sub: { color: colors.muted, marginBottom: 12, marginTop: 2 },
  searchRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, height: 46 },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 15, color: colors.text, height: '100%' },
  filterBtn: { width: 46, height: 46, borderRadius: 14, borderWidth: 1, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginLeft: 8, backgroundColor: '#fff' },
  filterBtnOn: { backgroundColor: colors.primary },
  filterCount: { position: 'absolute', top: -6, right: -6, backgroundColor: colors.accent, color: '#fff', fontSize: 11, fontWeight: '800', minWidth: 18, height: 18, borderRadius: 9, textAlign: 'center', overflow: 'hidden' },
  panel: { backgroundColor: '#fff', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: colors.border, marginTop: 4 },
  label: { fontWeight: '600', color: colors.muted, marginTop: 4, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  section: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 10 },
  resultsHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 16 },
  clear: { color: colors.primary, fontWeight: '600' },
  hint: { color: colors.muted, marginTop: 12, textAlign: 'center' },
  offline: { backgroundColor: '#FFF4E5', color: '#8A4B00', padding: 10, borderRadius: 10, marginBottom: 10, fontSize: 13 },
});
