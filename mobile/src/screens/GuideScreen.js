import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { ReportCard, Section } from '../components/UI';
import { colors } from '../theme';
import {
  exportGuideAvailabilityReport,
  exportGuideRequestsReport,
  exportGuideToursReport,
} from '../services/reportService';

const GUIDE_PRIMARY = colors.primary;
const GUIDE_ACCENT = '#D97706';

export default function GuideScreen({ navigation }) {
  s = createStyles();
  const insets = useSafeAreaInsets();
  const {
    user,
    destinations,
    logout,
    customTourRequests,
    guideAvailability,
    guideProfile,
    tourServices,
    updateCustomTourRequestStatus,
    saveGuideProfile,
    reloadGuideData,
  } = useApp();

  const [refreshing, setRefreshing] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    reloadGuideData?.();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await reloadGuideData?.();
    } finally {
      setRefreshing(false);
    }
  };

  const pendingRequests = useMemo(() => {
    return (customTourRequests || []).filter((r) => r.status === 'Pendiente');
  }, [customTourRequests]);

  const activeTours = useMemo(() => {
    return (tourServices || []).filter((t) => t.active);
  }, [tourServices]);

  const upcomingAvailability = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return (guideAvailability || [])
      .filter((a) => new Date(a.date) >= now)
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .slice(0, 4);
  }, [guideAvailability]);

  const isAvailable = guideProfile ? guideProfile.available : true;

  const handleToggleAvailable = async (val) => {
    setUpdatingStatus(true);
    try {
      await saveGuideProfile({ disponible: val });
    } catch (err) {
      Alert.alert('Error', err.message || 'No se pudo actualizar la disponibilidad.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleAcceptRequest = async (reqItem) => {
    Alert.alert('Aceptar Solicitud', `¿Deseas aceptar la solicitud de ${reqItem.touristName} para ${reqItem.destName || 'el destino'}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Aceptar Tour',
        onPress: async () => {
          try {
            await updateCustomTourRequestStatus(reqItem.id, 'Aceptado');
            Alert.alert('¡Excelente!', 'Has aceptado la solicitud. Se ha notificado al viajero.');
          } catch (err) {
            Alert.alert('Error', err.message);
          }
        },
      },
    ]);
  };

  const handleRejectRequest = async (reqItem) => {
    Alert.alert('Rechazar Solicitud', `¿Deseas rechazar la solicitud de ${reqItem.touristName}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Rechazar',
        style: 'destructive',
        onPress: async () => {
          try {
            await updateCustomTourRequestStatus(reqItem.id, 'Rechazado');
          } catch (err) {
            Alert.alert('Error', err.message);
          }
        },
      },
    ]);
  };

  const handleLogout = () => {
    Alert.alert('Cerrar sesión', '¿Deseas salir de tu cuenta de guía?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', style: 'destructive', onPress: logout },
    ]);
  };

  const downloadGuideReport = async (exporter, data, format) => {
    try {
      await exporter({
        ...data,
        format,
        userName: user?.name || user?.nombreCompleto || 'Guía',
      });
    } catch (error) {
      Alert.alert('No se generó el reporte', error.message || 'No se pudo descargar el reporte.');
    }
  };

  return (
    <View style={s.page}>
      {/* Header Visual Exclusivo para Guías */}
      <View style={[s.header, { paddingTop: insets.top + 10 }]}>
        <View style={s.headerTopRow}>
          <View style={s.guideBadgeRow}>
            <View style={s.badgePill}>
              <Ionicons name="compass" size={14} color="#fff" />
              <Text style={s.badgePillText}>Panel de Guía Oficial</Text>
            </View>
          </View>
          <View style={s.headerActions}>
            {/* <TouchableOpacity
              style={s.touristModeBtn}
              onPress={() => navigation.navigate('Tabs')}
              accessibilityRole="button"
              accessibilityLabel="Cambiar a vista de viajero"
            >
              <Ionicons name="eye-outline" size={16} color="#fff" />
              <Text style={s.touristModeText}>Vista Viajero</Text>
            </TouchableOpacity> */}
            <TouchableOpacity style={s.logoutBtn} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={s.profileCardRow}>
          <TouchableOpacity
            onPress={() => navigation.navigate('GuideAccountProfile')}
            accessibilityRole="button"
            accessibilityLabel="Abrir mi perfil de cuenta"
          >
            {user?.photo ? (
              <Image source={{ uri: user.photo }} style={s.avatar} />
            ) : (
              <View style={[s.avatar, s.avatarFallback]}>
                <Ionicons name="walk" size={28} color="#fff" />
              </View>
            )}
            <View style={s.verifiedIcon}>
              <Ionicons name="checkmark-circle" size={18} color="#2ECC71" />
            </View>
          </TouchableOpacity>

          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.guideName}>¡Hola, {(user?.name || 'Guía').split(' ')[0]}!</Text>
            <Text style={s.guideSub}>
              {guideProfile?.license
                ? `Carnet CORSATUR: ${guideProfile.license}`
                : 'Configura tu carnet de turismo'}
            </Text>
          </View>
        </View>

        {/* Barra de Disponibilidad Rápida */}
        <View style={s.availabilityBanner}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
            <View style={[s.statusDot, isAvailable ? s.statusDotOn : s.statusDotOff]} />
            <Text style={s.availabilityText}>
              {isAvailable ? 'Aceptando clientes y solicitudes' : 'En pausa / No disponible'}
            </Text>
          </View>
          <Switch
            value={isAvailable}
            onValueChange={handleToggleAvailable}
            disabled={updatingStatus}
            trackColor={{ false: '#767577', true: '#2ECC71' }}
            thumbColor="#fff"
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 36 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[GUIDE_PRIMARY]} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Aviso de perfil incompleto si falta licencia */}
        {guideProfile && !guideProfile.license && (
          <TouchableOpacity
            style={s.alertBanner}
            onPress={() => navigation.navigate('GuideProfile')}
            activeOpacity={0.85}
          >
            <Ionicons name="alert-circle" size={22} color={GUIDE_ACCENT} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={s.alertTitle}>Completa tu perfil profesional</Text>
              <Text style={s.alertDesc}>
                Agrega tu carnet CORSATUR / MITUR e idiomas para que los turistas puedan contratarte.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={GUIDE_ACCENT} />
          </TouchableOpacity>
        )}

        {/* Métricas / Contadores KPI */}
        <View style={s.metricsRow}>
          <TouchableOpacity
            style={[s.metricCard, pendingRequests.length > 0 && s.metricCardAlert]}
            onPress={() => navigation.navigate('GuideRequests')}
          >
            <View style={s.metricIconBox}>
              <Ionicons name="mail-unread" size={20} color={pendingRequests.length > 0 ? GUIDE_ACCENT : GUIDE_PRIMARY} />
            </View>
            <Text style={s.metricNum}>{pendingRequests.length}</Text>
            <Text style={s.metricLabel}>Solicitudes pendientes</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={s.metricCard}
            onPress={() => navigation.navigate('GuideAvailability')}
          >
            <View style={s.metricIconBox}>
              <Ionicons name="calendar" size={20} color={GUIDE_PRIMARY} />
            </View>
            <Text style={s.metricNum}>{guideAvailability?.length || 0}</Text>
            <Text style={s.metricLabel}>Días en agenda</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={s.metricCard}
            onPress={() => navigation.navigate('GuideTours')}
          >
            <View style={s.metricIconBox}>
              <Ionicons name="compass" size={20} color={GUIDE_PRIMARY} />
            </View>
            <Text style={s.metricNum}>{activeTours.length}</Text>
            <Text style={s.metricLabel}>Tours publicados</Text>
          </TouchableOpacity>
        </View>

        {/* Menú de Módulos de Gestión */}
        <Section title="Centro de Operaciones">
          <View style={s.menuGrid}>
            <TouchableOpacity
              style={s.menuTile}
              onPress={() => navigation.navigate('GuideRequests')}
              activeOpacity={0.85}
            >
              <View style={[s.menuIconWrap, { backgroundColor: '#FEF3C7' }]}>
                <Ionicons name="mail" size={24} color="#D97706" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.menuTitle}>Solicitudes de Clientes</Text>
                <Text style={s.menuDesc}>Gestiona tours personalizados pedidos por turistas</Text>
              </View>
              {pendingRequests.length > 0 && (
                <View style={s.counterBadge}>
                  <Text style={s.counterBadgeText}>{pendingRequests.length}</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={s.menuTile}
              onPress={() => navigation.navigate('GuideAvailability')}
              activeOpacity={0.85}
            >
              <View style={[s.menuIconWrap, { backgroundColor: '#E0F2FE' }]}>
                <Ionicons name="calendar-number" size={24} color="#0284C7" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.menuTitle}>Agenda y Disponibilidad</Text>
                <Text style={s.menuDesc}>Bloquea días, marca disponibilidad y fechas</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={s.menuTile}
              onPress={() => navigation.navigate('GuideTours')}
              activeOpacity={0.85}
            >
              <View style={[s.menuIconWrap, { backgroundColor: '#DCFCE7' }]}>
                <Ionicons name="walk" size={24} color={GUIDE_PRIMARY} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.menuTitle}>Mis Tours Ofrecidos</Text>
                <Text style={s.menuDesc}>Crea y administra paquetes turísticos en destinos</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={s.menuTile}
              onPress={() => navigation.navigate('GuideProfile')}
              activeOpacity={0.85}
            >
              <View style={[s.menuIconWrap, { backgroundColor: '#F3E8FF' }]}>
                <Ionicons name="ribbon" size={24} color="#9333EA" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.menuTitle}>Perfil Profesional</Text>
                <Text style={s.menuDesc}>Licencia CORSATUR, idiomas, tarifas y cobertura</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={s.menuTile}
              onPress={() => navigation.navigate('GuideAccountProfile')}
              activeOpacity={0.85}
            >
              <View style={[s.menuIconWrap, { backgroundColor: '#E0F2FE' }]}>
                <Ionicons name="person" size={24} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.menuTitle}>Mi perfil de cuenta</Text>
                <Text style={s.menuDesc}>Actualiza tu foto y administra la seguridad de tu cuenta</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          </View>
        </Section>

        <Section title="Reportes profesionales">
          <ReportCard
            title="Mis tours publicados"
            description="Consulta tus servicios, destinos, duración, precios y estado."
            icon="walk-outline"
            onPdf={() => downloadGuideReport(exportGuideToursReport, { tours: tourServices, destinations }, 'pdf')}
            onCsv={() => downloadGuideReport(exportGuideToursReport, { tours: tourServices, destinations }, 'csv')}
          />
          <ReportCard
            title="Solicitudes de clientes"
            description="Revisa las solicitudes recibidas, fechas, presupuestos y estados."
            icon="mail-unread-outline"
            onPdf={() => downloadGuideReport(exportGuideRequestsReport, { requests: customTourRequests }, 'pdf')}
            onCsv={() => downloadGuideReport(exportGuideRequestsReport, { requests: customTourRequests }, 'csv')}
          />
          <ReportCard
            title="Mi agenda y disponibilidad"
            description="Exporta tus fechas disponibles, reservadas o bloqueadas."
            icon="calendar-outline"
            onPdf={() => downloadGuideReport(exportGuideAvailabilityReport, { availability: guideAvailability }, 'pdf')}
            onCsv={() => downloadGuideReport(exportGuideAvailabilityReport, { availability: guideAvailability }, 'csv')}
          />
        </Section>

        {/* Sección: Solicitudes Pendientes Recientes */}
        <Section title="Solicitudes Pendientes Recientes">
          {pendingRequests.length === 0 ? (
            <View style={s.emptyBox}>
              <Ionicons name="checkmark-done-circle-outline" size={44} color="#9CA3AF" />
              <Text style={s.emptyTitle}>¡Todo al día!</Text>
              <Text style={s.emptyDesc}>No tienes solicitudes pendientes de respuesta en este momento.</Text>
            </View>
          ) : (
            pendingRequests.slice(0, 3).map((item) => (
              <View key={item.id} style={s.requestCard}>
                <View style={s.requestCardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.requestTourist}>{item.touristName}</Text>
                    <Text style={s.requestDest}>
                      📍 {item.destName ? `${item.destName} · ${item.destCity}` : 'Destino acordado'}
                    </Text>
                  </View>
                  <View style={s.budgetBadge}>
                    <Text style={s.budgetText}>${item.offeredBudget} USD</Text>
                  </View>
                </View>

                <View style={s.requestDetailsRow}>
                  <View style={s.detailItem}>
                    <Ionicons name="calendar-outline" size={14} color="#6B7280" />
                    <Text style={s.detailText}>
                      {item.proposedDate ? new Date(item.proposedDate).toLocaleDateString('es-SV') : 'A convenir'}
                    </Text>
                  </View>
                  <View style={s.detailItem}>
                    <Ionicons name="people-outline" size={14} color="#6B7280" />
                    <Text style={s.detailText}>{item.peopleCount} personas</Text>
                  </View>
                </View>

                {!!item.requirements && (
                  <Text style={s.requirementsText} numberOfLines={2}>
                    💬 "{item.requirements}"
                  </Text>
                )}

                <View style={s.requestActions}>
                  <TouchableOpacity
                    style={[s.actionBtn, s.actionAccept]}
                    onPress={() => handleAcceptRequest(item)}
                  >
                    <Ionicons name="checkmark" size={16} color="#fff" />
                    <Text style={s.actionBtnText}>Aceptar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.actionBtn, s.actionReject]}
                    onPress={() => handleRejectRequest(item)}
                  >
                    <Ionicons name="close" size={16} color="#DC2626" />
                    <Text style={[s.actionBtnText, { color: '#DC2626' }]}>Rechazar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
          {pendingRequests.length > 3 && (
            <TouchableOpacity
              style={s.viewAllBtn}
              onPress={() => navigation.navigate('GuideRequests')}
            >
              <Text style={s.viewAllText}>Ver las {pendingRequests.length} solicitudes pendientes →</Text>
            </TouchableOpacity>
          )}
        </Section>

        {/* Sección: Próximas Fechas en Agenda */}
        <Section title="Próximas Fechas en Agenda">
          {upcomingAvailability.length === 0 ? (
            <View style={s.emptyBox}>
              <Ionicons name="calendar-outline" size={40} color="#9CA3AF" />
              <Text style={s.emptyTitle}>Sin fechas próximas programadas</Text>
              <Text style={s.emptyDesc}>Marca en tu agenda los días que estarás disponible o bloqueado.</Text>
              <TouchableOpacity
                style={s.agendaQuickBtn}
                onPress={() => navigation.navigate('GuideAvailability')}
              >
                <Text style={s.agendaQuickText}>+ Programar fecha en agenda</Text>
              </TouchableOpacity>
            </View>
          ) : (
            upcomingAvailability.map((item) => (
              <View key={item.id} style={s.agendaItem}>
                <View style={[
                  s.agendaStatusPill,
                  item.status === 'Disponible' ? s.agendaStatusGreen : item.status === 'Reservado' ? s.agendaStatusBlue : s.agendaStatusRed,
                ]}>
                  <Text style={[
                    s.agendaStatusText,
                    item.status === 'Disponible' ? { color: '#166534' } : item.status === 'Reservado' ? { color: '#0369A1' } : { color: '#991B1B' },
                  ]}>
                    {item.status}
                  </Text>
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={s.agendaDate}>
                    {new Date(item.date).toLocaleDateString('es-SV', { weekday: 'short', day: 'numeric', month: 'short' })}
                  </Text>
                  <Text style={s.agendaNotes} numberOfLines={1}>{item.notes || 'Sin notas'}</Text>
                </View>
              </View>
            ))
          )}
        </Section>
      </ScrollView>
    </View>
  );
}

let s;
const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  header: {
    backgroundColor: GUIDE_PRIMARY,
    paddingHorizontal: 16,
    paddingBottom: 18,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  guideBadgeRow: { flexDirection: 'row', alignItems: 'center' },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 5,
  },
  badgePillText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  touristModeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    gap: 4,
  },
  touristModeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  logoutBtn: {
    backgroundColor: 'rgba(0,0,0,0.15)',
    padding: 6,
    borderRadius: 14,
  },
  profileCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2,
    borderColor: '#fff',
  },
  avatarFallback: {
    backgroundColor: '#0F5132',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedIcon: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: colors.card,
    borderRadius: 9,
  },
  guideName: { color: '#fff', fontSize: 20, fontWeight: '800' },
  guideSub: { color: '#E1F3E8', fontSize: 13, marginTop: 2 },
  availabilityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  statusDot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  statusDotOn: { backgroundColor: '#2ECC71' },
  statusDotOff: { backgroundColor: '#E74C3C' },
  availabilityText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  content: { padding: 16 },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  alertTitle: { fontSize: 13, fontWeight: '800', color: '#92400E' },
  alertDesc: { fontSize: 11, color: '#B45309', marginTop: 2, lineHeight: 15 },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  metricCard: {
    width: '31.5%',
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  metricCardAlert: {
    borderColor: GUIDE_ACCENT,
    backgroundColor: '#FFFBEB',
  },
  metricIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#E5F4EC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  metricNum: { fontSize: 18, fontWeight: '800', color: colors.text },
  metricLabel: { fontSize: 10, color: colors.muted, textAlign: 'center', marginTop: 2, fontWeight: '600' },
  menuGrid: { gap: 10, marginTop: 4 },
  menuTile: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  menuIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  menuDesc: { fontSize: 11, color: colors.muted, marginTop: 2 },
  counterBadge: {
    backgroundColor: GUIDE_ACCENT,
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginRight: 6,
  },
  counterBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  emptyBox: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 4,
  },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginTop: 6 },
  emptyDesc: { fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 3 },
  agendaQuickBtn: {
    marginTop: 10,
    backgroundColor: '#E5F4EC',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  agendaQuickText: { color: GUIDE_PRIMARY, fontSize: 12, fontWeight: '700' },
  requestCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
  },
  requestCardHeader: { flexDirection: 'row', alignItems: 'center' },
  requestTourist: { fontSize: 14, fontWeight: '800', color: colors.text },
  requestDest: { fontSize: 12, color: colors.muted, marginTop: 2 },
  budgetBadge: {
    backgroundColor: '#E5F4EC',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  budgetText: { color: GUIDE_PRIMARY, fontSize: 12, fontWeight: '800' },
  requestDetailsRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 8,
    paddingVertical: 4,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  detailItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  detailText: { fontSize: 12, color: colors.text, fontWeight: '600' },
  requirementsText: {
    fontSize: 12,
    color: colors.text,
    fontStyle: 'italic',
    marginTop: 6,
    backgroundColor: colors.card,
    padding: 7,
    borderRadius: 8,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    gap: 4,
  },
  actionAccept: { backgroundColor: GUIDE_PRIMARY },
  actionReject: { backgroundColor: '#FEE2E2' },
  actionBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  viewAllBtn: {
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 2,
  },
  viewAllText: { color: GUIDE_PRIMARY, fontSize: 12, fontWeight: '700' },
  agendaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 6,
  },
  agendaStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  agendaStatusGreen: { backgroundColor: '#DCFCE7' },
  agendaStatusBlue: { backgroundColor: '#E0F2FE' },
  agendaStatusRed: { backgroundColor: '#FEE2E2' },
  agendaStatusText: { fontSize: 11, fontWeight: '800' },
  agendaDate: { fontSize: 13, fontWeight: '700', color: colors.text },
  agendaNotes: { fontSize: 11, color: colors.muted, marginTop: 1 },
});
