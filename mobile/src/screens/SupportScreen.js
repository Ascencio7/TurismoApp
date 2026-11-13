import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, StyleSheet, Alert } from 'react-native';
import { useApp } from '../context/AppContext';
import { Btn, Section } from '../components/UI';
import { FAQ } from '../data/mock';
import { colors } from '../theme';

import Input from '../components/Input';
export default function SupportScreen() {
  s = createStyles();
  const { tickets, addTicket } = useApp();
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const [open, setOpen] = useState(null);
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!subject.trim() || !text.trim()) return Alert.alert('Completa el asunto y el mensaje');
    setSending(true);
    try {
      await addTicket(subject.trim(), text.trim());
      setSubject(''); setText('');
      Alert.alert('Enviado', 'Recibimos tu consulta. Te responderemos pronto.');
    } catch (error) {
      Alert.alert('No se envió tu consulta', error.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Section title="Preguntas frecuentes">
        {FAQ.map((f, i) => (
          <View key={i} style={s.card}>
            <Text style={s.bold} onPress={() => setOpen(open === i ? null : i)}>{open === i ? '▾' : '▸'} {f.q}</Text>
            {open === i && <Text style={{ marginTop: 6 }}>{f.a}</Text>}
          </View>
        ))}
      </Section>
      <Section title="Escríbenos">
        <Input style={s.input} placeholder="Asunto" value={subject} onChangeText={setSubject} />
        <Input style={[s.input, { height: 90, textAlignVertical: 'top' }]} multiline placeholder="Describe tu duda sobre la app o tu viaje" value={text} onChangeText={setText} />
        <Btn title={sending ? 'Enviando…' : 'Enviar'} onPress={send} disabled={sending} />
      </Section>
      <Section title="Mis consultas">
        {tickets.length === 0 && <Text style={{ color: colors.muted }}>No has enviado consultas.</Text>}
        {tickets.map((t) => (
          <View key={t.id} style={s.card}>
            <Text style={s.bold}>{t.subject}</Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>{t.date} · {t.status}</Text>
            {!!t.text && <Text style={{ marginTop: 6, color: colors.text }}>{t.text}</Text>}
            {!!t.answer && <Text style={s.answer}>💬 {t.answer}</Text>}
          </View>
        ))}
      </Section>
    </ScrollView>
  );
}

let s;
const createStyles = () => StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  bold: { fontWeight: '700', color: colors.text },
  answer: { marginTop: 8, backgroundColor: colors.bg, padding: 8, borderRadius: 8, color: colors.text },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, marginBottom: 10, backgroundColor: colors.card },
});
