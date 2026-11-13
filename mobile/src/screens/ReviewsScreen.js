import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, Alert, Image, ScrollView, TouchableOpacity, Modal, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { Btn, Chip, Stars } from '../components/UI';
import Input from '../components/Input';
import BottomSheet from '../components/BottomSheet';
import { TRAVELERS, SEASONS, BUDGETS } from '../data/mock';
import { colors } from '../theme';

const MAX_PHOTOS = 4;
const MAX_TAGS = 6;

// Lista de puntos (pros o contras): se escribe uno, se toca "Agregar" y queda como etiqueta.
function TagInput({ label, icon, tint, tags, onChange, placeholder }) {
  const [text, setText] = useState('');
  const add = () => {
    const value = text.trim();
    if (!value) return;
    if (tags.length >= MAX_TAGS) return Alert.alert('Límite alcanzado', `Máximo ${MAX_TAGS} puntos.`);
    if (tags.some((tag) => tag.toLowerCase() === value.toLowerCase())) return setText('');
    onChange([...tags, value]);
    setText('');
  };
  return (
    <View style={{ marginBottom: 6 }}>
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
      <View style={styles.tagRow}>
        <Input
          style={[styles.input, { flex: 1, marginBottom: 0, backgroundColor: colors.bg, borderColor: colors.border }]}
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          onSubmitEditing={add}
          returnKeyType="done"
          maxLength={80}
        />
        <TouchableOpacity style={[styles.addBtn, { backgroundColor: tint }]} onPress={add} accessibilityRole="button" accessibilityLabel={`Agregar ${label}`}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>
      <View style={styles.tagWrap}>
        {tags.map((tag) => (
          <View key={tag} style={[styles.tag, { borderColor: tint }]}>
            <Ionicons name={icon} size={13} color={tint} />
            <Text style={{ color: colors.text, fontSize: 12, marginHorizontal: 5, flexShrink: 1 }}>{tag}</Text>
            <TouchableOpacity onPress={() => onChange(tags.filter((item) => item !== tag))} hitSlop={8} accessibilityLabel={`Quitar ${tag}`}>
              <Ionicons name="close-circle" size={16} color={colors.muted} />
            </TouchableOpacity>
          </View>
        ))}
      </View>
    </View>
  );
}

const emptyForm = { stars: 5, traveler: 'Parejas', season: 'Alta', budget: 'Medio', title: '', prosList: [], consList: [], text: '', photos: [] };

export default function ReviewsScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { reviews, destinations, addReview, removeReview, uploadReviewPhoto, user } = useApp();
  const dest = destinations.find((d) => d.id === route.params.id);
  const [traveler, setTraveler] = useState(null);
  const [season, setSeason] = useState(null);
  const [budget, setBudget] = useState(null);
  const [modal, setModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState('');
  const [viewer, setViewer] = useState(null); // foto abierta en grande
  const [f, setF] = useState(emptyForm);

  useEffect(() => { if (dest) navigation.setOptions({ title: `Reseñas · ${dest.name}` }); }, []);
  if (!dest) return null;

  const confirmRemove = (r) => Alert.alert('Eliminar reseña', '¿Seguro que quieres eliminar tu reseña?', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Eliminar', style: 'destructive', onPress: async () => {
      try { await removeReview(r.id); } catch (error) { Alert.alert('No se eliminó la reseña', error.message); }
    } },
  ]);

  const list = reviews.filter((r) => r.destId === dest.id && (!traveler || r.traveler === traveler) && (!season || r.season === season) && (!budget || r.budget === budget));
  const tg = (v, cur, set) => set(cur === v ? null : v);

  // Elegir fotos SIN recortador (allowsEditing: false) para que no aparezca "Cortar".
  const pickPhotos = async () => {
    const left = MAX_PHOTOS - f.photos.length;
    if (left <= 0) return Alert.alert('Límite alcanzado', `Máximo ${MAX_PHOTOS} fotos por reseña.`);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) return Alert.alert('Permiso requerido', 'Permite el acceso a tus fotos para adjuntarlas.');
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: left, quality: 0.7, allowsEditing: false,
      });
      if (result.canceled) return;
      setF((cur) => ({ ...cur, photos: [...cur.photos, ...result.assets].slice(0, MAX_PHOTOS) }));
    } catch (error) {
      Alert.alert('No se pudo abrir la galería', error.message);
    }
  };

  const publish = async () => {
    if (!f.text.trim()) return Alert.alert('Falta tu experiencia', 'Escribe un comentario para publicar.');
    setSaving(true);
    try {
      const urls = [];
      for (let i = 0; i < f.photos.length; i += 1) {
        setProgress(`Subiendo foto ${i + 1} de ${f.photos.length}…`);
        urls.push(await uploadReviewPhoto(f.photos[i]));
      }
      setProgress('Publicando…');
      await addReview({ ...f, photos: urls, destId: dest.id });
      setModal(false);
      setF(emptyForm);
      Alert.alert('¡Gracias!', 'Tu reseña ya está publicada.');
    } catch (error) {
      Alert.alert('No se publicó la reseña', error.message);
    } finally {
      setSaving(false);
      setProgress('');
    }
  };

  const one = (label, opts, cur, onPick) => (
    <View style={{ marginBottom: 8 }}>
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
      <View style={styles.row}>{opts.map((o) => <Chip key={o} label={o} active={cur === o} onPress={() => onPick(o)} />)}</View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}
        data={list}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={
          <View>
            <Text style={[styles.label, { color: colors.muted }]}>Tipo de viajero</Text>
            <View style={styles.row}>{TRAVELERS.map((t) => <Chip key={t} label={t} active={traveler === t} onPress={() => tg(t, traveler, setTraveler)} />)}</View>
            <Text style={[styles.label, { color: colors.muted }]}>Fecha del viaje</Text>
            <View style={styles.row}>{SEASONS.map((t) => <Chip key={t} label={`Temp. ${t.toLowerCase()}`} active={season === t} onPress={() => tg(t, season, setSeason)} />)}</View>
            <Text style={[styles.label, { color: colors.muted }]}>Presupuesto</Text>
            <View style={styles.row}>{BUDGETS.map((t) => <Chip key={t} label={t} active={budget === t} onPress={() => tg(t, budget, setBudget)} />)}</View>
            <Btn style={{ marginVertical: 8 }} title="✏️  Publicar mi experiencia" onPress={() => setModal(true)} />
          </View>
        }
        ListEmptyComponent={<Text style={{ textAlign: 'center', color: colors.muted, marginTop: 20 }}>Sin reseñas para estos filtros.</Text>}
        renderItem={({ item: r }) => (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.rowB}>
              <Text style={[styles.bold, { color: colors.text, flex: 1 }]}>{r.user}</Text>
              <Stars value={r.stars} />
            </View>
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              {r.traveler} · Temp. {r.season.toLowerCase()} · {r.budget}
              {r.date ? ` · ${new Date(r.date).toLocaleDateString('es-SV', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}
            </Text>
            {!!r.title && <Text style={{ marginTop: 8, color: colors.text, fontWeight: '800', fontSize: 15 }}>{r.title}</Text>}
            {!!r.text && <Text style={{ marginTop: 6, color: colors.text }}>{r.text}</Text>}

            {r.prosList.length > 0 && (
              <View style={styles.tagWrap}>
                {r.prosList.map((p) => (
                  <View key={p} style={[styles.tag, { borderColor: colors.primary }]}>
                    <Ionicons name="thumbs-up-sharp" size={13} color={colors.primary} />
                    <Text style={{ color: colors.text, fontSize: 12, marginLeft: 5, flexShrink: 1 }}>{p}</Text>
                  </View>
                ))}
              </View>
            )}
            {r.consList.length > 0 && (
              <View style={styles.tagWrap}>
                {r.consList.map((c) => (
                  <View key={c} style={[styles.tag, { borderColor: colors.danger }]}>
                    <Ionicons name="thumbs-down-sharp" size={13} color={colors.danger} />
                    <Text style={{ color: colors.text, fontSize: 12, marginLeft: 5, flexShrink: 1 }}>{c}</Text>
                  </View>
                ))}
              </View>
            )}

            {r.photos.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
                {r.photos.map((url) => (
                  <TouchableOpacity key={url} onPress={() => setViewer(url)} accessibilityLabel="Ver foto en grande">
                    <Image source={{ uri: url }} style={[styles.thumb, { backgroundColor: colors.bg }]} />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {!!user?.id && r.authorId === user.id && (
              <Text style={{ color: colors.danger, marginTop: 10, alignSelf: 'flex-end', fontWeight: '600' }} onPress={() => confirmRemove(r)}>Eliminar</Text>
            )}
          </View>
        )}
      />

      <BottomSheet visible={modal} onClose={() => !saving && setModal(false)}>
        <Text style={[styles.h, { color: colors.text }]}>Tu reseña de {dest.name}</Text>
        <Text style={[styles.label, { color: colors.muted }]}>Valoración</Text>
        <Stars value={f.stars} size={34} onChange={(n) => setF({ ...f, stars: n })} />
        {one('Tipo de viajero', TRAVELERS, f.traveler, (v) => setF({ ...f, traveler: v }))}
        {one('Temporada', SEASONS, f.season, (v) => setF({ ...f, season: v }))}
        {one('Presupuesto', BUDGETS, f.budget, (v) => setF({ ...f, budget: v }))}

        <Text style={[styles.label, { color: colors.muted }]}>Título (opcional)</Text>
        <Input
          style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.border }]}
          placeholder="Ej. Un atardecer inolvidable"
          value={f.title}
          onChangeText={(v) => setF({ ...f, title: v })}
          maxLength={80}
        />

        <TagInput label="Pros (lo bueno)" icon="thumbs-up-sharp" tint={colors.primary} placeholder="Ej. Vista increíble" tags={f.prosList} onChange={(prosList) => setF({ ...f, prosList })} />
        <TagInput label="Contras (lo mejorable)" icon="thumbs-down-sharp" tint={colors.danger} placeholder="Ej. Poco estacionamiento" tags={f.consList} onChange={(consList) => setF({ ...f, consList })} />

        <Text style={[styles.label, { color: colors.muted }]}>Tu experiencia</Text>
        <Input
          style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.border, height: 110, textAlignVertical: 'top' }]}
          multiline
          placeholder="Cuenta tu experiencia, consejos o anécdotas"
          value={f.text}
          onChangeText={(v) => setF({ ...f, text: v })}
        />

        <Text style={[styles.label, { color: colors.muted }]}>Fotos ({f.photos.length}/{MAX_PHOTOS})</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {f.photos.map((asset, index) => (
            <View key={asset.uri} style={{ marginRight: 10 }}>
              <Image source={{ uri: asset.uri }} style={[styles.thumb, { backgroundColor: colors.bg }]} />
              <TouchableOpacity
                style={styles.removeThumb}
                onPress={() => setF((cur) => ({ ...cur, photos: cur.photos.filter((_, i) => i !== index) }))}
                accessibilityLabel="Quitar foto"
              >
                <Ionicons name="close" size={14} color="#fff" />
              </TouchableOpacity>
            </View>
          ))}
          {f.photos.length < MAX_PHOTOS && (
            <TouchableOpacity style={[styles.addPhoto, { borderColor: colors.primary }]} onPress={pickPhotos} accessibilityRole="button">
              <Ionicons name="camera-outline" size={26} color={colors.primary} />
              <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '700', marginTop: 2 }}>Agregar</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        <Btn title={saving ? (progress || 'Publicando…') : 'Publicar'} onPress={publish} disabled={saving} style={{ marginTop: 16 }} />
        <Btn title="Cancelar" kind="ghost" style={{ marginTop: 8 }} onPress={() => setModal(false)} disabled={saving} />
      </BottomSheet>

      <Modal visible={!!viewer} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setViewer(null)}>
        <TouchableOpacity activeOpacity={1} style={styles.viewer} onPress={() => setViewer(null)}>
          {!!viewer && <Image source={{ uri: viewer }} style={{ width: width - 24, height: height * 0.75 }} resizeMode="contain" />}
          <Text style={{ color: '#fff', marginTop: 12 }}>Toca para cerrar</Text>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontWeight: '600', marginTop: 8, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  rowB: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  card: { borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1 },
  bold: { fontWeight: '700' },
  h: { fontSize: 20, fontWeight: '800', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 6 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  addBtn: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, paddingHorizontal: 9, paddingVertical: 5, maxWidth: '100%' },
  thumb: { width: 92, height: 92, borderRadius: 10, marginRight: 8 },
  removeThumb: { position: 'absolute', top: 4, right: 12, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,.65)', alignItems: 'center', justifyContent: 'center' },
  addPhoto: { width: 92, height: 92, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,.92)', alignItems: 'center', justifyContent: 'center' },
});
