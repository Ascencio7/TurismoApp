import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { Btn } from '../components/UI';
import { colors } from '../theme';
import Input from '../components/Input';
import { nonNegativeNumericInput } from '../utils/numericInput';

const GUIDE_PRIMARY = colors.primary;

const DEPARTAMENTOS_SV = [
  'Ahuachapán',
  'Cabañas',
  'Chalatenango',
  'Cuscatlán',
  'La Libertad',
  'La Paz',
  'La Unión',
  'Morazán',
  'San Miguel',
  'San Salvador',
  'San Vicente',
  'Santa Ana',
  'Sonsonate',
  'Usulután',
];

const IDIOMAS_COMUNES = [
  'Español',
  'Inglés',
  'Francés',
  'Alemán',
  'Italiano',
  'Portugués',
  'Náhuat',
];

export default function GuideProfileScreen({ navigation }) {
  s = createStyles();
  const { guideProfile, saveGuideProfile, reloadGuideData } = useApp();

  const [licencia, setLicencia] = useState('');
  const [biografia, setBiografia] = useState('');
  const [idiomas, setIdiomas] = useState(['Español']);
  const [departamentos, setDepartamentos] = useState([]);
  const [tarifa, setTarifa] = useState('15');
  const [experiencia, setExperiencia] = useState('2');
  const [disponible, setDisponible] = useState(true);
  const [saving, setSaving] = useState(false);
  const [otroIdioma, setOtroIdioma] = useState('');

  useEffect(() => {
    if (guideProfile) {
      setLicencia(guideProfile.license || '');
      setBiografia(guideProfile.bio || '');
      setIdiomas(guideProfile.languages?.length ? guideProfile.languages : ['Español']);
      setDepartamentos(guideProfile.departments || []);
      setTarifa(String(guideProfile.hourlyRate ?? 15));
      setExperiencia(String(guideProfile.experienceYears ?? 2));
      setDisponible(guideProfile.available !== false);
    }
  }, [guideProfile]);

  const toggleIdioma = (lang) => {
    if (idiomas.includes(lang)) {
      if (idiomas.length === 1) {
        Alert.alert('Atención', 'Debes tener al menos un idioma registrado.');
        return;
      }
      setIdiomas(idiomas.filter((i) => i !== lang));
    } else {
      setIdiomas([...idiomas, lang]);
    }
  };

  const addOtroIdioma = () => {
    const val = otroIdioma.trim();
    if (!val) return;
    if (!idiomas.includes(val)) {
      setIdiomas([...idiomas, val]);
    }
    setOtroIdioma('');
  };

  const toggleDepartamento = (dep) => {
    if (departamentos.includes(dep)) {
      setDepartamentos(departamentos.filter((d) => d !== dep));
    } else {
      setDepartamentos([...departamentos, dep]);
    }
  };

  const toggleAllDepartamentos = () => {
    if (departamentos.length === DEPARTAMENTOS_SV.length) {
      setDepartamentos([]);
    } else {
      setDepartamentos([...DEPARTAMENTOS_SV]);
    }
  };

  const handleSave = async () => {
    const licTrimmed = licencia.trim();
    if (!licTrimmed) {
      Alert.alert('Campo requerido', 'Ingresa tu número de carnet o licencia de turismo CORSATUR / MITUR.');
      return;
    }
    const numTarifa = Number(tarifa);
    if (!Number.isFinite(numTarifa) || numTarifa < 0) {
      Alert.alert('Dato inválido', 'Ingresa una tarifa por hora válida (mayor o igual a 0).');
      return;
    }
    const numExp = Number(experiencia);
    if (!Number.isFinite(numExp) || numExp < 0) {
      Alert.alert('Dato inválido', 'Ingresa los años de experiencia válidos.');
      return;
    }

    setSaving(true);
    try {
      await saveGuideProfile({
        licenciaTurismo: licTrimmed,
        biografia: biografia.trim(),
        idiomas,
        departamentosCobertura: departamentos,
        tarifaPorHora: numTarifa,
        experienciaAnos: Math.round(numExp),
        disponible,
      });
      await reloadGuideData?.();
      Alert.alert('¡Perfil Guardado!', 'Tu perfil profesional de guía se actualizó exitosamente.');
      if (navigation.canGoBack()) navigation.goBack();
    } catch (err) {
      Alert.alert('Error al guardar', err.message || 'No se pudo actualizar tu perfil de guía.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1 }}
    >
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {/* Banner de Certificación */}
        <View style={s.cardBadge}>
          <View style={s.badgeIcon}>
            <Ionicons name="ribbon" size={28} color="#D97706" />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.badgeTitle}>Acreditación de Guía Turístico</Text>
            <Text style={s.badgeSub}>
              CORSATUR · Ministerio de Turismo de El Salvador (MITUR)
            </Text>
          </View>
        </View>

        {/* Sección 1: Licencia y Experiencia */}
        <View style={s.sectionCard}>
          <Text style={s.sectionTitle}>1. Licencia y Tarifas</Text>

          <Text style={s.label}>N° de Licencia / Carnet Oficial *</Text>
          <Input
            style={s.input}
            placeholder="Ej. MITUR-GT-2024-089"
            value={licencia}
            onChangeText={setLicencia}
            placeholderTextColor="#9CA3AF"
          />

          <View style={s.rowTwo}>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Años de experiencia</Text>
              <Input
                style={s.input}
                placeholder="Ej. 4"
                value={experiencia}
                onChangeText={(value) => setExperiencia(nonNegativeNumericInput(value, true))}
                keyboardType="numeric"
                placeholderTextColor="#9CA3AF"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Tarifa base ($ USD / hora)</Text>
              <Input
                style={s.input}
                placeholder="Ej. 20"
                value={tarifa}
                onChangeText={(value) => setTarifa(nonNegativeNumericInput(value))}
                keyboardType="decimal-pad"
                placeholderTextColor="#9CA3AF"
              />
            </View>
          </View>
        </View>

        {/* Sección 2: Idiomas */}
        <View style={s.sectionCard}>
          <Text style={s.sectionTitle}>2. Idiomas que Dominas *</Text>
          <Text style={s.helpText}>Selecciona los idiomas en los que puedes guiar grupos:</Text>

          <View style={s.chipsWrap}>
            {IDIOMAS_COMUNES.map((lang) => {
              const active = idiomas.includes(lang);
              return (
                <TouchableOpacity
                  key={lang}
                  style={[s.chip, active && s.chipActive]}
                  onPress={() => toggleIdioma(lang)}
                >
                  <Ionicons
                    name={active ? 'checkmark-circle' : 'add-circle-outline'}
                    size={16}
                    color={active ? '#fff' : GUIDE_PRIMARY}
                  />
                  <Text style={[s.chipText, active && s.chipTextActive]}>{lang}</Text>
                </TouchableOpacity>
              );
            })}
            {idiomas
              .filter((i) => !IDIOMAS_COMUNES.includes(i))
              .map((customLang) => (
                <TouchableOpacity
                  key={customLang}
                  style={[s.chip, s.chipActive]}
                  onPress={() => toggleIdioma(customLang)}
                >
                  <Ionicons name="checkmark-circle" size={16} color="#fff" />
                  <Text style={[s.chipText, s.chipTextActive]}>{customLang}</Text>
                </TouchableOpacity>
              ))}
          </View>

          <View style={s.addCustomLangRow}>
            <Input
              style={[s.input, { flex: 1 }]}
              placeholder="Otro idioma..."
              value={otroIdioma}
              onChangeText={setOtroIdioma}
              placeholderTextColor="#9CA3AF"
            />
            <TouchableOpacity style={s.addLangBtn} onPress={addOtroIdioma}>
              <Text style={s.addLangBtnText}>Agregar</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Sección 3: Cobertura Territorial */}
        <View style={s.sectionCard}>
          <View style={s.coverageHeader}>
            <View style={{ flex: 1 }}>
              <Text style={s.sectionTitle}>3. Departamentos de Cobertura</Text>
              <Text style={s.helpText}>Zonas donde ofreces tus servicios en El Salvador:</Text>
            </View>
            <TouchableOpacity onPress={toggleAllDepartamentos} style={s.selectAllBtn}>
              <Text style={s.selectAllText}>
                {departamentos.length === DEPARTAMENTOS_SV.length ? 'Desmarcar' : 'Todos'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={s.chipsWrap}>
            {DEPARTAMENTOS_SV.map((dep) => {
              const active = departamentos.includes(dep);
              return (
                <TouchableOpacity
                  key={dep}
                  style={[s.chip, active && s.chipActive]}
                  onPress={() => toggleDepartamento(dep)}
                >
                  <Text style={[s.chipText, active && s.chipTextActive]}>{dep}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Sección 4: Biografía y Especialidad */}
        <View style={s.sectionCard}>
          <Text style={s.sectionTitle}>4. Biografía y Especialidades</Text>
          <Text style={s.helpText}>
            Cuéntale a los viajeros sobre tu experiencia, rutas favoritas y tipo de turismo (senderismo, volcanes, aviturismo, arqueología, surf):
          </Text>

          <Input
            style={[s.input, s.multilineInput]}
            placeholder="Ej. Guía certificado con 5 años guiando ascensos en el Volcán de Santa Ana y la Ruta de las Flores. Especialista en flora nativa y fotografía de naturaleza..."
            value={biografia}
            onChangeText={setBiografia}
            multiline
            numberOfLines={4}
            placeholderTextColor="#9CA3AF"
          />
        </View>

        {/* Sección 5: Estado de Disponibilidad */}
        <View style={s.sectionCard}>
          <View style={s.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.sectionTitle}>Estado de Disponibilidad</Text>
              <Text style={s.helpText}>
                {disponible
                  ? 'Estás aceptando nuevas solicitudes de guianza turística.'
                  : 'Pausado: no aparecerás disponible para nuevas reservas.'}
              </Text>
            </View>
            <Switch
              value={disponible}
              onValueChange={setDisponible}
              trackColor={{ false: '#767577', true: '#2ECC71' }}
              thumbColor="#fff"
            />
          </View>
        </View>

        {/* Botón Guardar */}
        <View style={s.submitRow}>
          <Btn
            title={saving ? 'Guardando cambios…' : 'Guardar Perfil Profesional'}
            onPress={handleSave}
            disabled={saving}
            style={{ backgroundColor: GUIDE_PRIMARY }}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

let s;
const createStyles = () => StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, backgroundColor: colors.bg },
  cardBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  badgeIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFBEB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeTitle: { fontSize: 14, fontWeight: '800', color: '#92400E' },
  badgeSub: { fontSize: 12, color: '#B45309', marginTop: 2 },
  sectionCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.text, marginBottom: 4 },
  helpText: { fontSize: 12, color: colors.muted, marginBottom: 10, lineHeight: 17 },
  label: { fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 5, marginTop: 8 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.text,
  },
  multilineInput: { minHeight: 90, textAlignVertical: 'top' },
  rowTwo: { flexDirection: 'row', gap: 10 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 5,
  },
  chipActive: {
    backgroundColor: GUIDE_PRIMARY,
    borderColor: GUIDE_PRIMARY,
  },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.text },
  chipTextActive: { color: '#fff', fontWeight: '700' },
  addCustomLangRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  addLangBtn: {
    backgroundColor: '#E5F4EC',
    borderRadius: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLangBtnText: { color: GUIDE_PRIMARY, fontSize: 12, fontWeight: '700' },
  coverageHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectAllBtn: { padding: 4 },
  selectAllText: { color: GUIDE_PRIMARY, fontSize: 12, fontWeight: '700' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  submitRow: { marginTop: 6 },
});
