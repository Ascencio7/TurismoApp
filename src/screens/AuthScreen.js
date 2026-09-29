import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useApp } from '../context/AppContext';
import { Btn } from '../components/UI';
import { colors } from '../theme';

export default function AuthScreen() {
  const { login, register } = useApp();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState('');

  const submit = async () => {
    const e = mode === 'login' ? await login(email, pass) : await register(name, email, pass);
    setErr(e || '');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.primary }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }} keyboardShouldPersistTaps="handled">
        <Text style={s.logo}>🧭</Text>
        <Text style={s.brand}>Turismo App</Text>
        <Text style={s.tag}>Planifica, descubre y viaja</Text>
        <View style={s.box}>
          <Text style={s.h}>{mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}</Text>
          {mode === 'register' && <TextInput style={s.input} placeholder="Nombre" value={name} onChangeText={setName} />}
          <TextInput style={s.input} placeholder="Correo" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
          <TextInput style={s.input} placeholder="Contraseña (mín. 6)" secureTextEntry value={pass} onChangeText={setPass} />
          {!!err && <Text style={{ color: colors.danger, marginBottom: 8 }}>{err}</Text>}
          <Btn title={mode === 'login' ? 'Entrar' : 'Registrarme'} onPress={submit} />
          <Text style={s.link} onPress={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); }}>
            {mode === 'login' ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Inicia sesión'}
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  logo: { fontSize: 56, textAlign: 'center' },
  brand: { fontSize: 30, fontWeight: '800', color: '#fff', textAlign: 'center' },
  tag: { color: '#D8F0F2', textAlign: 'center', marginBottom: 24 },
  box: { backgroundColor: '#fff', borderRadius: 16, padding: 20 },
  h: { fontSize: 20, fontWeight: '700', marginBottom: 12, color: colors.text },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, marginBottom: 10, backgroundColor: colors.bg },
  link: { color: colors.primary, textAlign: 'center', marginTop: 14, fontWeight: '600' },
});
