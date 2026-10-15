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
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons'; // Si usas CLI puro: import Ionicons from 'react-native-vector-icons/Ionicons';
import { useApp } from '../context/AppContext';
import { colors } from '../theme';

export default function AuthScreen() {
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
      {/* Círculos decorativos grandes en las esquinas */}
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
          {/* Header */}
            {mode === 'login' && (
              <View style={s.header}>
                <View style={s.iconBadge}>
                  <Image
                    source={require('../../assets/images/logo3.png')}
                    style={s.headerImage}
                    resizeMode="contain"
                  />
                </View>
              </View>
          )}

          {/* Form Card */}
          <View style={s.card}>
            <Text style={s.title}>
              {mode === 'login' ? '¡Hola de nuevo!' : 'Crear Cuenta'}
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
            {mode === 'register' && <Text style={s.label}>Correo electrónico</Text>}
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
            {mode === 'register' && <Text style={s.label}>Contraseña</Text>}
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
                <Text style={s.label}>Tipo de usuario</Text>
                <View style={s.row}>
                  {[
                    { id: 'usuario', label: 'Turista', icon: 'person-outline' },
                    { id: 'guia', label: 'Guía', icon: 'flag-outline' }
                  ].map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[s.chip, rol === item.id && s.chipActive]}
                      onPress={() => setRol(item.id)}
                    >
                      <Ionicons
                        name={item.icon}
                        size={16}
                        color={rol === item.id ? '#FFFFFF' : '#4A5568'}
                      />
                      <Text style={[s.chipText, rol === item.id && s.chipTextActive]}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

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

const s = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#005F73',
    position: 'relative',
    overflow: 'hidden',
  },
  // Círculo decorativo minimalista superior derecho
  topRightCircle: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255, 255, 255, 0.04)', 
  },
  // Círculo decorativo minimalista inferior izquierdo
  bottomLeftCircle: {
    position: 'absolute',
    bottom: -60,
    left: -60,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(255, 255, 255, 0.04)', 
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
    zIndex: 2,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20
  },
  iconBadge: {
      width: 100,
      height: 100,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 4,
    },
    headerImage: {
      width: 220,   
      height: 220,
      resizeMode: 'contain',
    },
  brand: {
    fontSize: 26,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.3
  },
  tag: {
    fontSize: 15,
    color: '#E0F2FE',
    marginTop: 2
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 18,
    textAlign: 'center'
  },
  fieldGroup: {
    marginBottom: 14
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6
  },
inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eeeeee', // Gris claro suave de fondo
    borderWidth: 1,
    borderColor: '#eeeeee',
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 56,
  },
  inputIcon: {
    marginRight: 12,
    color: '#005F73',
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#817e7e', // Letra del mismo color que el fondo principal (#005F73)
    height: '100%',
    fontWeight: '500',
  },
  eyeBtn: {
    paddingLeft: 8
  },
  row: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14
  },
  chip: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#F8FAFC'
  },
  chipActive: {
    backgroundColor: '#005F73',
    borderColor: '#005F73'
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#475569'
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '600'
  },
  errorText: {
    color: '#E11D48',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
    fontWeight: '500'
  },
  primaryBtn: {
    backgroundColor: '#005F73',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700'
  },
  switchBtn: {
    marginTop: 16,
    alignItems: 'center'
  },
  switchText: {
    color: '#64748B',
    fontSize: 14
  },
  switchBold: {
    color: '#005F73',
    fontWeight: '700'
  }
});