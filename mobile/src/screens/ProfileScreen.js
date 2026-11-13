import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Alert, Image, Switch } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Input from '../components/Input';
import BottomSheet from '../components/BottomSheet';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useApp } from '../context/AppContext';
import { Btn, Chip } from '../components/UI';
import { TRIP_TYPES, INTERESTS, BUDGETS } from '../data/mock';
import { colors } from '../theme';

function PasswordField({ placeholder, value, onChangeText, visible, onToggle, editable }) {
  return (
    <View style={s.passwordInputWrap}>
      <Input
        style={s.passwordInput}
        placeholder={placeholder}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={!visible}
        autoCapitalize="none"
        editable={editable}
      />
      <TouchableOpacity
        onPress={onToggle}
        style={s.passwordEye}
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        disabled={!editable}
      >
        <Ionicons name={visible ? 'eye-outline' : 'eye-off-outline'} size={22} color={colors.muted} />
      </TouchableOpacity>
    </View>
  );
}

function ProfileSection({ title, icon, children }) {
  return (
    <View style={s.sectionCard}>
      <View style={s.sectionHeading}>
        <View style={s.sectionIcon}>
          <Ionicons name={icon} size={19} color={colors.primary} />
        </View>
        <Text style={s.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export default function ProfileScreen({ navigation }) {
  s = createStyles();
  const insets = useSafeAreaInsets();
  const { user, prefs, togglePref, setBudgetPref, favorites, savedPlaces, removeSavedPlace, destinations, logout, changePassword, uploadProfilePhoto, darkMode, toggleDarkMode } = useApp();
  const isAdmin = user?.role === 'admin';
  const isGuide = user?.role === 'guia';
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState(null); // foto elegida, esperando "Guardar"
  const favs = destinations ? destinations.filter((d) => favorites.includes(d.id)) : [];
  // Opciones: las fijas + las que existan en los destinos de Atlas
  const tripTypes = useMemo(() => [...new Set([...TRIP_TYPES, ...destinations.flatMap((d) => d.types)])], [destinations]);
  const interestOpts = useMemo(() => [...new Set([...INTERESTS, ...destinations.flatMap((d) => d.interests)])], [destinations]);
  const roleLabel = { admin: 'Administrador', guia: 'Guía', usuario: 'Turista' }[user?.role];

  // La función DEBE estar dentro del componente
  const handleLogout = () => {
    Alert.alert(
      'Cerrar sesión',
      '¿Estás seguro de que deseas salir de tu cuenta?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Cerrar sesión', 
          style: 'destructive', 
          onPress: () => logout() 
        }
      ],
      { cancelable: true }
    );
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Faltan datos', 'Completa los tres campos de contraseña.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Contraseña muy corta', 'La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Las contraseñas no coinciden', 'Confirma la nueva contraseña correctamente.');
      return;
    }

    setPasswordBusy(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      Alert.alert('Contraseña actualizada', 'Ya puedes usar tu nueva contraseña la próxima vez que inicies sesión.');
    } catch (error) {
      Alert.alert('No se pudo cambiar la contraseña', error.message);
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleToggleDarkMode = async () => {
    try {
      await toggleDarkMode();
    } catch (error) {
      Alert.alert('No se pudo cambiar la apariencia', error.message);
    }
  };

  // 1) Elegir la foto (SIN el recortador nativo, que muestra "Cortar" en vez de "Guardar").
  const chooseProfilePhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permiso requerido', 'Permite el acceso a tus fotos para elegir una imagen.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: false });
      if (result.canceled) return;
      setPendingPhoto(result.assets[0]); // abre la vista previa con el botón "Guardar"
    } catch (error) {
      Alert.alert('No se pudo abrir la galería', error.message);
    }
  };

  // 2) Guardar de verdad al tocar "Guardar".
  const savePendingPhoto = async () => {
    if (!pendingPhoto) return;
    setPhotoBusy(true);
    try {
      await uploadProfilePhoto(pendingPhoto);
      setPendingPhoto(null);
      Alert.alert('Foto actualizada', 'Tu foto de perfil se guardó correctamente.');
    } catch (error) {
      Alert.alert('No se pudo guardar la foto', error.message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const confirmRemoveSavedPlace = (place, destination) => Alert.alert(
    'Quitar lugar guardado',
    `¿Quieres quitar ${destination.name} de la colección “${place.collection}”?`,
    [
      { text: 'Conservar', style: 'cancel' },
      {
        text: 'Quitar',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeSavedPlace(place.id);
          } catch (error) {
            Alert.alert('No se quitó el lugar guardado', error.message);
          }
        },
      },
    ],
  );

  return (
    <ScrollView style={s.page} contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 40 }]}>
      <View style={s.profileHero}>
        <View style={s.profileHeroTop}>
          <View style={{ flex: 1 }}>
            <Text style={s.profileEyebrow}>{isAdmin ? 'CUENTA DE ADMINISTRACIÓN' : 'TU ESPACIO EN EXPLORA'}</Text>
            <Text style={s.profileTitle}>{isAdmin ? 'Perfil de administrador' : 'Mi perfil'}</Text>
          </View>
          <View style={s.profileHeroIcon}><Ionicons name="person-circle-outline" size={23} color="#fff" /></View>
        </View>
        <View style={s.identityRow}>
          <TouchableOpacity
            style={s.avatarButton}
            onPress={chooseProfilePhoto}
            disabled={photoBusy}
            accessibilityRole="button"
            accessibilityLabel={user?.photo ? 'Actualizar foto de perfil' : 'Agregar foto de perfil'}
          >
            {user?.photo
              ? <Image source={{ uri: user.photo }} style={s.avatar} />
              : <View style={s.avatarFallback}><Ionicons name="person" size={34} color={colors.primary} /></View>}
            <View style={s.cameraBadge}><Ionicons name="camera" size={13} color="#fff" /></View>
          </TouchableOpacity>
          <View style={s.identityDetails}>
            <Text style={s.name} numberOfLines={1}>{user?.nombre || user?.name || 'Usuario'}</Text>
            <Text style={s.profileEmail} numberOfLines={1}>{user?.correo || user?.email}</Text>
            {!!roleLabel && <Text style={s.badge}>{roleLabel}</Text>}
          </View>
        </View>
        <View style={s.profileSummary}>
          {!isAdmin && !isGuide && (
            <View style={s.summaryItem}>
              <Ionicons name="bookmark-outline" size={15} color="#C9E8E3" />
              <Text style={s.summaryText}>{savedPlaces.length || favs.length} lugares guardados</Text>
            </View>
          )}
          <TouchableOpacity
            style={s.changePhotoButton}
            onPress={chooseProfilePhoto}
            disabled={photoBusy}
            accessibilityRole="button"
          >
            <Text style={s.changePhotoText}>{photoBusy ? 'Subiendo foto…' : user?.photo ? 'Cambiar foto' : 'Agregar foto'}</Text>
            {!photoBusy && <Ionicons name="arrow-forward" size={14} color="#fff" />}
          </TouchableOpacity>
        </View>
      </View>

      <ProfileSection title="Apariencia" icon="moon-outline">
        <View style={s.themeRow}>
          <View style={s.themeText}>
            <Text style={s.themeTitle}>Modo oscuro</Text>
            <Text style={s.muted}>Solo cambia la apariencia de tu cuenta en este dispositivo.</Text>
          </View>
          <Switch
            value={darkMode}
            onValueChange={handleToggleDarkMode}
            trackColor={{ false: '#CBD5E1', true: colors.primary }}
            thumbColor="#fff"
            accessibilityLabel="Activar modo oscuro"
          />
        </View>
      </ProfileSection>

      {!isAdmin && !isGuide && <ProfileSection title="Mis preferencias de viaje" icon="options-outline">
        <Text style={s.muted}>Las usamos para sugerirte destinos en Explorar. Se guardan en tu cuenta.</Text>
        <Text style={s.label}>Tipos de viaje</Text>
        <View style={s.row}>
          {tripTypes.map((t) => (
            <Chip
              key={t}
              label={t}
              active={prefs?.types?.includes(t)}
              onPress={() => togglePref('types', t)}
            />
          ))}
        </View>

        <Text style={s.label}>Intereses</Text>
        <View style={s.row}>
          {interestOpts.map((t) => (
            <Chip
              key={t}
              label={t}
              active={prefs?.interests?.includes(t)}
              onPress={() => togglePref('interests', t)}
            />
          ))}
        </View>

        <Text style={s.label}>Presupuesto</Text>
        <View style={s.row}>
          {BUDGETS.map((t) => (
            <Chip key={t} label={t} active={prefs?.budget === t} onPress={() => setBudgetPref(t)} />
          ))}
        </View>
      </ProfileSection>}

      <ProfileSection title="Seguridad de la cuenta" icon="shield-checkmark-outline">
        <Text style={s.muted}>Confirma tu contraseña actual para guardar una nueva.</Text>
        <PasswordField
          placeholder="Contraseña actual"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          visible={showCurrentPassword}
          onToggle={() => setShowCurrentPassword((visible) => !visible)}
          editable={!passwordBusy}
        />
        <PasswordField
          placeholder="Nueva contraseña (mínimo 6 caracteres)"
          value={newPassword}
          onChangeText={setNewPassword}
          visible={showNewPassword}
          onToggle={() => setShowNewPassword((visible) => !visible)}
          editable={!passwordBusy}
        />
        <PasswordField
          placeholder="Confirmar nueva contraseña"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          visible={showConfirmPassword}
          onToggle={() => setShowConfirmPassword((visible) => !visible)}
          editable={!passwordBusy}
        />
        <Btn
          title={passwordBusy ? 'Actualizando…' : 'Cambiar contraseña'}
          onPress={handleChangePassword}
          disabled={passwordBusy}
          style={s.passwordSubmit}
        />
      </ProfileSection>

      {!isAdmin && !isGuide && <ProfileSection title="Lugares guardados" icon="bookmark-outline">
        {favs.length === 0 && (
          <Text style={s.muted}>Guarda destinos desde su pantalla de detalle.</Text>
        )}
        {savedPlaces.length > 0
          ? savedPlaces.map((place) => {
            const destination = destinations.find((item) => item.id === place.destId);
            if (!destination) return null;
            return (
              <View key={place.id} style={s.savedPlace}>
                <TouchableOpacity style={{ flex: 1 }} onPress={() => navigation.navigate('Destino', { id: destination.id })}>
                  <Text style={s.collectionLabel}>{place.collection}</Text>
                  <Text style={s.fav}><Ionicons name="location-sharp" color="#c51e1e" size={20} />{destination.name} — {destination.city}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => confirmRemoveSavedPlace(place, destination)}
                  accessibilityRole="button"
                  accessibilityLabel={`Quitar ${destination.name} de ${place.collection}`}
                  style={s.removeSaved}
                >
                  <Ionicons name="trash-outline" size={19} color={colors.danger} />
                </TouchableOpacity>
              </View>
            );
          })
          : favs.map((destination) => (
            <Text key={destination.id} style={s.fav} onPress={() => navigation.navigate('Destino', { id: destination.id })}>
              {destination.emoji} {destination.name} — {destination.city}
            </Text>
          ))}
      </ProfileSection>}

      {!isAdmin && <Btn
        title="Atención al cliente"
        kind="ghost"
        onPress={() => navigation.navigate('Soporte')}
        style={{ marginTop: 20 }}
      />}

      <TouchableOpacity
        style={s.logoutCard}
        onPress={handleLogout}
        accessibilityRole="button"
        accessibilityLabel="Cerrar sesión"
      >
        <View style={s.logoutIcon}><Ionicons name="log-out-outline" size={20} color={colors.danger} /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.logoutTitle}>Cerrar sesión</Text>
        </View>
        <Ionicons name="chevron-forward" size={19} color={colors.danger} />
      </TouchableOpacity>

      <BottomSheet visible={!!pendingPhoto} onClose={() => !photoBusy && setPendingPhoto(null)}>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', textAlign: 'center' }}>Nueva foto de perfil</Text>
        <View style={{ alignItems: 'center', marginVertical: 16 }}>
          {!!pendingPhoto && (
            <Image
              source={{ uri: pendingPhoto.uri }}
              style={{ width: 180, height: 180, borderRadius: 90, backgroundColor: colors.bg, borderWidth: 3, borderColor: colors.primary }}
              resizeMode="cover"
            />
          )}
        </View>
        <Btn title={photoBusy ? 'Guardando…' : 'Guardar'} onPress={savePendingPhoto} disabled={photoBusy} />
        <Btn title="Elegir otra foto" kind="ghost" style={{ marginTop: 8 }} onPress={chooseProfilePhoto} disabled={photoBusy} />
        <Btn title="Cancelar" kind="ghost" style={{ marginTop: 8 }} onPress={() => setPendingPhoto(null)} disabled={photoBusy} />
      </BottomSheet>
    </ScrollView>
  );
}

let s;
const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 30 },
  profileHero: { backgroundColor: colors.primary, borderRadius: 24, padding: 18, marginBottom: 4, overflow: 'hidden' },
  profileHeroTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  profileEyebrow: { color: '#BDE4E0', fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  profileTitle: { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 4 },
  profileHeroIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  identityRow: { flexDirection: 'row', alignItems: 'center' },
  avatarButton: { width: 76, height: 76, borderRadius: 38, borderWidth: 2, borderColor: '#fff', position: 'relative' },
  avatar: { width: '100%', height: '100%', borderRadius: 38, backgroundColor: '#DDE9E7' },
  avatarFallback: { width: '100%', height: '100%', borderRadius: 38, backgroundColor: '#E7F3F1', alignItems: 'center', justifyContent: 'center' },
  cameraBadge: { position: 'absolute', right: -2, bottom: -1, width: 25, height: 25, borderRadius: 13, backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  identityDetails: { flex: 1, marginLeft: 14 },
  name: { fontSize: 18, fontWeight: '800', color: '#fff' },
  profileEmail: { color: '#E0F0EE', fontSize: 12, marginTop: 4 },
  profileSummary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.2)', paddingTop: 13, marginTop: 16 },
  summaryItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  summaryText: { color: '#E0F0EE', fontSize: 11, fontWeight: '600' },
  changePhotoButton: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 12, paddingHorizontal: 11, paddingVertical: 8 },
  changePhotoText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  sectionCard: { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 15, marginTop: 14 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  sectionIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  sectionTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  themeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 3 },
  themeText: { flex: 1 },
  themeTitle: { color: colors.text, fontSize: 14, fontWeight: '700', marginBottom: 4 },
  logoutCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 13, marginTop: 18 },
  logoutIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  logoutTitle: { color: colors.danger, fontSize: 14, fontWeight: '800' },
  logoutSubtitle: { color: colors.muted, fontSize: 11, marginTop: 2 },
  label: { fontWeight: '600', color: colors.muted, marginTop: 10, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  muted: { color: colors.muted, fontSize: 13 },
  passwordInputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 13, marginTop: 12, marginBottom: 4 },
  passwordInput: { flex: 1, paddingHorizontal: 12, paddingVertical: 10, color: colors.text },
  passwordEye: { paddingHorizontal: 12, paddingVertical: 8 },
  passwordSubmit: { marginTop: 12 },
  badge: { alignSelf: 'flex-start', marginTop: 7, backgroundColor: 'rgba(255,255,255,0.18)', color: '#fff', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, fontSize: 10, fontWeight: '700', overflow: 'hidden' },
  fav: {
    color: colors.text,
    marginTop: 3,
  },
  savedPlace: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, padding: 12, borderRadius: 14, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  collectionLabel: { color: colors.primary, fontWeight: '700', fontSize: 12 },
  removeSaved: { padding: 8, marginLeft: 6 },
});