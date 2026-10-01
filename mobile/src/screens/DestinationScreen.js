import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Modal, TouchableOpacity, Alert } from 'react-native';
import { useApp } from '../context/AppContext';
import { Btn, Stars, Section, Chip } from '../components/UI';
import { getWeather, weatherLabel } from '../services/api';
import { colors } from '../theme';

export default function DestinationScreen({ route, navigation }) {
  const { destinations, favorites, toggleFav, ratingOf, reviews, itineraries, addToDay, addItinerary, reserve } = useApp();
  const dest = destinations.find((d) => d.id === route.params.id);
  const [weather, setWeather] = useState(undefined);
  const [modal, setModal] = useState(false);
  const [sel, setSel] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { navigation.setOptions({ title: dest.name }); getWeather(dest).then(setWeather); }, []);

  const count = reviews.filter((r) => r.destId === dest.id).length;
  const addToTrip = async (itId, day) => {
    setSaving(true);
    try {
      await addToDay(itId, day, dest.id);
      setModal(false);
      setSel(null);
      Alert.alert('Listo', `${dest.name} se agregó al itinerario.`);
    } catch (error) {
      Alert.alert('No se guardó', error.message);
    } finally {
      setSaving(false);
    }
  };

  const book = (kind, item) =>
    Alert.alert('Confirmar reserva', `${item.name}\n$${item.price}${kind === 'Alojamiento' ? ' por noche' : ''}`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Reservar', onPress: async () => {
        try {
          await reserve(dest.id, kind, item);
          Alert.alert('Reserva registrada', 'La encuentras en Viajes → Mis reservas.');
        } catch (error) {
          Alert.alert('No se guardó la reserva', error.message);
        }
      } },
    ]);

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 30 }}>
      <View style={[s.hero, { backgroundColor: dest.color }]}>
        <Text style={{ fontSize: 70 }}>{dest.emoji}</Text>
        <Text style={s.name}>{dest.name}</Text>
        <Text style={{ color: '#fff' }}>{dest.city}, {dest.country}</Text>
      </View>
      <View style={{ padding: 16 }}>
        <View style={s.rowB}>
          <View>
            <Stars value={ratingOf(dest.id, dest.rating)} size={20} />
            <Text style={s.muted}>{ratingOf(dest.id, dest.rating).toFixed(1)} · {count} reseñas · {dest.budget}</Text>
          </View>
          <Btn title={favorites.includes(dest.id) ? '❤️ Favorito' : '🤍 Guardar'} kind="ghost" onPress={() => toggleFav(dest.id)} />
        </View>
        <Text style={s.desc}>{dest.desc}</Text>
        <View style={s.row}>{[...dest.types, ...dest.interests].map((t) => <Chip key={t} label={t} />)}</View>

        <Section title="🌤️ Clima actual">
          <View style={s.box}>
            {weather === undefined && <Text style={s.muted}>Cargando…</Text>}
            {weather === null && <Text style={s.muted}>Sin conexión y sin datos guardados del clima.</Text>}
            {weather && (
              <>
                <Text style={{ fontSize: 18, fontWeight: '700' }}>{weatherLabel(weather.code)} · {Math.round(weather.temp)}°C</Text>
                <Text style={s.muted}>Viento {weather.wind} km/h {weather.offline ? '· (último dato guardado, sin conexión)' : ''}</Text>
              </>
            )}
          </View>
        </Section>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <Btn style={{ flex: 1 }} title="Ver reseñas" onPress={() => navigation.navigate('Reseñas', { id: dest.id })} />
          <Btn style={{ flex: 1 }} kind="ghost" title="Agregar a viaje" onPress={() => setModal(true)} />
        </View>

        <Section title="🏨 Alojamiento">
          {dest.lodging.map((l) => (
            <View key={l.name} style={[s.box, s.rowB, { marginBottom: 8 }]}>
              <View><Text style={s.bold}>{l.name}</Text><Text style={s.muted}>${l.price} / noche</Text></View>
              <Btn title="Reservar" onPress={() => book('Alojamiento', l)} />
            </View>
          ))}
        </Section>
        <Section title="🎟️ Actividades sugeridas">
          {dest.activities.map((a) => (
            <View key={a.name} style={[s.box, s.rowB, { marginBottom: 8 }]}>
              <View><Text style={s.bold}>{a.name}</Text><Text style={s.muted}>${a.price} por persona</Text></View>
              <Btn title="Reservar" onPress={() => book('Actividad', a)} />
            </View>
          ))}
        </Section>
      </View>

      <Modal visible={modal} transparent animationType="slide" onRequestClose={() => setModal(false)}>
        <View style={s.overlay}>
          <View style={s.sheet}>
            <Text style={s.h}>Agregar a itinerario</Text>
            {!sel ? (
              <>
                {itineraries.map((it) => (
                  <TouchableOpacity key={it.id} style={s.opt} onPress={() => setSel(it)}><Text style={s.bold}>{it.name}</Text></TouchableOpacity>
                ))}
                <Btn title={saving ? 'Guardando…' : '+ Crear itinerario nuevo'} kind="ghost" disabled={saving} onPress={async () => {
                  setSaving(true);
                  try {
                    const id = await addItinerary(`Viaje a ${dest.name}`);
                    await addToDay(id, 0, dest.id);
                    setModal(false);
                    Alert.alert('Listo', 'Creamos un itinerario nuevo con este destino.');
                  } catch (error) {
                    Alert.alert('No se guardó el itinerario', error.message);
                  } finally {
                    setSaving(false);
                  }
                }} />
              </>
            ) : (
              <>
                <Text style={s.muted}>¿Qué día?</Text>
                {sel.days.map((_, n) => <TouchableOpacity key={n} style={s.opt} onPress={() => addToTrip(sel.id, n)}><Text style={s.bold}>Día {n + 1}</Text></TouchableOpacity>)}
              </>
            )}
            <Btn title="Cerrar" kind="ghost" style={{ marginTop: 8 }} onPress={() => { setModal(false); setSel(null); }} />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: 28 },
  name: { fontSize: 26, fontWeight: '800', color: '#fff' },
  rowB: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  desc: { marginTop: 12, color: colors.text, lineHeight: 21 },
  muted: { color: colors.muted, fontSize: 13 },
  bold: { fontWeight: '700', color: colors.text },
  box: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.border },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', padding: 18, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  h: { fontSize: 18, fontWeight: '700', marginBottom: 10 },
  opt: { padding: 14, borderWidth: 1, borderColor: colors.border, borderRadius: 10, marginBottom: 8 },
});
