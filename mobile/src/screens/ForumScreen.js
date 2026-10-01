import React, { useState } from 'react';
import { View, Text, FlatList, TextInput, StyleSheet, Alert } from 'react-native';
import { useApp } from '../context/AppContext';
import { Btn } from '../components/UI';
import { colors } from '../theme';

export default function ForumScreen() {
  const { posts, addPost, replyPost } = useApp();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [open, setOpen] = useState(null);
  const [reply, setReply] = useState('');
  const [saving, setSaving] = useState(false);

  const publish = async () => {
    if (!title.trim() || !text.trim()) return;
    setSaving(true);
    try {
      await addPost(title.trim(), text.trim());
      setTitle(''); setText('');
    } catch (error) {
      Alert.alert('No se publicó', error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 14 }}
      data={posts}
      keyExtractor={(p) => p.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={s.card}>
          <Text style={s.bold}>Comparte con otros viajeros</Text>
          <TextInput style={s.input} placeholder="Título" value={title} onChangeText={setTitle} />
          <TextInput style={[s.input, { height: 70, textAlignVertical: 'top' }]} multiline placeholder="Escribe tu experiencia o consejo" value={text} onChangeText={setText} />
          <Btn title={saving ? 'Publicando…' : 'Publicar'} onPress={publish} disabled={saving} />
        </View>
      }
      renderItem={({ item: p }) => (
        <View style={s.card}>
          <Text style={s.bold}>{p.title}</Text>
          <Text style={s.muted}>por {p.user}</Text>
          <Text style={{ marginVertical: 8 }}>{p.text}</Text>
          <View style={{ flexDirection: 'row', gap: 18 }}>
            <Text style={{ color: colors.primary }} onPress={() => setOpen(open === p.id ? null : p.id)}>💬 {p.replies.length} respuestas</Text>
          </View>
          {open === p.id && (
            <View style={{ marginTop: 10 }}>
              {p.replies.map((r) => <Text key={r.id} style={s.reply}><Text style={s.bold}>{r.user}: </Text>{r.text}</Text>)}
              <TextInput style={s.input} placeholder="Escribe una respuesta" value={reply} onChangeText={setReply} />
              <Btn title="Responder" kind="ghost" onPress={async () => {
                if (!reply.trim()) return;
                setSaving(true);
                try {
                  await replyPost(p.id, reply.trim());
                  setReply('');
                } catch (error) {
                  Alert.alert('No se envió la respuesta', error.message);
                } finally {
                  setSaving(false);
                }
              }} />
            </View>
          )}
        </View>
      )}
    />
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  bold: { fontWeight: '700', color: colors.text },
  muted: { color: colors.muted, fontSize: 13 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, marginVertical: 8, backgroundColor: colors.bg },
  reply: { backgroundColor: colors.bg, padding: 8, borderRadius: 8, marginBottom: 6 },
});
