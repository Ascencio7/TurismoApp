import React, { useState } from 'react';
import { View, Text, FlatList, TextInput, StyleSheet, Alert } from 'react-native';
import { useApp } from '../context/AppContext';
import { Btn } from '../components/UI';
import { colors } from '../theme';

import Input from '../components/Input';
export default function ForumScreen() {
  s = createStyles();
  const { posts, addPost, updatePost, removePost, replyPost, user } = useApp();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [open, setOpen] = useState(null);
  const [reply, setReply] = useState('');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null); // id de la publicación que se está editando

  const publish = async () => {
    if (!title.trim() || !text.trim()) return Alert.alert('Faltan datos', 'Escribe un título y el contenido.');
    setSaving(true);
    try {
      if (editing) await updatePost(editing, title.trim(), text.trim());
      else await addPost(title.trim(), text.trim());
      setTitle(''); setText(''); setEditing(null);
    } catch (error) {
      Alert.alert(editing ? 'No se guardaron los cambios' : 'No se publicó', error.message);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (p) => { setEditing(p.id); setTitle(p.title); setText(p.text); };
  const cancelEdit = () => { setEditing(null); setTitle(''); setText(''); };
  const confirmRemove = (p) => Alert.alert('Eliminar publicación', `¿Eliminar "${p.title}"?`, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Eliminar', style: 'destructive', onPress: async () => {
      try {
        await removePost(p.id);
        if (editing === p.id) cancelEdit();
      } catch (error) {
        Alert.alert('No se eliminó', error.message);
      }
    } },
  ]);

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 14 }}
      data={posts}
      keyExtractor={(p) => p.id}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={<Text style={{ textAlign: 'center', color: colors.muted }}>Aún no hay publicaciones. ¡Sé el primero!</Text>}
      ListHeaderComponent={
        <View style={s.card}>
          <Text style={s.bold}>{editing ? '✏️ Editando tu publicación' : 'Comparte con otros viajeros'}</Text>
          <Input style={s.input} placeholder="Título" value={title} onChangeText={setTitle} />
          <Input style={[s.input, { height: 70, textAlignVertical: 'top' }]} multiline placeholder="Escribe tu experiencia o consejo" value={text} onChangeText={setText} />
          <Btn title={saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Publicar'} onPress={publish} disabled={saving} />
          {!!editing && <Btn title="Cancelar edición" kind="ghost" style={{ marginTop: 8 }} onPress={cancelEdit} />}
        </View>
      }
      renderItem={({ item: p }) => (
        <View style={s.card}>
          <Text style={s.bold}>{p.title}</Text>
          <Text style={s.muted}>por {p.user}</Text>
          <Text style={{ marginVertical: 8 }}>{p.text}</Text>
          <View style={{ flexDirection: 'row', gap: 18 }}>
            <Text style={{ color: colors.primary }} onPress={() => setOpen(open === p.id ? null : p.id)}>💬 {p.replies.length} respuestas</Text>
            {!!user?.id && p.authorId === user.id && (
              <>
                <Text style={{ color: colors.primary }} onPress={() => startEdit(p)}>Editar</Text>
                <Text style={{ color: colors.danger }} onPress={() => confirmRemove(p)}>Eliminar</Text>
              </>
            )}
          </View>
          {open === p.id && (
            <View style={{ marginTop: 10 }}>
              {p.replies.map((r) => <Text key={r.id} style={s.reply}><Text style={s.bold}>{r.user}: </Text>{r.text}</Text>)}
              <Input style={s.input} placeholder="Escribe una respuesta" value={reply} onChangeText={setReply} />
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

let s;
const createStyles = () => StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  bold: { fontWeight: '700', color: colors.text },
  muted: { color: colors.muted, fontSize: 13 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, marginVertical: 8, backgroundColor: colors.bg },
  reply: { backgroundColor: colors.bg, padding: 8, borderRadius: 8, marginBottom: 6 },
});
