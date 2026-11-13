import React from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

// Hoja inferior con SCROLL, que respeta la barra de navegación/gestos del teléfono
// y se adapta al tamaño de pantalla (en tablet/web se centra con ancho máximo).
export default function BottomSheet({ visible, onClose, children }) {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const wide = width > 700;
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { maxHeight: height * 0.9, backgroundColor: colors.card, borderColor: colors.border },
            wide && styles.sheetWide,
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
            contentContainerStyle={{ padding: 18, paddingBottom: Math.max(insets.bottom, 12) + 28 }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,.45)' },
  backdrop: { ...StyleSheet.absoluteFillObject },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, borderBottomWidth: 0, width: '100%', alignSelf: 'center' },
  sheetWide: { maxWidth: 560, borderBottomLeftRadius: 22, borderBottomRightRadius: 22, borderBottomWidth: 1, marginBottom: 24 },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, marginTop: 8 },
});
