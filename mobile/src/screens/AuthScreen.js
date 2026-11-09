import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons'; // Si usas CLI puro: import Ionicons from 'react-native-vector-icons/Ionicons';
import { useApp } from '../context/AppContext';
import { colors } from '../theme';

export default function AuthScreen() {
  s = createStyles();
  const { login, register } = useApp();
  const [mode, setMode] = useState('login');

  const [showPassword, setShowPassword] = useState(false);

  // Campos
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');

  // MongoDB opciones
  const [rol, setRol] = useState('usuario');
  const [presupuesto, setPresupuesto] = useState('Económico');

  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setErr('');

    if (!correo.trim() || !password.trim()) {
      setErr('Ingresa tu correo y contraseña.');
      return;
    }

    if (mode === 'register' && !nombreCompleto.trim()) {
      setErr('Ingresa tu nombre completo.');
      return;
    }

    if (mode === 'register' && password.length < 6) {
      setErr('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);

    try {
      let resultError;
      if (mode === 'login') {
        resultError = await login(correo.trim(), password);
      } else {
        const preferencias = {
          tiposDeViaje: [],
          intereses: [],
          categoriaPresupuesto: presupuesto
        };
        resultError = await register(
          nombreCompleto.trim(),
          correo.trim(),
          password,
          rol,
          preferencias
        );
      }

      if (resultError) {
        setErr(resultError);
      }
    } catch (error) {
      setErr('Ocurrió un error al procesar la solicitud.');
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    setMode(mode === 'login' ? 'register' : 'login');
    setErr('');
    setShowPassword(false);
  };

return (
    <SafeAreaView style={s.safeArea}>
      <View style={s.topRightCircle} pointerEvents="none" />
      <View style={s.bottomLeftCircle} pointerEvents="none" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.hero}>
            <Text style={s.brand}>Explora</Text>
            <View style={s.heroCopy}>
              <Text style={s.heroEyebrow}>
                {mode === 'login' ? 'QUÉ BUENO TENERTE DE VUELTA' : 'COMIENZA TU AVENTURA'}
              </Text>
              <Text style={s.heroTitle}>
                {mode === 'login' ? 'Explora nuevos caminos.' : 'Tu próxima aventura empieza aquí.'}
              </Text>
              <Text style={s.heroSubtitle}>
                {mode === 'login'
                  ? 'Inicia sesión y encuentra tu próximo lugar favorito.'
                  : 'Regístrate y descubre experiencias que recordarás.'}
              </Text>
            </View>
            <View style={s.heroDecoration} pointerEvents="none">
              <Ionicons name="compass-outline" size={76} color="rgba(255,255,255,0.12)" />
            </View>
          </View>

          <View style={s.card}>
            <Text style={s.title}>
              {mode === 'login' ? 'Inicia sesión' : 'Crea tu cuenta'}
            </Text>
            <Text style={s.cardSubtitle}>
              {mode === 'login' ? 'Ingresa tus datos para continuar' : 'Completa tus datos para registrarte'}
            </Text>

            {/* Input Nombre */}
            {mode === 'register' && (
              <View style={s.fieldGroup}>
                <Text style={s.label}>Nombre completo</Text>
                <View style={s.inputWrapper}>
                  <Ionicons name="person-outline" size={20} color="#8E8E93" style={s.inputIcon} />
                  <TextInput
                    style={s.input}
                    placeholder="Ej. Ruth Vaquerano"
                    placeholderTextColor="#797d83"
                    value={nombreCompleto}
                    onChangeText={setNombreCompleto}
                    editable={!loading}
                    autoCapitalize="words"
                  />
                </View>
              </View>
            )}

            {/* Input Correo */}
          <View style={s.fieldGroup}>
            <Text style={s.label}>Correo electrónico</Text>
            <View style={s.inputWrapper}>
              <Ionicons name="mail-outline" size={22} color="#8E8E93" style={s.inputIcon} />
              <TextInput
                style={s.input}
                placeholder={mode === 'login' ? 'Correo electrónico' : 'correo@ejemplo.com'}
                placeholderTextColor="#797d83"
                autoCapitalize="none"
                keyboardType="email-address"
                value={correo}
                onChangeText={setCorreo}
                editable={!loading}
              />
            </View>
          </View>

          {/* Input Contraseña */}
          <View style={s.fieldGroup}>
            <Text style={s.label}>Contraseña</Text>
            <View style={s.inputWrapper}>
              <Ionicons name="lock-closed-outline" size={22} color="#8E8E93" style={s.inputIcon} />
              <TextInput
                style={[s.input, { flex: 1 }]}
                placeholder={mode === 'login' ? 'Contraseña' : 'Mínimo 6 caracteres'}
                placeholderTextColor="#797d83"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                editable={!loading}
                autoCapitalize="none"
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={s.eyeBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons
                  name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                  size={22}
                  color="#64748B"
                />
              </TouchableOpacity>
            </View>
          </View>

            {/* Campos adicionales de Registro */}
            {mode === 'register' && (
              <>
                <Text style={s.label}>¿Cómo usarás Explora?</Text>
                <View style={s.row}>
                  {[
                    { id: 'usuario', label: 'Turista', icon: 'airplane-outline' },
                    { id: 'guia', label: 'Guía', icon: 'compass-outline' }
                  ].map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[s.roleCard, rol === item.id && s.roleCardActive]}
                      onPress={() => setRol(item.id)}
                    >
                      <View style={[s.roleIcon, rol === item.id && s.roleIconActive]}>
                        <Ionicons name={item.icon} size={19} color={rol === item.id ? '#fff' : colors.primary} />
                      </View>
                      <Text style={s.roleTitle}>{item.label}</Text>
                      <Text style={s.roleDescription}>
                        {item.id === 'guia' ? 'Ofrece experiencias' : 'Explora destinos'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {rol === 'usuario' && (
                  <>
                    <Text style={s.label}>Presupuesto preferido</Text>
                    <View style={s.row}>
                      {['Económico', 'Moderado', 'Lujo'].map((p) => (
                        <TouchableOpacity
                          key={p}
                          style={[s.chip, presupuesto === p && s.chipActive]}
                          onPress={() => setPresupuesto(p)}
                        >
                          <Text style={[s.chipText, presupuesto === p && s.chipTextActive]}>
                            {p}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                )}
              </>
            )}

            {/* Error */}
            {!!err && <Text style={s.errorText}>{err}</Text>}

            {/* Botón Submit */}
            {loading ? (
              <ActivityIndicator size="large" color={colors.primary || '#0B7A75'} style={{ marginVertical: 12 }} />
            ) : (
              <TouchableOpacity style={s.primaryBtn} onPress={submit} activeOpacity={0.85}>
                <Text style={s.primaryBtnText}>
                  {mode === 'login' ? 'Entrar' : 'Registrarme'}
                </Text>
              </TouchableOpacity>
            )}

            {/* Switch Mode */}
            <TouchableOpacity onPress={toggleMode} style={s.switchBtn}>
              <Text style={s.switchText}>
                {mode === 'login' ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
                <Text style={s.switchBold}>
                  {mode === 'login' ? 'Regístrate' : 'Inicia sesión'}
                </Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

let s;
const createStyles = () => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg, position: 'relative', overflow: 'hidden' },
  topRightCircle: {
    position: 'absolute',
    top: -90,
    right: -65,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: '#E4F1F1',
  },
  bottomLeftCircle: {
    position: 'absolute',
    bottom: -100,
    left: -80,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: '#EAF2F1',
  },
  scrollContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 22 },
  hero: {
    minHeight: 236,
    backgroundColor: colors.primary,
    borderRadius: 26,
    padding: 20,
    marginBottom: -26,
    overflow: 'hidden',
  },
  brand: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 0.3 },
  heroCopy: { marginTop: 16, maxWidth: '88%' },
  heroEyebrow: { fontSize: 10, fontWeight: '800', color: '#BDE4E3', letterSpacing: 1.1 },
  heroTitle: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: '#fff', marginTop: 5 },
  heroSubtitle: { color: '#E5F4F4', fontSize: 13, lineHeight: 19, marginTop: 5 },
  heroDecoration: { position: 'absolute', right: 12, bottom: 12 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 22,
    paddingTop: 34,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#173B3D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 6,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  cardSubtitle: { color: colors.muted, fontSize: 13, marginTop: 4, marginBottom: 18 },
  fieldGroup: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 7 },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
  },
  inputIcon: { marginRight: 10, color: colors.primary },
  input: { flex: 1, fontSize: 15, color: colors.text, height: '100%', fontWeight: '500' },
  eyeBtn: { paddingLeft: 8 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  chip: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.card,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  chipTextActive: { color: '#fff', fontWeight: '700' },
  roleCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.card,
    marginBottom: 14,
  },
  roleCardActive: { borderColor: colors.primary, backgroundColor: '#EFF8F7' },
  roleIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E5F2F1',
    marginBottom: 6,
  },
  roleIconActive: { backgroundColor: colors.primary },
  roleTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  roleDescription: { fontSize: 10, color: colors.muted, marginTop: 2 },
  errorText: { color: colors.danger, fontSize: 13, textAlign: 'center', marginBottom: 12, fontWeight: '600' },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  switchBtn: { marginTop: 18, alignItems: 'center', paddingVertical: 4 },
  switchText: { color: colors.muted, fontSize: 13 },
  switchBold: { color: colors.primary, fontWeight: '800' },
});