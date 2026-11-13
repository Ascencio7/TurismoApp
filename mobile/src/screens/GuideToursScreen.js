import React, { useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { Btn, Section } from '../components/UI';
import { colors } from '../theme';
import Input from '../components/Input';
import { nonNegativeNumericInput } from '../utils/numericInput';

const emptyForm = { destinoId: '', titulo: '', descripcion: '', duracionHoras: '1', precioPorPersona: '', incluye: '', activo: true };

export default function GuideToursScreen() {
  s = createStyles();
  const insets = useSafeAreaInsets();
  const { destinations, tourServices, saveTourService, deleteTourService } = useApp();
  const [formVisible, setFormVisible] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm, destinoId: destinations[0]?.id || '' });
    setFormVisible(true);
  };

  const openEdit = (tour) => {
    setEditingId(tour.id);
    setForm({
      destinoId: tour.destId,
      titulo: tour.title,
      descripcion: tour.description,
      duracionHoras: String(tour.duration || 1),
      precioPorPersona: String(tour.price),
      incluye: tour.includes.join(', '),
      activo: tour.active,
    });
    setFormVisible(true);
  };

  const save = async () => {
    const title = form.titulo.trim();
    const price = Number(form.precioPorPersona);
    const duration = Number(form.duracionHoras);
    if (!form.destinoId || !title || !Number.isFinite(price) || price < 0 || !Number.isFinite(duration) || duration < 0.1) {
      Alert.alert('Revisa los datos', 'Selecciona un destino e ingresa un nombre, una duración y un precio válidos.');
      return;
    }
    setSaving(true);
    try {
      await saveTourService({
        destinoId: form.destinoId,
        titulo: title,
        descripcion: form.descripcion.trim(),
        duracionHoras: duration,
        precioPorPersona: price,
        incluye: form.incluye.split(',').map((item) => item.trim()).filter(Boolean),
        activo: form.activo,
      }, editingId);
      setFormVisible(false);
    } catch (error) {
      Alert.alert('No se guardó el tour', error.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = (tour) => Alert.alert('Eliminar tour', `¿Eliminar “${tour.title}”?`, [
    { text: 'Cancelar', style: 'cancel' },
    {
      text: 'Eliminar',
      style: 'destructive',
      onPress: async () => {
        try {
          await deleteTourService(tour.id);
        } catch (error) {
          Alert.alert('No se eliminó el tour', error.message);
        }
      },
    },
  ]);

  return (
    <View style={s.page}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.intro}>Publica y administra los tours asociados a los destinos que guías.</Text>
        <Btn title="+ Publicar un tour" onPress={openCreate} disabled={!destinations.length} />
        {!destinations.length && <Text style={s.muted}>No hay destinos disponibles para asociar a un tour.</Text>}
        <Section title="Mis tours">
          {!tourServices.length && <Text style={s.muted}>Aún no has publicado tours.</Text>}
          {tourServices.map((tour) => {
            const destination = destinations.find((item) => item.id === tour.destId);
            return (
              <View key={tour.id} style={s.card}>
                <View style={s.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.title}>{tour.title}</Text>
                    <Text style={s.muted}>{destination ? `${destination.name} · ${destination.city}` : 'Destino no disponible'}</Text>
                  </View>
                  <Text style={[s.status, !tour.active && s.inactive]}>{tour.active ? 'Activo' : 'Inactivo'}</Text>
                </View>
                {!!tour.description && <Text style={s.description}>{tour.description}</Text>}
                <Text style={s.price}>${tour.price} por persona · {tour.duration} h</Text>
                {!!tour.includes.length && <Text style={s.muted}>Incluye: {tour.includes.join(', ')}</Text>}
                <View style={s.actions}>
                  <TouchableOpacity style={s.action} onPress={() => openEdit(tour)} accessibilityRole="button">
                    <Ionicons name="create-outline" size={18} color={colors.primary} />
                    <Text style={s.actionText}>Editar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={s.action} onPress={() => remove(tour)} accessibilityRole="button">
                    <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    <Text style={[s.actionText, { color: colors.danger }]}>Eliminar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </Section>
      </ScrollView>

      <Modal visible={formVisible} animationType="slide" onRequestClose={() => setFormVisible(false)}>
        <ScrollView style={s.page} contentContainerStyle={[s.modalContent, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 48 }]} keyboardShouldPersistTaps="handled">
          <Text style={s.modalTitle}>{editingId ? 'Editar tour' : 'Publicar un tour'}</Text>
          <Text style={s.label}>Destino</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {destinations.map((destination) => (
              <TouchableOpacity
                key={destination.id}
                style={[s.destinationChoice, form.destinoId === destination.id && s.destinationSelected]}
                onPress={() => setForm((current) => ({ ...current, destinoId: destination.id }))}
              >
                <Text style={[s.destinationText, form.destinoId === destination.id && s.destinationSelectedText]}>{destination.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <Text style={s.label}>Nombre del tour</Text>
          <Input style={s.input} value={form.titulo} onChangeText={(titulo) => setForm((current) => ({ ...current, titulo }))} placeholder="Ej. Caminata guiada al volcán" />
          <Text style={s.label}>Descripción</Text>
          <Input style={[s.input, s.multiline]} value={form.descripcion} onChangeText={(descripcion) => setForm((current) => ({ ...current, descripcion }))} placeholder="Describe el recorrido" multiline />
          <View style={s.numberRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Duración (horas)</Text>
              <Input style={s.input} value={form.duracionHoras} onChangeText={(duracionHoras) => setForm((current) => ({ ...current, duracionHoras: nonNegativeNumericInput(duracionHoras) }))} keyboardType="decimal-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Precio por persona ($)</Text>
              <Input style={s.input} value={form.precioPorPersona} onChangeText={(precioPorPersona) => setForm((current) => ({ ...current, precioPorPersona: nonNegativeNumericInput(precioPorPersona) }))} keyboardType="decimal-pad" />
            </View>
          </View>
          <Text style={s.label}>¿Qué incluye? (separa los elementos con comas)</Text>
          <Input style={s.input} value={form.incluye} onChangeText={(incluye) => setForm((current) => ({ ...current, incluye }))} placeholder="Guía, entrada, hidratación" />
          <TouchableOpacity style={s.activeToggle} onPress={() => setForm((current) => ({ ...current, activo: !current.activo }))} accessibilityRole="switch" accessibilityState={{ checked: form.activo }}>
            <Ionicons name={form.activo ? 'checkbox' : 'square-outline'} size={22} color={colors.primary} />
            <Text style={s.activeText}>Disponible para reservar</Text>
          </TouchableOpacity>
          <Btn title={saving ? 'Guardando…' : 'Guardar tour'} onPress={save} disabled={saving} style={{ backgroundColor: colors.primary }} />
          <Btn title="Cancelar" kind="ghost" onPress={() => setFormVisible(false)} disabled={saving} style={{ marginTop: 8 }} />
        </ScrollView>
      </Modal>
    </View>
  );
}

let s;
const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16 },
  intro: { color: colors.muted, fontSize: 14, lineHeight: 20, marginBottom: 12 },
  muted: { color: colors.muted, fontSize: 13, marginTop: 4 },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 13, marginBottom: 9 },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  title: { color: colors.text, fontSize: 15, fontWeight: '800' },
  status: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  inactive: { color: colors.muted },
  description: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 7 },
  price: { color: colors.primary, fontSize: 13, fontWeight: '700', marginTop: 7 },
  actions: { flexDirection: 'row', borderTopWidth: 1, borderColor: colors.border, marginTop: 10, paddingTop: 8 },
  action: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingRight: 18 },
  actionText: { color: colors.primary, fontSize: 13, fontWeight: '600', marginLeft: 5 },
  modalContent: { padding: 18, paddingBottom: 32 },
  modalTitle: { color: colors.text, fontSize: 21, fontWeight: '800', marginBottom: 12 },
  label: { color: colors.text, fontSize: 13, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: colors.text },
  multiline: { minHeight: 86, textAlignVertical: 'top' },
  numberRow: { flexDirection: 'row', gap: 10 },
  destinationChoice: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, marginRight: 7 },
  destinationSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  destinationText: { color: colors.text, fontSize: 13 },
  destinationSelectedText: { color: '#fff', fontWeight: '700' },
  activeToggle: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  activeText: { color: colors.text, fontWeight: '600', marginLeft: 8 },
});
