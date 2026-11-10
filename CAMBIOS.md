# Cambios — TurismoApp

## Resultado de las pruebas
- Backend: prueba automática `cd backend && npm test` → **47 OK, 0 fallos** (crear, ver, editar y borrar en foro, reseñas, itinerarios, reservas y destinos; permisos; filtros; cercanía).
- App (versión web contra la API): se creó una reserva, un itinerario con destino, una reseña y una publicación; se recargó la app y **todo siguió apareciendo**. Editar y borrar publicación funcionan.

## Errores encontrados y corregidos
1. **`dotenv` no estaba en `backend/package.json`.** Solo funcionaba por una carpeta `node_modules` subida por error a la raíz del repo. En un clon limpio el servidor no arrancaba.
2. **"Agregar a viaje → Crear itinerario nuevo" creaba el itinerario vacío.** El destino no se agregaba porque se leía una versión vieja del estado. Corregido.
3. **Itinerario con un destino borrado o sin conexión cerraba la app** (`d.emoji` de undefined). Ahora muestra "Destino no disponible".
4. **Sin conexión, la app cargaba destinos de ejemplo (`d1`, `d2`…)** y al reservar o reseñar Atlas respondía un error confuso. Ahora la app muestra un aviso y explica por qué no se puede guardar.
5. **En la versión web, `Alert.alert` no hace nada.** Por eso no se podía confirmar una reserva ni eliminar nada. Ahora usa `confirm()` del navegador.
6. **En la versión web la app ni siquiera arrancaba**: faltaban `react-dom`, `react-native-web` y `@expo/metro-runtime`, y `react-native-maps` no funciona en navegador. Se agregaron las dependencias y un mapa web (`MapScreen.web.js`, Leaflet + OpenStreetMap, sin key).
7. Todos los destinos salían con presupuesto "Medio" y sin alojamiento ni actividades. Ahora se leen de Atlas `presupuesto`, `alojamientos` y `actividades`. Si un destino no los tiene, la app lo dice.
8. El promedio de calificación del destino nunca cambiaba. Ahora se recalcula con cada reseña.
9. Foro y reseñas mostraban siempre "Viajero". Ahora muestran el nombre real del autor.
10. Errores 500 genéricos cuando Atlas rechazaba datos por su esquema. Ahora responden 400 con el detalle.
11. `package.json` de mobile tenía dependencias del servidor (express, mongoose, bcrypt…). Se quitaron.

## Funciones nuevas
- Panel administrativo exclusivo con pantallas dedicadas para destinos, cuentas/roles, reservas, itinerarios, reseñas, foro y soporte; formularios guiados sin JSON, listas de opciones legibles, filtros por tipo/estado y selector de ubicación tocando el mapa. Permite crear cuentas con contraseña cifrada y elegir rol. Las eliminaciones requieren confirmación; la API impide que el admin activo se elimine a sí mismo o que se borre al último administrador. Permite subir fotos de perfiles y destinos; con las credenciales de Cloudinary configuradas en el backend, las nuevas fotos se almacenan allí en vez del disco temporal.
- Editar y eliminar **tus** publicaciones del foro; eliminar **tus** reseñas.
- Búsqueda por calificación (★3+, ★4+, ★4.5+). Los filtros de tipo e intereses también incluyen los valores que existan en Atlas.
- Deslizar hacia abajo en Explorar para recargar.
- API: filtros `?q, ciudad, tipoViaje, intereses, presupuesto, minCalificacion` y cercanía `?lat&lng&km` (ver `backend/CRUD_API.md`).
- Eliminar notificaciones: se añadió un botón para eliminar todas las alertas y/o cualquier alerta que el usuario desee eliminar.

## Mapa y "Cómo llegar" (dentro de la app)
- **Un solo mapa para Android, iPhone y web:** Leaflet + OpenStreetMap, **sin API key de Google**. Se quitó `react-native-maps`: en Android salía negro porque Google exige una key con facturación.
- La librería del mapa va dentro de la app (`leafletAssets.js`); solo las imágenes del mapa necesitan internet. Si no cargan, el mapa lo dice en vez de quedar negro.
- **"Cómo llegar" ya no abre Google Maps:** abre la pantalla **Ruta**, que:
  - dibuja el camino desde tu ubicación hasta el destino (modo 🚗 carro o 🚶 a pie);
  - muestra distancia y tiempo, y la lista de pasos;
  - con **Iniciar guía** te sigue con el GPS, te muestra la siguiente indicación ("En 200 m, gira a la derecha hacia…") y **te la dice en voz alta** (se puede silenciar);
  - recalcula la ruta si te sales del camino y avisa cuando llegas.
- Las rutas las calcula el servicio gratuito OSRM de OpenStreetMap (`routing.openstreetmap.de`). No pide key, pero es un servidor público: sirve para el proyecto, no para miles de usuarios.

## Cómo correrlo
```sh
# backend
cd backend && cp .env.example .env   # poner MONGO_URI y JWT_SECRET
npm install && npm start
# app
cd mobile && cp .env.example .env    # poner la IP de la PC en EXPO_PUBLIC_API_URL
npm install && npx expo start        # o: npm run web
```

## Segunda ronda: tareas del resto del equipo

**Ismael (pantallas ↔ Atlas)**
- Favoritos y preferencias (tipos, intereses, presupuesto) ahora se guardan en Atlas y se recuperan al entrar desde cualquier celular.
- Consultas de Soporte se guardan en la colección `support_tickets`.
- Fotos de destinos: la app muestra `imagenes` de Atlas (tarjetas y galería en el detalle). Una cuenta **guía o admin** puede agregar o quitar fotos (por URL) desde el detalle del destino.
- El registro ahora sí guarda el rol (Turista/Guía) y el presupuesto elegidos.

**Vladimir (Atlas)**
- Script `backend/scripts/seed-destinos.js` (`npm run seed`) con 13 destinos reales de El Salvador: coordenadas, descripción, presupuesto, alojamientos y actividades. Si el destino ya existe, solo completa lo que falte; no borra nada. Probar primero con `npm run seed -- --dry`.

**Ruth (diseño)**
- Explorar: saludo, buscador con botón de filtros, tipos de viaje en fila deslizable, tarjetas grandes con foto (o ícono según el tipo de destino), presupuesto, calificación y favorito.
- Detalle: galería de fotos deslizable, tarjeta con nombre, ubicación, calificación y presupuesto, acciones rápidas (Guardar, Reseñas, A mi viaje, Cómo llegar), secciones "Dónde dormir" y "Qué hacer" con precios destacados.

**Emir (pruebas)**
- Ver `PRUEBAS.md`: 61 pruebas del backend y 16 de la app, todas OK, más la lista de lo que falta probar en celular.

## Pendiente (para otros)
- **Vladimir:** correr `npm run seed` contra Atlas. Si las colecciones tienen `$jsonSchema`, permitir los campos `presupuesto`, `alojamientos`, `actividades` (destinations) y `favoritos` (users), y crear la colección `support_tickets`. Asignar `rol: "admin"` a quien administre la app. Agregar fotos a los destinos.
- **Equipo:** la colección de destinos solo acepta `pais: "El Salvador"`. Si se decide incluir otros países, hay que cambiar el `enum` en `backend/models/crud.js`.
- Subir fotos desde la galería del celular (hoy se agregan por enlace).
