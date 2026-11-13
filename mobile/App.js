import React, { useEffect, useState } from 'react';
import './src/utils/webAlert';
import { StatusBar } from 'expo-status-bar';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Image, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './src/context/AppContext';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const icons = { Explorar: 'compass', Mapa: 'map', Viajes: 'briefcase', Foro: 'chatbubbles', Alertas: 'notifications', 'Mis tours': 'walk', 'Panel Guía': 'ribbon', Perfil: 'person' };

function Tabs({ navigation }) {
  const { user, notifications, darkMode } = useApp();
  const unreadCount = notifications.filter((item) => !item.read).length;
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        title: route.name,
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        tabBarActiveTintColor: colors.primary,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarInactiveTintColor: darkMode ? colors.muted : '#687782',
        tabBarIcon: ({ color, size }) => <Ionicons name={icons[route.name] || 'ellipse'} size={size} color={color} />,
      })}
    >
      <Tab.Screen
        name="Explorar"
        getComponent={() => require('./src/screens/HomeScreen').default}
        options={{ headerShown: false }}
      />
      <Tab.Screen name="Mapa" getComponent={() => require('./src/screens/MapScreen').default} />
      <Tab.Screen name="Viajes" getComponent={() => require('./src/screens/TripsScreen').default} />
      {user?.role === 'guia' && (
        <Tab.Screen
          name="Panel Guía"
          getComponent={() => require('./src/screens/GuideScreen').default}
          options={{ headerShown: false }}
        />
      )}
      <Tab.Screen name="Foro" getComponent={() => require('./src/screens/ForumScreen').default} />
      <Tab.Screen
        name="Alertas"
        getComponent={() => require('./src/screens/NotificationsScreen').default}
        options={{ tabBarBadge: unreadCount || undefined, tabBarBadgeStyle: { backgroundColor: colors.danger, color: '#fff' } }}
      />
      <Tab.Screen name="Perfil" getComponent={() => require('./src/screens/ProfileScreen').default} />
    </Tab.Navigator>
  );
}

function Root() {
  const { ready, user } = useApp();
  const insets = useSafeAreaInsets();
    const [minTime, setMinTime] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMinTime(true), 2000);
    return () => clearTimeout(t);
  }, []);
  if (!ready || !minTime) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center' }}>
      <Image
        source={require('./assets/images/logo3-rounded.png')}
        style={{ width: 200, height: 200, borderRadius: 24, overflow: 'hidden' }}
        resizeMode="contain"
      />
      <ActivityIndicator size="small" color="#fff" style={{ marginTop: 16 }} />
    </View>
  );
}
  return (
    <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: colors.primary }, headerTintColor: '#fff', contentStyle: { paddingBottom: insets.bottom } }}>
      {!user ? (
        <Stack.Screen
          name="Auth"
          getComponent={() => require('./src/screens/AuthScreen').default}
          options={{ headerShown: false }}
        />
      ) : user.role === 'admin' ? (
        <>
          <Stack.Screen
            name="AdminPanel"
            getComponent={() => require('./src/screens/AdminScreen').default}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="AdminResource"
            getComponent={() => require('./src/screens/AdminScreen').AdminResourceScreen}
            options={{ title: 'Gestión' }}
          />
          <Stack.Screen
            name="AdminProfile"
            getComponent={() => require('./src/screens/ProfileScreen').default}
            options={{ title: 'Perfil de administrador' }}
          />
        </>
      ) : user.role === 'guia' ? (
        <>
          <Stack.Screen
            name="GuidePanel"
            getComponent={() => require('./src/screens/GuideScreen').default}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="GuideRequests"
            getComponent={() => require('./src/screens/GuideRequestsScreen').default}
            options={{
              title: 'Solicitudes de Tours',
              headerStyle: { backgroundColor: colors.primary },
              headerTintColor: '#fff',
            }}
          />
          <Stack.Screen
            name="GuideAvailability"
            getComponent={() => require('./src/screens/GuideAvailabilityScreen').default}
            options={{
              title: 'Agenda y Disponibilidad',
              headerStyle: { backgroundColor: colors.primary },
              headerTintColor: '#fff',
            }}
          />
          <Stack.Screen
            name="GuideProfile"
            getComponent={() => require('./src/screens/GuideProfileScreen').default}
            options={{
              title: 'Perfil Profesional de Guía',
              headerStyle: { backgroundColor: colors.primary },
              headerTintColor: '#fff',
            }}
          />
          <Stack.Screen
            name="GuideAccountProfile"
            getComponent={() => require('./src/screens/ProfileScreen').default}
            options={{
              title: 'Mi perfil',
              headerStyle: { backgroundColor: colors.primary },
              headerTintColor: '#fff',
            }}
          />
          <Stack.Screen
            name="GuideTours"
            getComponent={() => require('./src/screens/GuideToursScreen').default}
            options={{
              title: 'Mis Tours Ofrecidos',
              headerStyle: { backgroundColor: colors.primary },
              headerTintColor: '#fff',
            }}
          />
          <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false, contentStyle: { paddingBottom: 0 } }} />
          <Stack.Screen name="Destino" getComponent={() => require('./src/screens/DestinationScreen').default} />
          <Stack.Screen name="Reseñas" getComponent={() => require('./src/screens/ReviewsScreen').default} />
          <Stack.Screen name="Itinerario" getComponent={() => require('./src/screens/ItineraryScreen').default} />
          <Stack.Screen name="Ruta" getComponent={() => require('./src/screens/RouteScreen').default} />
          <Stack.Screen
            name="Soporte"
            getComponent={() => require('./src/screens/SupportScreen').default}
            options={{ title: 'Atención al cliente' }}
          />
        </>
      ) : (
        <>
          <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false, contentStyle: { paddingBottom: 0 } }} />
          <Stack.Screen name="Destino" getComponent={() => require('./src/screens/DestinationScreen').default} />
          <Stack.Screen name="Reseñas" getComponent={() => require('./src/screens/ReviewsScreen').default} />
          <Stack.Screen name="Itinerario" getComponent={() => require('./src/screens/ItineraryScreen').default} />
          <Stack.Screen name="Ruta" getComponent={() => require('./src/screens/RouteScreen').default} />
          <Stack.Screen
            name="Soporte"
            getComponent={() => require('./src/screens/SupportScreen').default}
            options={{ title: 'Atención al cliente' }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}

function AppNavigation() {
  const { darkMode } = useApp();
  const baseTheme = darkMode ? DarkTheme : DefaultTheme;
  const theme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: colors.primary,
      background: colors.bg,
      card: colors.card,
      text: colors.text,
      border: colors.border,
      notification: colors.danger,
    },
  };
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: colors.bg }}>
      {/* En tablet / web el contenido se centra con un ancho máximo; en el teléfono ocupa todo. */}
      <View style={{ flex: 1, width: '100%', maxWidth: 960 }}>
        <NavigationContainer theme={theme}
           documentTitle={{
            formatter: () => 'Explora',
          }}>
          <StatusBar style="light" />
          <Root />
        </NavigationContainer>
      </View>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <AppNavigation />
      </AppProvider>
    </SafeAreaProvider>
  );
}
