import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useApp } from '../context/AppContext';
import { Btn, Chip, Section } from '../components/UI';
import { TRIP_TYPES, INTERESTS, BUDGETS } from '../data/mock';
import AntDesign from 'react-native-vector-icons/AntDesign';
import { colors } from '../theme';

function PasswordField({ placeholder, value, onChangeText, visible, onToggle, editable }) {
  return (
    <View style={s.passwordInputWrap}>
      <TextInput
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
        <Ionicons name={visible ? 'eye-outline' : 'eye-off-outline'} size={22} color="#64748B" />
      </TouchableOpacity>
    </View>
  );
}

export default function ProfileScreen({ navigation }) {
  const { user, prefs, togglePref, setBudgetPref, favorites, savedPlaces, removeSavedPlace, destinations, logout, changePassword, uploadProfilePhoto } = useApp();
  const isAdmin = user?.role === 'admin';
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const favs = destinations ? destinations.filter((d) => favorites.includes(d.id)) : [];
  // Opciones: las fijas + las que existan en los destinos de Atlas
  const tripTypes = useMemo(() => [...new Set([...TRIP_TYPES, ...destinations.flatMap((d) => d.types)])], [destinations]);
  const interestOpts = useMemo(() => [...new Set([...INTERESTS, ...destinations.flatMap((d) => d.interests)])], [destinations]);
  const roleLabel = { admin: 'Administrador', guia: 'Guía' }[user?.role];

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

  const chooseProfilePhoto = async () => {
    setPhotoBusy(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permiso requerido', 'Permite el acceso a tus fotos para elegir una imagen.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.82, allowsEditing: true, aspect: [1, 1] });
      if (result.canceled) return;
      await uploadProfilePhoto(result.assets[0]);
      Alert.alert('Foto actualizada', 'Tu foto de perfil se guardó correctamente.');
    } catch (error) {
      Alert.alert('No se pudo guardar la foto', error.message);
    } finally {
      setPhotoBusy(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }}>
      <View style={s.head}>
        {user?.photo
          ? <Image source={{ uri: user.photo }} style={s.avatar} />
          : <Text style={{ fontSize: 44 }}><AntDesign name="user" color="#000" size={24} /></Text>}
        <Text style={s.name}>{user?.nombre || user?.name || 'Usuario'}</Text>
        <Text style={{ color: colors.muted }}>{user?.correo || user?.email}</Text>
        {!!roleLabel && <Text style={s.badge}>{roleLabel}</Text>}
        <Btn
          title={photoBusy ? 'Subiendo foto…' : user?.photo ? 'Actualizar foto de perfil' : 'Agregar foto de perfil'}
          kind="ghost"
          onPress={chooseProfilePhoto}
          disabled={photoBusy}
          style={{ marginTop: 10 }}
        />
      </View>

      {!isAdmin && <Section title="Mis preferencias de viaje">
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
      </Section>}

      <Section title="Seguridad">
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
        />
      </Section>

      {!isAdmin && <Section title="Lugares guardados">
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
                  onPress={async () => {
                    try {
                      await removeSavedPlace(place.id);
                    } catch (error) {
                      Alert.alert('No se quitó el lugar guardado', error.message);
                    }
                  }}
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
      </Section>}

      {!isAdmin && <Btn
        title="Atención al cliente"
        kind="ghost"
        onPress={() => navigation.navigate('Soporte')}
        style={{ marginTop: 20 }}
      />}

      <Btn
        title="Cerrar sesión"
        kind="danger"
        onPress={handleLogout}
        style={{ marginTop: 10 }}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  head: { alignItems: 'center', paddingVertical: 10 },
  avatar: { width: 88, height: 88, borderRadius: 44, marginBottom: 8, backgroundColor: colors.border },
  name: { fontSize: 22, fontWeight: '800', color: colors.text },
  label: { fontWeight: '600', color: colors.muted, marginTop: 10, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  muted: { color: colors.muted, fontSize: 13 },
  passwordInputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, marginTop: 8 },
  passwordInput: { flex: 1, paddingHorizontal: 12, paddingVertical: 10, color: colors.text },
  passwordEye: { paddingHorizontal: 12, paddingVertical: 8 },
  badge: { marginTop: 6, backgroundColor: colors.primary, color: '#fff', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, fontSize: 12, fontWeight: '700', overflow: 'hidden' },
  fav: {
    color: colors.text,
    marginTop: 3,
  },
  savedPlace: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 12, borderRadius: 10, marginBottom: 6, borderWidth: 1, borderColor: colors.border },
  collectionLabel: { color: colors.primary, fontWeight: '700', fontSize: 12 },
  removeSaved: { padding: 8, marginLeft: 6 },
});