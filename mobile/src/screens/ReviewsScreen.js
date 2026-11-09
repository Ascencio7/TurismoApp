import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, Modal, TextInput, ScrollView, Alert } from 'react-native';
import { useApp } from '../context/AppContext';
import { Btn, Chip, Stars } from '../components/UI';
import { TRAVELERS, SEASONS, BUDGETS } from '../data/mock';
import { colors } from '../theme';
import { EvilIcons, Ionicons } from '@expo/vector-icons';

export default function ReviewsScreen({ route, navigation }) {
  s = createStyles();
  const { reviews, destinations, addReview, removeReview, user } = useApp();
  const dest = destinations.find((d) => d.id === route.params.id);
  const [traveler, setTraveler] = useState(null);
  const [season, setSeason] = useState(null);
  const [budget, setBudget] = useState(null);
  const [modal, setModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({ stars: 5, traveler: 'Parejas', season: 'Alta', budget: 'Medio', pros: '', cons: '', text: '' });

  useEffect(() => { if (dest) navigation.setOptions({ title: `Reseñas · ${dest.name}` }); }, []);
  if (!dest) return null;

  const confirmRemove = (r) => Alert.alert('Eliminar reseña', '¿Seguro que quieres eliminar tu reseña?', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Eliminar', style: 'destructive', onPress: async () => {
      try {
        await removeReview(r.id);
      } catch (error) {
        Alert.alert('No se eliminó la reseña', error.message);
      }
    } },
  ]);

  const list = reviews.filter((r) => r.destId === dest.id && (!traveler || r.traveler === traveler) && (!season || r.season === season) && (!budget || r.budget === budget));
  const tg = (v, cur, set) => set(cur === v ? null : v);

  const publish = async () => {
    if (!f.text.trim()) return Alert.alert('Falta tu experiencia', 'Escribe un comentario para publicar.');
    setSaving(true);
    try {
      await addReview({ ...f, destId: dest.id });
      setModal(false);
      setF({ ...f, pros: '', cons: '', text: '', stars: 5 });
    } catch (error) {
      Alert.alert('No se publicó la reseña', error.message);
    } finally {
      setSaving(false);
    }
  };

  const one = (label, opts, cur, onPick) => (
    <View style={{ marginBottom: 8 }}>
      <Text style={s.label}>{label}</Text>
      <View style={s.row}>{opts.map((o) => <Chip key={o} label={o} active={cur === o} onPress={() => onPick(o)} />)}</View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        contentContainerStyle={{ padding: 14 }}
        data={list}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={
          <View>
            <Text style={s.label}>Tipo de viajero</Text>
            <View style={s.row}>{TRAVELERS.map((t) => <Chip key={t} label={t} active={traveler === t} onPress={() => tg(t, traveler, setTraveler)} />)}</View>
            <Text style={s.label}>Fecha del viaje</Text>
            <View style={s.row}>{SEASONS.map((t) => <Chip key={t} label={`Temp. ${t.toLowerCase()}`} active={season === t} onPress={() => tg(t, season, setSeason)} />)}</View>
            <Text style={s.label}>Presupuesto</Text>
            <View style={s.row}>{BUDGETS.map((t) => <Chip key={t} label={t} active={budget === t} onPress={() => tg(t, budget, setBudget)} />)}</View>
                     <Btn
             style={{ marginVertical: 5 }}
              title={(
                  <>
                   <EvilIcons name="pencil" color="#fff" size={24} /> Publicar mi experiencia
                  </>
                )
              }
              onPress={() => setModal(true)}
            />
          </View>
        }
        ListEmptyComponent={<Text style={{ textAlign: 'center', color: colors.muted }}>Sin reseñas para estos filtros.</Text>}
        renderItem={({ item: r }) => (
          <View style={s.card}>
            <View style={s.rowB}><Text style={s.bold}>{r.user}</Text><Stars value={r.stars} /></View>
            <Text style={s.muted}>{r.traveler} · Temp. {r.season.toLowerCase()} · {r.budget}</Text>
            <Text style={{ marginTop: 6, color: colors.text }}>{r.text}</Text>
            {!!r.pros && <Text style={{ marginTop: 6, color: colors.text }}><Ionicons name="thumbs-up-sharp" color={colors.primary} size={16} /> {r.pros}</Text>}
            {!!r.cons && <Text style={{ color: colors.text }}><Ionicons name="thumbs-down-sharp" color={colors.danger} size={16} /> {r.cons}</Text>}
            {!!user?.id && r.authorId === user.id && (
              <Text style={{ color: colors.danger, marginTop: 8, alignSelf: 'flex-end' }} onPress={() => confirmRemove(r)}>Eliminar</Text>
            )}
          </View>
        )}
      />
      <Modal visible={modal} animationType="slide" onRequestClose={() => setModal(false)}>
        <ScrollView style={{ padding: 18, paddingTop: 50 }} keyboardShouldPersistTaps="handled">
          <Text style={s.h}>Tu reseña de {dest.name}</Text>
          <Text style={s.label}>Valoración</Text>
          <Stars value={f.stars} size={32} onChange={(n) => setF({ ...f, stars: n })} />
          {one('Tipo de viajero', TRAVELERS, f.traveler, (v) => setF({ ...f, traveler: v }))}
          {one('Temporada', SEASONS, f.season, (v) => setF({ ...f, season: v }))}
          {one('Presupuesto', BUDGETS, f.budget, (v) => setF({ ...f, budget: v }))}
          <TextInput style={s.input} placeholder="Pros" value={f.pros} onChangeText={(v) => setF({ ...f, pros: v })} />
          <TextInput style={s.input} placeholder="Contras" value={f.cons} onChangeText={(v) => setF({ ...f, cons: v })} />
          <TextInput style={[s.input, { height: 100, textAlignVertical: 'top' }]} multiline placeholder="Cuenta tu experiencia, consejos o anécdotas" value={f.text} onChangeText={(v) => setF({ ...f, text: v })} />
          <Btn title={saving ? 'Publicando…' : 'Publicar'} onPress={publish} disabled={saving} />
          <Btn title="Cancelar" kind="ghost" style={{ marginTop: 8, marginBottom: 40 }} onPress={() => setModal(false)} />
        </ScrollView>
      </Modal>
    </View>
  );
}

let s;
const createStyles = () => StyleSheet.create({
  label: { fontWeight: '600', color: colors.muted, marginTop: 6, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  rowB: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  bold: { fontWeight: '700', color: colors.text },
  muted: { color: colors.muted, fontSize: 13 },
  h: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, marginBottom: 10, backgroundColor: colors.bg },
});
