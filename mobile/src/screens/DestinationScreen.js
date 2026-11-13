import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert, Image } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { Btn, Stars, Section, Chip, destIcon } from '../components/UI';
import Input from '../components/Input';
import BottomSheet from '../components/BottomSheet';
import BookingModal from '../components/BookingModal';
import {
  getWeather,
  hasCoords,
  weatherLabel,
  weatherIcon
} from '../services/api';
import { colors } from '../theme';
import { nonNegativeNumericInput } from '../utils/numericInput';

const HERO_H = 260;
const localDateValue = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// Botón redondo con ícono y texto (acciones rápidas)
const Action = ({ icon, label, onPress, active }) => (
  <TouchableOpacity style={s.action} onPress={onPress}>
    <View style={[s.actionIcon, active && { backgroundColor: '#FDECEC' }]}>
      <Ionicons name={icon} size={22} color={active ? colors.danger : colors.primary} />
    </View>
    <Text style={s.actionTxt}>{label}</Text>
  </TouchableOpacity>
);

export default function DestinationScreen({ route, navigation }) {
  s = createStyles();
  const {
    user, destinations, favorites, events, tourServices, savedPlaces, savePlace, removeSavedPlaces,
    ratingOf, reviews, itineraries, addToDay, addItinerary, reserve,
    addDestinationPhoto, removeDestinationPhoto, addCustomTourRequest,
  } = useApp();
  const dest = destinations.find((d) => d.id === route.params.id);
  const [weather, setWeather] = useState(undefined);
  const [modal, setModal] = useState(false);
  const [sel, setSel] = useState(null);
  const [saving, setSaving] = useState(false);
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const [photoUrl, setPhotoUrl] = useState('');
  const [saveModalVisible, setSaveModalVisible] = useState(false);
  const [collectionName, setCollectionName] = useState('Favoritos');
  const [customModalVisible, setCustomModalVisible] = useState(false);
  const [customDate, setCustomDate] = useState(() => localDateValue(new Date(Date.now() + 86400000 * 2)));
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [datePickerMonth, setDatePickerMonth] = useState(() => {
    const date = new Date(Date.now() + 86400000 * 2);
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const [customPeople, setCustomPeople] = useState('2');
  const [customBudget, setCustomBudget] = useState('40');
  const [customDetails, setCustomDetails] = useState('');
  const [booking, setBooking] = useState(null); // { kind, item } mientras se llena el formulario de reserva

  // Ref para controlar el scroll de la galería 
  const galleryRef = useRef(null);

  useEffect(() => {
    if (!dest) return;
    navigation.setOptions({ title: dest.name });
    if (hasCoords(dest)) getWeather(dest).then(setWeather);
    else setWeather(null);
  }, [dest?.id]);

  // Reinicia la página al cambiar de destino (por si se reutiliza la pantalla)
  useEffect(() => {
    setPage(0);
    if (galleryRef.current && width > 0) {
      galleryRef.current.scrollTo({ x: 0, animated: false });
    }
  }, [dest?.id, width]);

  if (!dest) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}><Text style={s.muted}>Este destino ya no está disponible.</Text></View>;
  }

  const rating = ratingOf(dest.id, dest.rating);
  const count = Math.max(reviews.filter((r) => r.destId === dest.id).length, dest.reviewsCount || 0);
  const faved = favorites.includes(dest.id);
  const placeSaves = savedPlaces.filter((place) => place.destId === dest.id);
  const destinationEvents = events.filter((event) => event.destId === dest.id && event.status !== 'Cancelado');
  const destinationTours = tourServices.filter((tour) => tour.destId === dest.id && tour.active);
  const canEditPhotos = ['admin', 'guia'].includes(user?.role);
  const images = dest.images || [];

  // Avanza / retrocede a una página concreta de la galería
  const goToPage = (next) => {
    if (!width) return;
    const clamped = Math.max(0, Math.min(next, images.length - 1));
    galleryRef.current?.scrollTo({ x: clamped * width, animated: true });
    setPage(clamped);
  };

  const addToTrip = async (itId, day) => {
    setSaving(true);
    try {
      await addToDay(itId, day, dest.id);
      setModal(false);
      setSel(null);
      Alert.alert('Listo', `${dest.name} se agregó al itinerario.`);
    } catch (error) {
      Alert.alert('No se guardó', error.message);
    } finally {
      setSaving(false);
    }
  };

  const book = (kind, item) => setBooking({ kind, item });

  const confirmBooking = async (details) => {
    const { kind, item } = booking;
    await reserve(dest.id, kind, item, details);
    setBooking(null);
    Alert.alert(
      'Reserva registrada',
      kind === 'Tour'
        ? 'Enviamos tu solicitud al guía. Te avisaremos en Alertas cuando la confirme. La ves en Viajes → Mis reservas.'
        : 'La encuentras en Viajes → Mis reservas.',
    );
  };

  const saveToCollection = async () => {
    setSaving(true);
    try {
      await savePlace(dest.id, collectionName);
      setSaveModalVisible(false);
      Alert.alert('Lugar guardado', `Se agregó a la colección “${collectionName.trim() || 'Favoritos'}”.`);
    } catch (error) {
      Alert.alert('No se guardó', error.message);
    } finally {
      setSaving(false);
    }
  };

  const removeFromSavedPlaces = () => Alert.alert(
    'Quitar de colecciones',
    `¿Quieres quitar ${dest.name} de todas tus colecciones?`,
    [
      { text: 'Conservar', style: 'cancel' },
      {
        text: 'Quitar de todas',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await removeSavedPlaces(placeSaves.map((place) => place.id));
            setSaveModalVisible(false);
          } catch (error) {
            Alert.alert('No se pudo quitar', error.message);
          } finally {
            setSaving(false);
          }
        },
      },
    ],
  );

  const handleRequestCustomGuide = async () => {
    if (!user) {
      Alert.alert('Inicia sesión', 'Debes iniciar sesión para solicitar un tour personalizado con un guía.');
      return;
    }
    const people = Number(customPeople);
    if (!Number.isFinite(people) || people < 1) {
      Alert.alert('Dato requerido', 'Ingresa una cantidad de personas válida (mínimo 1).');
      return;
    }
    const budget = Number(customBudget);
    if (!Number.isFinite(budget) || budget < 0) {
      Alert.alert('Dato inválido', 'El presupuesto debe ser un número mayor o igual a cero.');
      return;
    }
    setSaving(true);
    try {
      await addCustomTourRequest({
        destinoId: dest.id,
        fechaPropuesta: new Date(`${customDate}T12:00:00`).toISOString(),
        cantidadPersonas: Math.round(people),
        presupuestoOfrecido: budget,
        detallesRequerimiento: customDetails.trim(),
        estado: 'Pendiente',
      });
      setCustomModalVisible(false);
      setCustomDetails('');
      Alert.alert(
        '¡Solicitud enviada!',
        'Los guías turísticos asignados a este destino podrán revisar y aceptar tu solicitud personalizada.'
      );
    } catch (err) {
      Alert.alert('No se pudo enviar la solicitud', err.message);
    } finally {
      setSaving(false);
    }
  };

  const directions = () => navigation.navigate('Ruta', { id: dest.id });

  const addPhoto = async () => {
    const url = photoUrl.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) return Alert.alert('URL no válida', 'Pega el enlace directo de la imagen (empieza con https://).');
    setSaving(true);
    try {
      await addDestinationPhoto(dest.id, url);
      setPhotoUrl('');
    } catch (error) {
      Alert.alert('No se guardó la foto', error.message);
    } finally {
      setSaving(false);
    }
  };
  const removePhoto = (url) => Alert.alert('Quitar foto', '¿Quitar esta foto del destino?', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Quitar', style: 'destructive', onPress: async () => {
      try { await removeDestinationPhoto(dest.id, url); } catch (error) { Alert.alert('No se quitó la foto', error.message); }
    } },
  ]);

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 30 }}>
      {/* Galería de fotos (desliza) o ícono si no hay fotos */}
      <View style={[s.hero, { backgroundColor: dest.color }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {images.length > 0 && width > 0 ? (
          <ScrollView
            ref={galleryRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
            scrollEventThrottle={64}
          >
            {images.map((uri) => (
              <Image key={uri} source={{ uri }} style={{ width, height: HERO_H }} resizeMode="cover" />
            ))}
          </ScrollView>
        ) : (
          <View style={s.heroIcon}><Ionicons name={destIcon(dest)} size={72} color="rgba(255,255,255,.9)" /></View>
        )}
        <View style={s.heroShade} pointerEvents="none" />

        {/* Flechas de navegación (solo si hay más de una imagen) */}
        {images.length > 1 && (
          <>
            {page > 0 && (
              <TouchableOpacity
                style={[s.arrow, s.arrowLeft]}
                onPress={() => goToPage(page - 1)}
                accessibilityRole="button"
                accessibilityLabel="Foto anterior"
              >
                <Ionicons name="chevron-back" size={24} color="#fff" />
              </TouchableOpacity>
            )}
            {page < images.length - 1 && (
              <TouchableOpacity
                style={[s.arrow, s.arrowRight]}
                onPress={() => goToPage(page + 1)}
                accessibilityRole="button"
                accessibilityLabel="Foto siguiente"
              >
                <Ionicons name="chevron-forward" size={24} color="#fff" />
              </TouchableOpacity>
            )}
          </>
        )}

        {/* Puntos indicadores clicables */}
        {images.length > 1 && (
          <View style={s.dots}>
            {images.map((uri, i) => (
              <TouchableOpacity
                key={uri}
                onPress={() => goToPage(i)}
                hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel={`Ir a la foto ${i + 1} de ${images.length}`}
                accessibilityState={{ selected: i === page }}
              >
                <View style={[s.dot, i === page && s.dotOn]} />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Tarjeta principal */}
      <View style={s.infoCard}>
        <Text style={s.name}>{dest.name}</Text>
        <View style={s.inline}>
          <Ionicons name="location" size={15} color={colors.primary} />
          <Text style={[s.muted, { marginLeft: 4 }]}>{dest.city}, {dest.country}</Text>
        </View>
        <View style={[s.inline, { marginTop: 10, flexWrap: 'wrap' }]}>
          <Stars value={rating} size={18} />
          <Text style={[s.bold, { marginLeft: 6 }]}>{rating > 0 ? rating.toFixed(1) : '—'}</Text>
          <Text style={[s.muted, { marginLeft: 4 }]}>({count} {count === 1 ? 'reseña' : 'reseñas'})</Text>
          {dest.budget !== 'Sin dato' && <Text style={s.budget}>{dest.budget}</Text>}
        </View>

        <View style={s.actions}>
          <Action icon={faved ? 'heart' : 'heart-outline'} label={faved ? 'Guardado' : 'Guardar'} active={faved} onPress={() => {
            setCollectionName(placeSaves[0]?.collection || 'Favoritos');
            setSaveModalVisible(true);
          }} />
          <Action icon="chatbubbles-outline" label="Reseñas" onPress={() => navigation.navigate('Reseñas', { id: dest.id })} />
          <Action icon="calendar-outline" label="A mi viaje" onPress={() => setModal(true)} />
          {hasCoords(dest) && <Action icon="navigate-outline" label="Cómo llegar" onPress={directions} />}
        </View>
      </View>

      <View style={{ paddingHorizontal: 16 }}>
        {!!dest.desc && <Text style={s.desc}>{dest.desc}</Text>}
        {[...dest.types, ...dest.interests].length > 0 && (
          <View style={s.row}>{[...new Set([...dest.types, ...dest.interests])].map((t) => <Chip key={t} label={t} />)}</View>
        )}

        <View style={[s.box, s.inline, { marginTop: 12 }]}>
          <Ionicons
            name={weather ? weatherIcon(weather.code) : 'partly-sunny'}
            size={32}
            color={colors.accent}
          />
          <View style={{ marginLeft: 12, flex: 1 }}>
            {weather === undefined && <Text style={s.muted}>Cargando clima…</Text>}
            {weather === null && <Text style={s.muted}>Clima no disponible sin conexión.</Text>}
            {weather && (
              <>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{weatherLabel(weather.code)} · {Math.round(weather.temp)}°C</Text>
                <Text style={s.muted}>Viento {weather.wind} km/h{weather.offline ? ' · último dato guardado' : ''}</Text>
              </>
            )}
          </View>
        </View>

        <Section
          title={
            <>
              <Ionicons name="business-outline" color={colors.primary} size={20} /> Dónde dormir
            </>
          }
        >
          {dest.lodging.length === 0 && <Text style={s.muted}>Aún no hay alojamientos registrados para este destino.</Text>}
          {dest.lodging.map((l) => (
            <View key={l.name} style={[s.box, s.offer]}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={s.bold}>{l.name}</Text>
                <Text style={s.price}>${l.price} <Text style={s.muted}>/ noche</Text></Text>
              </View>
              <Btn title="Reservar" onPress={() => book('Alojamiento', l)} />
            </View>
          ))}
        </Section>

        <Section
          title={
            <>
              <Ionicons name="ticket-outline" color={colors.primary} size={22} /> Qué hacer
            </>
          }
        >
          {dest.activities.length === 0 && <Text style={s.muted}>Aún no hay actividades registradas para este destino.</Text>}
          {dest.activities.map((a) => (
            <View key={a.name} style={[s.box, s.offer]}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={s.bold}>{a.name}</Text>
                <Text style={s.price}>${a.price} <Text style={s.muted}>/ persona</Text></Text>
              </View>
              <Btn title="Reservar" onPress={() => book('Actividad', a)} />
            </View>
          ))}
        </Section>

        <Section
          title={
            <>
              <MaterialCommunityIcons name="party-popper" color={colors.primary} size={22} /> Eventos y festividades
            </>
          }
        >
          {destinationEvents.length === 0 && <Text style={s.muted}>No hay eventos publicados para este destino.</Text>}
          {destinationEvents.map((event) => (
            <View key={event.id} style={[s.box, s.eventCard]}>
              <View style={{ flex: 1 }}>
                <Text style={s.bold}>{event.title}</Text>
                {!!event.description && <Text style={[s.muted, { marginTop: 4 }]}>{event.description}</Text>}
                <Text style={[s.muted, { marginTop: 5 }]}>
                  {new Date(event.start).toLocaleString('es-SV', { dateStyle: 'medium', timeStyle: 'short' })}
                  {event.end ? ` · hasta ${new Date(event.end).toLocaleString('es-SV', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}
                </Text>
                <Text style={s.eventBadge}>{event.status} · {event.free ? 'Entrada gratuita' : `$${event.price}`}</Text>
              </View>
            </View>
          ))}
        </Section>

        <Section
          title={
            <>
              <Ionicons name="compass-outline" color={colors.primary} size={22} /> Tours guiados
            </>
          }
        >
          {destinationTours.length === 0 && <Text style={s.muted}>No hay tours disponibles para este destino.</Text>}
          {destinationTours.map((tour) => (
            <View key={tour.id} style={[s.box, s.offer]}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={s.bold}>{tour.title}</Text>
                {!!tour.description && <Text style={[s.muted, { marginTop: 3 }]}>{tour.description}</Text>}
                {!!tour.duration && <Text style={s.muted}>Duración: {tour.duration} horas</Text>}
                {!!tour.includes.length && <Text style={s.muted}>Incluye: {tour.includes.join(', ')}</Text>}
                <Text style={s.price}>${tour.price} <Text style={s.muted}>/ persona</Text></Text>
              </View>
              <Btn title="Reservar" onPress={() => book('Tour', { name: tour.title, price: tour.price, tourId: tour.id })} />
            </View>
          ))}
          <TouchableOpacity
            style={s.customGuideBanner}
            onPress={() => setCustomModalVisible(true)}
            activeOpacity={0.85}
          >
            <View style={s.customGuideIcon}>
              <Ionicons name="ribbon" size={24} color="#137547" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.customGuideTitle}>¿Buscas un tour o guía exclusivo?</Text>
              <Text style={s.customGuideDesc}>Envía una solicitud personalizada y recibe atención de guías locales certificados.</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#137547" />
          </TouchableOpacity>
        </Section>

        {canEditPhotos && (
          <Section title="📷 Fotos del destino (guía/admin)">
            {images.length === 0 && <Text style={s.muted}>Este destino no tiene fotos todavía.</Text>}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {images.map((uri) => (
                <TouchableOpacity key={uri} onLongPress={() => removePhoto(uri)} onPress={() => removePhoto(uri)} style={{ marginRight: 8 }}>
                  <Image source={{ uri }} style={s.thumb} />
                  <View style={s.thumbX}><Ionicons name="close" size={14} color="#fff" /></View>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Input
              style={s.input} placeholder="Pega la URL de una imagen (https://…)" value={photoUrl}
              onChangeText={setPhotoUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url"
            />
            <Btn title={saving ? 'Guardando…' : 'Agregar foto'} kind="ghost" onPress={addPhoto} disabled={saving} />
          </Section>
        )}
      </View>

      <BottomSheet visible={saveModalVisible} onClose={() => setSaveModalVisible(false)}>
        <View>
            <Text style={s.h}>Guardar en una colección</Text>
            {placeSaves.length > 0 && (
              <Text style={s.muted}>
                Ya está guardado en: {placeSaves.map((place) => place.collection).join(', ')}.
              </Text>
            )}
            <Input
              style={s.input}
              placeholder="Nombre de la colección (por ejemplo: Playas)"
              value={collectionName}
              onChangeText={setCollectionName}
              editable={!saving}
              maxLength={60}
            />
            <Btn title={saving ? 'Guardando…' : 'Guardar en esta colección'} onPress={saveToCollection} disabled={saving || !collectionName.trim()} />
            {placeSaves.length > 0 && (
              <Btn title={saving ? 'Actualizando…' : 'Quitar de todas mis colecciones'} kind="danger" onPress={removeFromSavedPlaces} disabled={saving} style={{ marginTop: 8 }} />
            )}
            <Btn title="Cerrar" kind="ghost" style={{ marginTop: 8 }} onPress={() => setSaveModalVisible(false)} />
        </View>
      </BottomSheet>

      <BottomSheet visible={modal} onClose={() => { setModal(false); setSel(null); }}>
        <View>
            <Text style={s.h}>Agregar a itinerario</Text>
            {!sel ? (
              <>
                {itineraries.map((it) => (
                  <TouchableOpacity key={it.id} style={s.opt} onPress={() => setSel(it)}><Text style={s.bold}>{it.name}</Text></TouchableOpacity>
                ))}
                <Btn title={saving ? 'Guardando…' : '+ Crear itinerario nuevo'} kind="ghost" disabled={saving} onPress={async () => {
                  setSaving(true);
                  try {
                    const id = await addItinerary(`Viaje a ${dest.name}`);
                    await addToDay(id, 0, dest.id);
                    setModal(false);
                    Alert.alert('Listo', 'Creamos un itinerario nuevo con este destino.');
                  } catch (error) {
                    Alert.alert('No se guardó el itinerario', error.message);
                  } finally {
                    setSaving(false);
                  }
                }} />
              </>
            ) : (
              <>
                <Text style={s.muted}>¿Qué día?</Text>
                {sel.days.map((_, n) => <TouchableOpacity key={n} style={s.opt} onPress={() => addToTrip(sel.id, n)}><Text style={s.bold}>Día {n + 1}</Text></TouchableOpacity>)}
              </>
            )}
            <Btn title="Cerrar" kind="ghost" style={{ marginTop: 8 }} onPress={() => { setModal(false); setSel(null); }} />
        </View>
      </BottomSheet>

      <BottomSheet visible={customModalVisible} onClose={() => setCustomModalVisible(false)}>
        <View>
            <Text style={s.h}>Solicitar Guía Personalizado</Text>
            <Text style={s.muted}>
              Envía los datos de tu viaje para que los guías turísticos de {dest.name} puedan revisar y aceptar tu solicitud.
            </Text>

            <Text style={s.modalLabel}>Fecha estimada de la visita:</Text>
            <TouchableOpacity
              style={s.dateButton}
              onPress={() => {
                const date = new Date(`${customDate}T12:00:00`);
                setDatePickerMonth(new Date(date.getFullYear(), date.getMonth(), 1));
                setDatePickerVisible((visible) => !visible);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Fecha estimada: ${new Date(`${customDate}T12:00:00`).toLocaleDateString('es-SV')}. Seleccionar fecha`}
            >
              <Text style={s.dateButtonText}>
                {new Date(`${customDate}T12:00:00`).toLocaleDateString('es-SV', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </Text>
              <Ionicons name="calendar-outline" size={20} color={colors.primary} />
            </TouchableOpacity>

            {datePickerVisible && (() => {
              const year = datePickerMonth.getFullYear();
              const month = datePickerMonth.getMonth();
              const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
              const daysInMonth = new Date(year, month + 1, 0).getDate();
              const weekdays = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
              return (
                <View style={s.calendar}>
                  <View style={s.calendarHeader}>
                    <TouchableOpacity
                      onPress={() => setDatePickerMonth(new Date(year, month - 1, 1))}
                      accessibilityRole="button"
                      accessibilityLabel="Mes anterior"
                    >
                      <Ionicons name="chevron-back" size={21} color={colors.primary} />
                    </TouchableOpacity>
                    <Text style={s.calendarMonth}>{datePickerMonth.toLocaleDateString('es-SV', { month: 'long', year: 'numeric' })}</Text>
                    <TouchableOpacity
                      onPress={() => setDatePickerMonth(new Date(year, month + 1, 1))}
                      accessibilityRole="button"
                      accessibilityLabel="Mes siguiente"
                    >
                      <Ionicons name="chevron-forward" size={21} color={colors.primary} />
                    </TouchableOpacity>
                  </View>
                  <View style={s.calendarGrid}>
                    {weekdays.map((weekday, index) => <Text key={`weekday-${index}`} style={s.calendarWeekday}>{weekday}</Text>)}
                    {Array.from({ length: firstWeekday }, (_, index) => <View key={`empty-${index}`} style={s.calendarDay} />)}
                    {Array.from({ length: daysInMonth }, (_, index) => {
                      const day = index + 1;
                      const value = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                      const selected = value === customDate;
                      return (
                        <TouchableOpacity
                          key={value}
                          style={[s.calendarDay, selected && s.calendarSelectedDay]}
                          onPress={() => {
                            setCustomDate(value);
                            setDatePickerVisible(false);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`${day} de ${datePickerMonth.toLocaleDateString('es-SV', { month: 'long' })} de ${year}`}
                          accessibilityState={{ selected }}
                        >
                          <Text style={[s.calendarDayText, selected && s.calendarSelectedDayText]}>{day}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <Text style={s.calendarHint}>Selecciona el día de tu visita.</Text>
                </View>
              );
            })()}

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={s.modalLabel}>Personas en tu grupo:</Text>
                <Input
                  style={s.modalField}
                  value={customPeople}
                  onChangeText={(value) => setCustomPeople(nonNegativeNumericInput(value, true))}
                  keyboardType="numeric"
                  placeholder="Ej. 3"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.modalLabel}>Presupuesto sugerido ($):</Text>
                <Input
                  style={s.modalField}
                  value={customBudget}
                  onChangeText={(value) => setCustomBudget(nonNegativeNumericInput(value))}
                  keyboardType="decimal-pad"
                  placeholder="Ej. 45"
                />
              </View>
            </View>

            <Text style={s.modalLabel}>¿Qué buscan o qué ruta desean hacer? (opcional):</Text>
            <Input
              style={[s.modalField, { minHeight: 70, textAlignVertical: 'top' }]}
              value={customDetails}
              onChangeText={setCustomDetails}
              placeholder="Ej. Senderismo matutino, grupo con niños, avistamiento de aves..."
              multiline
            />

            <Btn
              title={saving ? 'Enviando…' : 'Enviar Solicitud al Guía'}
              onPress={handleRequestCustomGuide}
              disabled={saving}
              style={{ backgroundColor: '#137547', marginTop: 10 }}
            />
            <Btn
              title="Cancelar"
              kind="ghost"
              style={{ marginTop: 8 }}
              onPress={() => setCustomModalVisible(false)}
            />
        </View>
      </BottomSheet>

      <BookingModal
        visible={!!booking}
        onClose={() => setBooking(null)}
        kind={booking?.kind}
        item={booking?.item}
        destName={dest.name}
        onConfirm={confirmBooking}
      />
    </ScrollView>
  );
}

let s;
const createStyles = () => StyleSheet.create({
  hero: { height: HERO_H, overflow: 'hidden' },
  heroIcon: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  heroShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 60, backgroundColor: 'rgba(0,0,0,.15)' },
  dots: { position: 'absolute', bottom: 40, alignSelf: 'center', flexDirection: 'row' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,.55)', marginHorizontal: 3 },
  dotOn: { backgroundColor: colors.card, width: 18 },
  // Flechas de navegación de la galería
  arrow: {
    position: 'absolute',
    top: HERO_H / 2 - 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLeft: { left: 10 },
  arrowRight: { right: 10 },
  infoCard: { backgroundColor: colors.card, marginHorizontal: 16, marginTop: -28, borderRadius: 18, padding: 16, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  name: { fontSize: 24, fontWeight: '800', color: colors.text },
  inline: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  budget: { marginLeft: 'auto', backgroundColor: '#E6F4F5', color: colors.primary, fontWeight: '700', fontSize: 12, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
  actions: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 16, borderTopWidth: 1, borderColor: colors.border, paddingTop: 12 },
  action: { alignItems: 'center', minWidth: 64 },
  actionIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#E6F4F5', alignItems: 'center', justifyContent: 'center' },
  actionTxt: { marginTop: 4, fontSize: 12, color: colors.text, fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  desc: { marginTop: 16, color: colors.text, lineHeight: 22, fontSize: 15 },
  muted: { color: colors.muted, fontSize: 13 },
  bold: { fontWeight: '700', color: colors.text },
  price: { marginTop: 2, fontWeight: '800', color: colors.primary, fontSize: 15 },
  box: { backgroundColor: colors.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: colors.border },
  offer: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  eventCard: { marginBottom: 8 },
  eventBadge: { color: colors.primary, fontSize: 12, fontWeight: '700', marginTop: 6 },
  thumb: { width: 90, height: 70, borderRadius: 10, backgroundColor: colors.border },
  thumbX: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,.6)', borderRadius: 10, width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, marginVertical: 10, backgroundColor: colors.card },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, padding: 18, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  dateSheet: { maxHeight: '90%' },
  h: { fontSize: 18, fontWeight: '700', marginBottom: 10 },
  opt: { padding: 14, borderWidth: 1, borderColor: colors.border, borderRadius: 10, marginBottom: 8 },
  customGuideBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E5F4EC',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    padding: 12,
    marginTop: 8,
    marginBottom: 4,
  },
  customGuideIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  customGuideTitle: { fontSize: 13, fontWeight: '800', color: '#145A32' },
  customGuideDesc: { fontSize: 11, color: '#166534', marginTop: 2, lineHeight: 15 },
  modalLabel: { fontSize: 12, fontWeight: '700', color: colors.text, marginTop: 10, marginBottom: 4 },
  modalField: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: colors.text,
  },
  dateButton: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateButtonText: { color: colors.text, fontSize: 13, fontWeight: '600', textTransform: 'capitalize' },
  calendar: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 10, marginTop: 9 },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 5, paddingVertical: 4 },
  calendarMonth: { color: colors.text, fontSize: 14, fontWeight: '800', textTransform: 'capitalize' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  calendarWeekday: { width: '14.2857%', textAlign: 'center', color: colors.muted, fontSize: 11, fontWeight: '700', paddingVertical: 7 },
  calendarDay: { width: '14.2857%', height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
  calendarDayText: { color: colors.text, fontSize: 13 },
  calendarSelectedDay: { backgroundColor: colors.primary },
  calendarSelectedDayText: { color: '#fff', fontWeight: '800' },
  calendarHint: { color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: 7 },
});