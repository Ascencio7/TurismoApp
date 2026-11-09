// "Cómo llegar" dentro de la app: ruta dibujada en el mapa, GPS en vivo,
// indicaciones paso a paso (con voz) y recálculo si te sales del camino.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as Speech from 'expo-speech';
import { useApp } from '../context/AppContext';
import LeafletMap from '../components/LeafletMap';
import { Btn } from '../components/UI';
import { getRoute, progress, distanceToRoute, formatDistance, formatDuration } from '../services/routing';
import { colors } from '../theme';

const OFF_ROUTE_M = 70; // si te alejas más que esto de la ruta, se recalcula

export default function RouteScreen({ route: navRoute, navigation }) {
  s = createStyles();
  const { destinations } = useApp();
  const dest = destinations.find((d) => d.id === navRoute.params.id);
  const goal = useMemo(() => (dest ? { lat: dest.lat, lon: dest.lon, name: dest.name } : null), [dest?.id]);

  const [mode, setMode] = useState('car'); // 'car' | 'foot'
  const [me, setMe] = useState(null);
  const [data, setData] = useState(null); // ruta calculada
  const [status, setStatus] = useState('locating'); // locating | routing | ready | error
  const [error, setError] = useState('');
  const [guiding, setGuiding] = useState(false);
  const [voice, setVoice] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [showSteps, setShowSteps] = useState(false);
  const [refitKey, setRefitKey] = useState(0);

  const watcher = useRef(null);
  const lastRecalc = useRef(0);
  const offCount = useRef(0);
  const spokenIndex = useRef(-1);
  const announcedSoon = useRef(-1);

  useEffect(() => { navigation.setOptions({ title: dest ? `Ruta a ${dest.name}` : 'Ruta' }); }, [dest?.id]);

  const say = useCallback((text) => {
    if (!voice) return;
    Speech.stop();
    Speech.speak(text, { language: 'es-ES', rate: 1.0 });
  }, [voice]);

  // Calcula (o recalcula) la ruta desde "from"
  const calc = useCallback(async (from, m = mode) => {
    if (!goal) return;
    setStatus('routing');
    setError('');
    try {
      const r = await getRoute(from, goal, m);
      setData(r);
      setStepIndex(0);
      spokenIndex.current = -1;
      announcedSoon.current = -1;
      setStatus('ready');
      setRefitKey((k) => k + 1);
      return r;
    } catch (e) {
      setError(e.message);
      setStatus('error');
      return null;
    }
  }, [goal, mode]);

  // 1) Ubicación inicial y primera ruta
  const start = useCallback(async () => {
    setStatus('locating');
    setError('');
    try {
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      if (perm !== 'granted') throw new Error('Necesitamos permiso de ubicación para guiarte. Actívalo en los ajustes del teléfono.');
      if (Platform.OS !== 'web' && !(await Location.hasServicesEnabledAsync())) throw new Error('Tu GPS está apagado. Enciéndelo e inténtalo de nuevo.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const here = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      setMe(here);
      await calc(here);
    } catch (e) {
      setError(e.message);
      setStatus('error');
    }
  }, [calc]);

  useEffect(() => { if (goal) start(); }, [goal]);

  // 2) Seguimiento en vivo mientras se guía
  useEffect(() => {
    if (!guiding) return undefined;
    let cancelled = false;
    (async () => {
      try {
        watcher.current = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 5, timeInterval: 2000 },
          (pos) => { if (!cancelled) setMe({ lat: pos.coords.latitude, lon: pos.coords.longitude }); },
        );
      } catch (e) {
        setError('No se pudo seguir tu ubicación: ' + e.message);
      }
    })();
    return () => {
      cancelled = true;
      watcher.current?.remove();
      watcher.current = null;
    };
  }, [guiding]);

  useEffect(() => () => Speech.stop(), []);

  // 3) Cada vez que te mueves: avanzar pasos, hablar, detectar desvío y llegada
  const prog = useMemo(() => (data && me ? progress(data, me, stepIndex) : null), [data, me, stepIndex]);

  useEffect(() => {
    if (!guiding || !prog || !data) return;
    if (prog.index !== stepIndex) setStepIndex(prog.index);

    if (prog.arrived) {
      say(`Llegaste a ${goal.name}`);
      setGuiding(false);
      return;
    }
    // Anunciar la siguiente indicación al entrar a un paso y otra vez cuando faltan ~150 m
    if (spokenIndex.current !== prog.index) {
      spokenIndex.current = prog.index;
      say(`En ${formatDistance(prog.toNext)}, ${prog.next.text}`);
    } else if (prog.toNext <= 150 && prog.toNext > 30 && announcedSoon.current !== prog.index) {
      announcedSoon.current = prog.index;
      say(`En ${formatDistance(prog.toNext)}, ${prog.next.text}`);
    }
    // Desvío: dos lecturas seguidas lejos de la ruta → recalcular (máximo cada 15 s)
    if (distanceToRoute(me, data.line) > OFF_ROUTE_M) {
      offCount.current += 1;
      if (offCount.current >= 2 && Date.now() - lastRecalc.current > 15000) {
        lastRecalc.current = Date.now();
        offCount.current = 0;
        say('Recalculando la ruta');
        calc(me);
      }
    } else {
      offCount.current = 0;
    }
  }, [prog?.index, prog?.toNext, guiding]);

  const changeMode = (m) => {
    if (m === mode) return;
    setMode(m);
    if (me) calc(me, m);
  };

  const toggleGuide = () => {
    if (guiding) {
      setGuiding(false);
      Speech.stop();
      setRefitKey((k) => k + 1);
    } else {
      spokenIndex.current = -1;
      setGuiding(true);
    }
  };

  if (!dest) {
    return <View style={s.center}><Text style={{ color: colors.muted }}>Este destino ya no está disponible.</Text></View>;
  }

  const total = data ? `${formatDistance(prog?.remaining ?? data.distance)} · ${formatDuration(prog?.remainingTime ?? data.duration)}` : '';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <LeafletMap
        points={[]}
        me={me}
        route={data?.line}
        dest={goal}
        view={guiding ? 'follow' : 'route'}
        refitKey={refitKey}
      />

      {/* Indicación actual (arriba) */}
      {guiding && prog && (
        <View style={s.banner}>
          <Ionicons name={prog.arrived ? 'flag' : prog.next.icon} size={34} color="#fff" />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.bannerDist}>{prog.arrived ? '¡Llegaste!' : formatDistance(prog.toNext)}</Text>
            <Text style={s.bannerTxt} numberOfLines={2}>{prog.arrived ? dest.name : prog.next.text}</Text>
          </View>
          <TouchableOpacity onPress={() => { setVoice(!voice); if (voice) Speech.stop(); }} style={s.voiceBtn}>
            <Ionicons name={voice ? 'volume-high' : 'volume-mute'} size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      )}

      {/* Panel inferior */}
      <View style={s.panel}>
        {(status === 'locating' || status === 'routing') && (
          <View style={s.row}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[s.muted, { marginLeft: 10 }]}>{status === 'locating' ? 'Buscando tu ubicación…' : 'Calculando la mejor ruta…'}</Text>
          </View>
        )}

        {status === 'error' && (
          <View>
            <Text style={s.error}>{error}</Text>
            <Btn title="Reintentar" style={{ marginTop: 10 }} onPress={() => (me ? calc(me) : start())} />
          </View>
        )}

        {status === 'ready' && data && (
          <>
            {!guiding && (
              <View style={s.modes}>
                {[['car', 'car', 'Carro'], ['foot', 'walk', 'A pie']].map(([m, icon, label]) => (
                  <TouchableOpacity key={m} style={[s.mode, mode === m && s.modeOn]} onPress={() => changeMode(m)}>
                    <Ionicons name={icon} size={18} color={mode === m ? '#fff' : colors.primary} />
                    <Text style={[s.modeTxt, mode === m && { color: '#fff' }]}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <View style={[s.row, { justifyContent: 'space-between', marginTop: guiding ? 0 : 12 }]}>
              <View>
                <Text style={s.total}>{total}</Text>
                <Text style={s.muted}>{prog?.arrived ? 'Estás en el destino' : `hasta ${dest.name}`}</Text>
              </View>
              <Text style={s.link} onPress={() => setShowSteps(!showSteps)}>{showSteps ? 'Ocultar pasos' : 'Ver pasos'}</Text>
            </View>

            {showSteps && (
              <ScrollView style={{ maxHeight: 180, marginTop: 8 }}>
                {data.steps.map((st, i) => (
                  <View key={i} style={[s.step, i === (prog?.index ?? 0) + 1 && guiding && s.stepOn]}>
                    <Ionicons name={st.icon} size={18} color={colors.primary} />
                    <Text style={s.stepTxt}>{st.text}</Text>
                    {st.distance > 0 && <Text style={s.muted}>{formatDistance(st.distance)}</Text>}
                  </View>
                ))}
              </ScrollView>
            )}

            <Btn
              title={guiding ? 'Terminar guía' : prog?.arrived ? 'Ya estás aquí' : '▶ Iniciar guía'}
              kind={guiding ? 'danger' : 'primary'}
              disabled={!guiding && prog?.arrived}
              style={{ marginTop: 12 }}
              onPress={toggleGuide}
            />
          </>
        )}
      </View>
    </View>
  );
}

let s;
const createStyles = () => StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  banner: { position: 'absolute', top: 12, left: 12, right: 12, backgroundColor: colors.primary, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', elevation: 6, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8 },
  bannerDist: { color: '#fff', fontSize: 24, fontWeight: '800' },
  bannerTxt: { color: '#fff', fontSize: 16, marginTop: 2 },
  voiceBtn: { padding: 8, marginLeft: 6 },
  panel: { position: 'absolute', bottom: 12, left: 12, right: 12, backgroundColor: colors.card, borderRadius: 16, padding: 14, elevation: 6, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8 },
  row: { flexDirection: 'row', alignItems: 'center' },
  muted: { color: colors.muted, fontSize: 13 },
  error: { color: colors.danger, fontSize: 14 },
  total: { fontSize: 20, fontWeight: '800', color: colors.text },
  link: { color: colors.primary, fontWeight: '700' },
  modes: { flexDirection: 'row', gap: 8 },
  mode: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.primary, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 },
  modeOn: { backgroundColor: colors.primary },
  modeTxt: { marginLeft: 6, color: colors.primary, fontWeight: '700' },
  step: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.border },
  stepOn: { backgroundColor: '#E6F4F5' },
  stepTxt: { flex: 1, marginLeft: 10, color: colors.text },
});
