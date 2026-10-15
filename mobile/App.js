import React, { useEffect, useState } from 'react';
import './src/utils/webAlert';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Image,View } from 'react-native';
import { AppProvider, useApp } from './src/context/AppContext';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const icons = { Explorar: 'compass', Mapa: 'map', Viajes: 'briefcase', Foro: 'chatbubbles', Alertas: 'notifications', 'Mis tours': 'walk', 'Panel Guía': 'ribbon', Perfil: 'person' };

function Tabs({ navigation }) {
  const { user, notifications } = useApp();
  const unreadCount = notifications.filter((item) => !item.read).length;
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        title: route.name,
        headerStyle: { backgroundColor: user?.role === 'guia' ? '#137547' : colors.primary },
        headerTintColor: '#fff',
        tabBarActiveTintColor: user?.role === 'guia' ? '#137547' : colors.primary,
        tabBarIcon: ({ color, size }) => <Ionicons name={icons[route.name] || 'ellipse'} size={size} color={color} />,
      })}
    >
      <Tab.Screen name="Explorar" getComponent={() => require('./src/screens/HomeScreen').default} />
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
        options={{ tabBarBadge: unreadCount || undefined, tabBarBadgeStyle: { backgroundColor: colors.danger } }}
      />
      <Tab.Screen name="Perfil" getComponent={() => require('./src/screens/ProfileScreen').default} />
    </Tab.Navigator>
  );
}

function Root() {
  const { ready, user } = useApp();
    const [minTime, setMinTime] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMinTime(true), 2000);
    return () => clearTimeout(t);
  }, []);
  if (!ready || !minTime) {
  return (
    <View style={{ flex: 1, backgroundColor: '#005F73', justifyContent: 'center', alignItems: 'center' }}>
      <Image
        source={require('./assets/images/logo3.png')}
        style={{ width: 200, height: 200 }}
        resizeMode="contain"
      />
      <ActivityIndicator size="small" color="#005f73" style={{ marginTop: 16 }} />
    </View>
  );
}
  return (
    <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: colors.primary }, headerTintColor: '#fff' }}>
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
              headerStyle: { backgroundColor: '#137547' },
              headerTintColor: '#fff',
            }}
          />
          <Stack.Screen
            name="GuideAvailability"
            getComponent={() => require('./src/screens/GuideAvailabilityScreen').default}
            options={{
              title: 'Agenda y Disponibilidad',
              headerStyle: { backgroundColor: '#137547' },
              headerTintColor: '#fff',
            }}
          />
          <Stack.Screen
            name="GuideProfile"
            getComponent={() => require('./src/screens/GuideProfileScreen').default}
            options={{
              title: 'Perfil Profesional de Guía',
              headerStyle: { backgroundColor: '#137547' },
              headerTintColor: '#fff',
            }}
          />
          <Stack.Screen
            name="GuideTours"
            getComponent={() => require('./src/screens/GuideToursScreen').default}
            options={{
              title: 'Mis Tours Ofrecidos',
              headerStyle: { backgroundColor: '#137547' },
              headerTintColor: '#fff',
            }}
          />
          <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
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
          <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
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

export default function App() {
  return (
    <AppProvider>
      <NavigationContainer>
        <StatusBar style="light" />
        <Root />
      </NavigationContainer>
    </AppProvider>
  );
}
