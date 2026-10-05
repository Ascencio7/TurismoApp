import React from 'react';
import './src/utils/webAlert';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, View } from 'react-native';
import { AppProvider, useApp } from './src/context/AppContext';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const icons = { Explorar: 'compass', Mapa: 'map', Viajes: 'briefcase', Foro: 'chatbubbles', Alertas: 'notifications', 'Mis tours': 'walk', Perfil: 'person' };

function Tabs() {
  const { user, notifications } = useApp();
  const unreadCount = notifications.filter((item) => !item.read).length;
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
         title: route.name,
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        tabBarActiveTintColor: colors.primary,
        tabBarIcon: ({ color, size }) => <Ionicons name={icons[route.name]} size={size} color={color} />,
      })}
    >
      <Tab.Screen name="Explorar" getComponent={() => require('./src/screens/HomeScreen').default} />
      <Tab.Screen name="Mapa" getComponent={() => require('./src/screens/MapScreen').default} />
      <Tab.Screen name="Viajes" getComponent={() => require('./src/screens/TripsScreen').default} />
      {user?.role === 'guia' && (
        <Tab.Screen name="Mis tours" getComponent={() => require('./src/screens/GuideToursScreen').default} />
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
  if (!ready) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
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
