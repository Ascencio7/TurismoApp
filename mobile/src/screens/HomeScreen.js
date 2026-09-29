import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, FlatList, ScrollView, StyleSheet } from 'react-native';
import { useApp } from '../context/AppContext';
import { Chip, DestinationCard, Section } from '../components/UI';
import { TRIP_TYPES, INTERESTS, BUDGETS } from '../data/mock';
import { colors } from '../theme';

const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export default function HomeScreen({ navigation }) {
  const { destinations, prefs, favorites, ratingOf } = useApp();
  const [q, setQ] = useState('');
  const [types, setTypes] = useState([]);
  const [interests, setInterests] = useState([]);
  const [budget, setBudget] = useState(null);

  const tog = (arr, set, v) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const results = useMemo(() => destinations.filter((d) => {
    const text = norm(`${d.name} ${d.city} ${d.country} ${d.region}`);
    return (!q || text.includes(norm(q)))
      && (!types.length || types.some((t) => d.types.includes(t)))
      && (!interests.length || interests.some((i) => d.interests.includes(i)))
      && (!budget || d.budget === budget);
  }), [destinations, q, types, interests, budget]);

  const suggested = useMemo(() => {
    if (!prefs.types.length && !prefs.interests.length) return [];
    return destinations
      .map((d) => ({ d, score: d.types.filter((t) => prefs.types.includes(t)).length + d.interests.filter((i) => prefs.interests.includes(i)).length }))
      .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 5).map((x) => x.d);
  }, [destinations, prefs]);

  const filtering = q || types.length || interests.length || budget;

  const header = (
    <View>
      <TextInput style={s.search} placeholder="🔍 Busca país, ciudad o región" value={q} onChangeText={setQ} />
      <Text style={s.label}>Tipo de viaje</Text>
      <View style={s.row}>{TRIP_TYPES.map((t) => <Chip key={t} label={t} active={types.includes(t)} onPress={() => tog(types, setTypes, t)} />)}</View>
      <Text style={s.label}>Intereses</Text>
      <View style={s.row}>{INTERESTS.map((t) => <Chip key={t} label={t} active={interests.includes(t)} onPress={() => tog(interests, setInterests, t)} />)}</View>
      <Text style={s.label}>Presupuesto</Text>
      <View style={s.row}>{BUDGETS.map((t) => <Chip key={t} label={t} active={budget === t} onPress={() => setBudget(budget === t ? null : t)} />)}</View>

      {!filtering && suggested.length > 0 && (
        <Section title="⭐ Sugerencias para ti">
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {suggested.map((d) => (
              <View key={d.id} style={{ width: 280, marginRight: 10 }}>
                <DestinationCard dest={d} rating={ratingOf(d.id, d.rating)} faved={favorites.includes(d.id)} onPress={() => navigation.navigate('Destino', { id: d.id })} />
              </View>
            ))}
          </ScrollView>
        </Section>
      )}
      {!filtering && suggested.length === 0 && <Text style={s.hint}>💡 Configura tus preferencias en Perfil para recibir sugerencias personalizadas.</Text>}
      <Section title={filtering ? `Resultados (${results.length})` : 'Todos los destinos'} />
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 14 }}
      data={results}
      keyExtractor={(d) => d.id}
      ListHeaderComponent={header}
      ListEmptyComponent={<Text style={s.hint}>No se encontraron destinos con esos criterios.</Text>}
      renderItem={({ item }) => (
        <DestinationCard dest={item} rating={ratingOf(item.id, item.rating)} faved={favorites.includes(item.id)} onPress={() => navigation.navigate('Destino', { id: item.id })} />
      )}
    />
  );
}

const s = StyleSheet.create({
  search: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.border, marginBottom: 8 },
  label: { fontWeight: '600', color: colors.muted, marginTop: 6, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  hint: { color: colors.muted, marginTop: 10, textAlign: 'center' },
});
