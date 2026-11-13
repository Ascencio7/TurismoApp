import React from 'react';
import { TextInput } from 'react-native';
import { useApp } from '../context/AppContext';
import { colors } from '../theme';

// TextInput que siempre usa los colores del tema (texto blanco en modo oscuro).
// Úsalo en lugar de <TextInput>. Tu estilo (style) puede sobrescribir el color si lo necesitas.
export default function Input({ style, ...props }) {
  const { darkMode } = useApp();
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      keyboardAppearance={darkMode ? 'dark' : 'light'}
      selectionColor={colors.primary}
      {...props}
      style={[{ color: colors.text }, style]}
    />
  );
}
