import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { useApp } from '../context/AppContext';
import { Btn, Chip, Section } from '../components/UI';
import { TRIP_TYPES, INTERESTS, BUDGETS } from '../data/mock';
import { colors } from '../theme';

export default function ProfileScreen({ navigation }) {
  const { user, prefs, togglePref, setBudgetPref, favorites, destinations, logout } = useApp();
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

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }}>
      <View style={s.head}>
        <Text style={{ fontSize: 44 }}>🙂</Text>
        <Text style={s.name}>{user?.nombre || user?.name || 'Usuario'}</Text>
        <Text style={{ color: colors.muted }}>{user?.correo || user?.email}</Text>
        {!!roleLabel && <Text style={s.badge}>{roleLabel}</Text>}
      </View>

      <Section title="Mis preferencias de viaje">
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
      </Section>

      <Section title="❤️ Destinos favoritos">
        {favs.length === 0 && (
          <Text style={s.muted}>Guarda destinos desde su pantalla de detalle.</Text>
        )}
        {favs.map((d) => (
          <Text
            key={d.id}
            style={s.fav}
            onPress={() => navigation.navigate('Destino', { id: d.id })}
          >
            {d.emoji} {d.name} — {d.city}
          </Text>
        ))}
      </Section>

      <Btn
        title="🛟 Atención al cliente"
        kind="ghost"
        onPress={() => navigation.navigate('Soporte')}
        style={{ marginTop: 20 }}
      />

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
  name: { fontSize: 22, fontWeight: '800', color: colors.text },
  label: { fontWeight: '600', color: colors.muted, marginTop: 10, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  muted: { color: colors.muted, fontSize: 13 },
  badge: { marginTop: 6, backgroundColor: colors.primary, color: '#fff', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, fontSize: 12, fontWeight: '700', overflow: 'hidden' },
  fav: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: colors.border
  },
});