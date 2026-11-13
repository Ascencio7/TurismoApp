import React, { useCallback, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useApp } from '../context/AppContext';
import { colors } from '../theme';

const iconForType = (type) => ({
  Reserva: 'receipt-outline',
  Foro: 'chatbubbles-outline',
  Promocion: 'pricetag-outline',
  Sistema: 'information-circle-outline',
})[type] || 'notifications-outline';

export default function NotificationsScreen({ navigation }) {
  s = createStyles();
  const {
    user,
    notifications,
    markNotificationRead,
    refreshNotifications,
    deleteNotification,
    deleteAllNotifications,
  } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const [openingId, setOpeningId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [loadError, setLoadError] = useState('');

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setLoadError('');
    try {
      await refreshNotifications();
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setRefreshing(false);
    }
  }, [refreshNotifications]);

  useFocusEffect(useCallback(() => {
    let active = true;
    setRefreshing(true);
    setLoadError('');
    refreshNotifications()
      .catch((error) => {
        console.warn('No se pudieron cargar las alertas:', error.message);
        if (active) setLoadError(error.message);
      })
      .finally(() => {
        if (active) setRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, [refreshNotifications]));

  const openNotification = async (notification) => {
    setOpeningId(notification.id);
    try {
      if (!notification.read) await markNotificationRead(notification.id);
      const isGuide = user?.role === 'guia';
      const bookingMatch = notification.actionLink.match(/^\/bookings(?:\/|$)/);
      const requestMatch = notification.actionLink.match(/^\/custom_tour_requests(?:\/|$)/);
      const forumMatch = notification.actionLink.match(/^\/forum_posts(?:\/|$)/);
      const destinationMatch = notification.actionLink.match(/^\/destinations\/([a-f0-9]{24})$/i);
      if (isGuide && (bookingMatch || requestMatch)) navigation.getParent()?.navigate('GuideRequests');
      else if (bookingMatch) navigation.navigate('Viajes');
      else if (forumMatch) navigation.navigate('Foro');
      else if (destinationMatch) navigation.getParent()?.navigate('Destino', { id: destinationMatch[1] });
    } catch (error) {
      Alert.alert('No se actualizó la notificación', error.message);
    } finally {
      setOpeningId(null);
    }
  };

  const confirmDelete = (notification) => {
    Alert.alert(
      'Eliminar alerta',
      `¿Eliminar “${notification.title}”?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            setDeletingId(notification.id);
            try {
              await deleteNotification(notification.id);
            } catch (error) {
              Alert.alert('No se eliminó la alerta', error.message);
            } finally {
              setDeletingId(null);
            }
          },
        },
      ],
    );
  };

  const confirmDeleteAll = () => {
    if (!notifications.length) return;
    Alert.alert(
      'Eliminar todas las alertas',
      '¿Seguro que quieres borrar todas tus notificaciones?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar todas',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAllNotifications();
            } catch (error) {
              Alert.alert('No se eliminaron todas', error.message);
            }
          },
        },
      ],
    );
  };

  return (
    <FlatList
      style={s.page}
      contentContainerStyle={notifications.length ? s.list : s.emptyList}
      data={notifications}
      keyExtractor={(item) => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListHeaderComponent={
        <View>
          {loadError ? <Text style={s.loadError}>No se pudieron cargar las alertas: {loadError}</Text> : null}
          {notifications.length > 0 && (
            <TouchableOpacity
              onPress={confirmDeleteAll}
              style={s.clearAll}
              accessibilityRole="button"
              accessibilityLabel="Eliminar todas las alertas"
            >
              <Ionicons name="trash-outline" size={16} color={colors.danger} />
              <Text style={s.clearAllText}>Eliminar todas</Text>
            </TouchableOpacity>
          )}
        </View>
      }
      ListEmptyComponent={(
        <View style={s.empty}>
          <Ionicons name={loadError ? 'cloud-offline-outline' : 'notifications-off-outline'} size={42} color={colors.muted} />
          <Text style={s.emptyTitle}>{loadError ? 'No se cargaron las alertas' : 'No tienes notificaciones'}</Text>
          <Text style={s.muted}>{loadError ? 'Desliza hacia abajo para volver a intentarlo.' : 'Aquí aparecerán avisos de reservas, el foro y novedades.'}</Text>
        </View>
      )}
      renderItem={({ item }) => (
        <TouchableOpacity
          style={[s.card, !item.read && s.unreadCard]}
          onPress={() => openNotification(item)}
          disabled={openingId === item.id || deletingId === item.id}
          accessibilityRole="button"
          accessibilityLabel={`${item.read ? '' : 'No leída. '}${item.title}. ${item.message}`}
        >
          <View style={[s.iconWrap, !item.read && s.unreadIcon]}>
            <Ionicons name={iconForType(item.type)} size={22} color={colors.primary} />
          </View>
          <View style={s.content}>
            <View style={s.titleRow}>
              <Text style={s.title}>{item.title}</Text>
              {!item.read && <View style={s.unreadDot} />}
            </View>
            <Text style={s.message}>{item.message}</Text>
            <Text style={s.meta}>
              {item.type} · {item.createdAt ? new Date(item.createdAt).toLocaleString('es-SV', { dateStyle: 'medium', timeStyle: 'short' }) : ''}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => confirmDelete(item)}
            disabled={deletingId === item.id}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={s.deleteBtn}
            accessibilityRole="button"
            accessibilityLabel={`Eliminar alerta ${item.title}`}
          >
            <Ionicons
              name={deletingId === item.id ? 'hourglass-outline' : 'trash-outline'}
              size={20}
              color={colors.danger}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      )}
    />
  );
}

let s;
const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  list: { padding: 14 },
  emptyList: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  empty: { alignItems: 'center' },
  emptyTitle: { color: colors.text, fontWeight: '800', fontSize: 17, marginTop: 12 },
  muted: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 5 },
  loadError: { color: colors.danger, fontSize: 13, marginBottom: 12 },
  clearAll: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', paddingVertical: 6, paddingHorizontal: 8, marginBottom: 6 },
  clearAllText: { color: colors.danger, fontWeight: '700', marginLeft: 4, fontSize: 13 },
  card: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 13, marginBottom: 9 },
  unreadCard: { borderColor: '#9DD6D4', backgroundColor: '#F4FBFA' },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, marginRight: 11 },
  unreadIcon: { backgroundColor: '#DDF2F1' },
  content: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  title: { color: colors.text, fontSize: 14, fontWeight: '800', flex: 1 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginLeft: 8 },
  message: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 4 },
  meta: { color: colors.muted, fontSize: 11, marginTop: 7 },
  deleteBtn: { padding: 8, marginLeft: 6, alignSelf: 'center' },
});