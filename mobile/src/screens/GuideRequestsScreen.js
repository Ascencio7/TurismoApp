import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { colors } from '../theme';

import Input from '../components/Input';
const GUIDE_PRIMARY = colors.primary;

const STATUS_FILTERS = ['Todas', 'Pendiente', 'Aceptado', 'Completado', 'Rechazado'];

export default function GuideRequestsScreen() {
  s = createStyles();
  const {
    guideInbox: customTourRequests,
    updateGuideInboxStatus,
    reloadGuideData,
  } = useApp();

  const [activeFilter, setActiveFilter] = useState('Todas');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState(null);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await reloadGuideData?.();
    } finally {
      setRefreshing(false);
    }
  };

  const filteredRequests = useMemo(() => {
    let list = customTourRequests || [];
    if (activeFilter !== 'Todas') {
      list = list.filter((r) => r.status === activeFilter);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          (r.touristName || '').toLowerCase().includes(q) ||
          (r.destName || '').toLowerCase().includes(q) ||
          (r.destCity || '').toLowerCase().includes(q) ||
          (r.requirements || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [customTourRequests, activeFilter, search]);

  const handleUpdateStatus = (reqItem, newStatus) => {
    const actionLabel =
      newStatus === 'Aceptado'
        ? 'aceptar'
        : newStatus === 'Rechazado'
        ? 'rechazar'
        : 'marcar como completada';

    Alert.alert(
      'Confirmar acción',
      `¿Deseas ${actionLabel} la solicitud de ${reqItem.touristName}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          style: newStatus === 'Rechazado' ? 'destructive' : 'default',
          onPress: async () => {
            setProcessingId(reqItem.id);
            try {
              await updateGuideInboxStatus(reqItem, newStatus);
              Alert.alert('Éxito', `La solicitud ha sido marcada como: ${newStatus}.`);
            } catch (err) {
              Alert.alert('Error', err.message || 'No se pudo actualizar el estado.');
            } finally {
              setProcessingId(null);
            }
          },
        },
      ]
    );
  };

  const getStatusBadgeStyle = (status) => {
    switch (status) {
      case 'Pendiente':
        return { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
      case 'Aceptado':
        return { bg: '#DCFCE7', text: '#166534', border: '#BBF7D0' };
      case 'Completado':
        return { bg: '#E0E7FF', text: '#3730A3', border: '#C7D2FE' };
      case 'Rechazado':
        return { bg: '#FEE2E2', text: '#991B1B', border: '#FECACA' };
      default:
        return { bg: '#F3F4F6', text: '#4B5563', border: '#E5E7EB' };
    }
  };

  return (
    <View style={s.page}>
      {/* Buscador */}
      <View style={s.searchContainer}>
        <Ionicons name="search" size={18} color="#9CA3AF" style={s.searchIcon} />
        <Input
          style={s.searchInput}
          placeholder="Buscar por cliente, destino o requerimiento..."
          value={search}
          onChangeText={setSearch}
          clearButtonMode="while-editing"
          placeholderTextColor="#9CA3AF"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {/* Filtros de Estado */}
      <View style={s.filterRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterList}>
          {STATUS_FILTERS.map((filter) => {
            const count =
              filter === 'Todas'
                ? (customTourRequests || []).length
                : (customTourRequests || []).filter((r) => r.status === filter).length;
            const active = activeFilter === filter;
            return (
              <TouchableOpacity
                key={filter}
                style={[s.filterChip, active && s.filterChipActive]}
                onPress={() => setActiveFilter(filter)}
              >
                <Text style={[s.filterChipText, active && s.filterChipTextActive]}>
                  {filter} ({count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Lista de Solicitudes */}
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[GUIDE_PRIMARY]} />}
      >
        {filteredRequests.length === 0 ? (
          <View style={s.emptyContainer}>
            <Ionicons name="mail-open-outline" size={54} color="#9CA3AF" />
            <Text style={s.emptyTitle}>No hay solicitudes</Text>
            <Text style={s.emptySubtitle}>
              {search
                ? 'No se encontraron resultados para tu búsqueda.'
                : activeFilter === 'Todas'
                ? 'Aún no has recibido solicitudes de tours personalizados.'
                : `No tienes solicitudes con estado "${activeFilter}".`}
            </Text>
          </View>
        ) : (
          filteredRequests.map((item) => {
            const badge = getStatusBadgeStyle(item.status);
            const isProcessing = processingId === item.id;
            return (
              <View key={item.id} style={s.card}>
                <View style={s.cardTop}>
                  <View style={s.touristAvatarWrap}>
                    {item.touristPhoto ? (
                      <Image source={{ uri: item.touristPhoto }} style={s.touristAvatar} />
                    ) : (
                      <View style={s.touristAvatarFallback}>
                        <Ionicons name="person" size={20} color={GUIDE_PRIMARY} />
                      </View>
                    )}
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={s.touristName}>{item.touristName}</Text>
                    {!!item.touristEmail && <Text style={s.touristEmail}>{item.touristEmail}</Text>}
                  </View>
                  <View style={[s.statusBadge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
                    <Text style={[s.statusBadgeText, { color: badge.text }]}>{item.status}</Text>
                  </View>
                </View>

                <Text style={{ color: GUIDE_PRIMARY, fontSize: 11, fontWeight: '800', marginTop: 8 }}>
                  {item.source === 'booking' ? 'RESERVA DE TU TOUR' : 'TOUR PERSONALIZADO'}
                </Text>

                {/* Destino y Presupuesto */}
                <View style={s.cardDestRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.destLabel}>Destino solicitado:</Text>
                    <Text style={s.destValue}>
                      📍 {item.destName ? `${item.destName} · ${item.destCity}` : 'Destino por acordar'}
                    </Text>
                  </View>
                  <View style={s.budgetBox}>
                    <Text style={s.budgetLabel}>Presupuesto ofrecido</Text>
                    <Text style={s.budgetValue}>${item.offeredBudget} USD</Text>
                  </View>
                </View>

                {/* Detalles de fecha y grupo */}
                <View style={s.metaGrid}>
                  <View style={s.metaItem}>
                    <Ionicons name="calendar" size={15} color={GUIDE_PRIMARY} />
                    <Text style={s.metaText}>
                      {item.proposedDate
                        ? new Date(item.proposedDate).toLocaleDateString('es-SV', {
                            weekday: 'short',
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })
                        : 'Fecha abierta'}
                    </Text>
                  </View>
                  <View style={s.metaItem}>
                    <Ionicons name="people" size={15} color={GUIDE_PRIMARY} />
                    <Text style={s.metaText}>{item.peopleCount} {item.peopleCount === 1 ? 'persona' : 'personas'}</Text>
                  </View>
                </View>

                {/* Requerimientos específicos */}
                {!!item.requirements && (
                  <View style={s.requirementsBox}>
                    <Text style={s.requirementsHeading}>Detalles / Peticiones del grupo:</Text>
                    <Text style={s.requirementsContent}>"{item.requirements}"</Text>
                  </View>
                )}

                {/* Acciones interactivas */}
                <View style={s.actionsRow}>
                  {item.status === 'Pendiente' && (
                    <>
                      <TouchableOpacity
                        style={[s.btnAction, s.btnAccept, isProcessing && { opacity: 0.6 }]}
                        onPress={() => handleUpdateStatus(item, 'Aceptado')}
                        disabled={isProcessing}
                      >
                        <Ionicons name="checkmark-circle-outline" size={18} color="#fff" />
                        <Text style={s.btnActionText}>{item.source === 'booking' ? 'Confirmar reserva' : 'Aceptar Tour'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[s.btnAction, s.btnReject, isProcessing && { opacity: 0.6 }]}
                        onPress={() => handleUpdateStatus(item, 'Rechazado')}
                        disabled={isProcessing}
                      >
                        <Ionicons name="close-circle-outline" size={18} color="#DC2626" />
                        <Text style={[s.btnActionText, { color: '#DC2626' }]}>Rechazar</Text>
                      </TouchableOpacity>
                    </>
                  )}

                  {item.status === 'Aceptado' && (
                    <>
                      {item.source !== 'booking' && (
                      <TouchableOpacity
                        style={[s.btnAction, s.btnComplete, isProcessing && { opacity: 0.6 }]}
                        onPress={() => handleUpdateStatus(item, 'Completado')}
                        disabled={isProcessing}
                      >
                        <Ionicons name="ribbon-outline" size={18} color="#fff" />
                        <Text style={s.btnActionText}>Marcar como Completado</Text>
                      </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={[s.btnAction, s.btnCancelAccept, isProcessing && { opacity: 0.6 }]}
                        onPress={() => handleUpdateStatus(item, 'Rechazado')}
                        disabled={isProcessing}
                      >
                        <Text style={[s.btnActionText, { color: colors.muted }]}>Cancelar</Text>
                      </TouchableOpacity>
                    </>
                  )}

                  {(item.status === 'Completado' || item.status === 'Rechazado') && (
                    <View style={s.finalizedNote}>
                      <Ionicons
                        name={item.status === 'Completado' ? 'checkmark-circle' : 'close-circle'}
                        size={16}
                        color={item.status === 'Completado' ? '#166534' : '#991B1B'}
                      />
                      <Text
                        style={[
                          s.finalizedText,
                          { color: item.status === 'Completado' ? '#166534' : '#991B1B' },
                        ]}
                      >
                        Solicitud {item.status.toLowerCase()}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

let s;
const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    height: 44,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 13, color: colors.text },
  filterRow: { marginBottom: 4 },
  filterList: { paddingHorizontal: 16, gap: 8, paddingVertical: 4 },
  filterChip: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  filterChipActive: {
    backgroundColor: GUIDE_PRIMARY,
    borderColor: GUIDE_PRIMARY,
  },
  filterChipText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  filterChipTextActive: { color: '#fff' },
  content: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#102A43',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  touristAvatarWrap: { width: 42, height: 42, borderRadius: 21, overflow: 'hidden' },
  touristAvatar: { width: 42, height: 42 },
  touristAvatarFallback: {
    width: 42,
    height: 42,
    backgroundColor: '#E5F4EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  touristName: { fontSize: 15, fontWeight: '800', color: colors.text },
  touristEmail: { fontSize: 11, color: colors.muted, marginTop: 1 },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusBadgeText: { fontSize: 11, fontWeight: '800' },
  cardDestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  destLabel: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  destValue: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 2 },
  budgetBox: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignItems: 'flex-end',
  },
  budgetLabel: { fontSize: 10, color: '#166534', fontWeight: '600' },
  budgetValue: { fontSize: 14, fontWeight: '800', color: '#166534', marginTop: 1 },
  metaGrid: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 10,
    backgroundColor: colors.card,
    padding: 9,
    borderRadius: 10,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 12, fontWeight: '600', color: colors.text },
  requirementsBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FEF3C7',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  requirementsHeading: { fontSize: 11, fontWeight: '700', color: '#92400E' },
  requirementsContent: { fontSize: 12, color: '#78350F', marginTop: 3, lineHeight: 17 },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  btnAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    gap: 5,
  },
  btnAccept: { backgroundColor: GUIDE_PRIMARY },
  btnReject: { backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FECACA' },
  btnComplete: { backgroundColor: '#4F46E5' },
  btnCancelAccept: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  btnActionText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  finalizedNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingVertical: 6,
    gap: 5,
  },
  finalizedText: { fontSize: 12, fontWeight: '700' },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 10 },
  emptySubtitle: {
    fontSize: 12,
    color: colors.muted,
    textAlign: 'center',
    paddingHorizontal: 24,
    marginTop: 4,
    lineHeight: 18,
  },
});
