# Reporte de pruebas — TurismoApp

Fecha: 3 de octubre de 2026 · Probado contra una base compatible con MongoDB (local) con el mismo código que usa Atlas.

## 1. Pruebas automáticas del backend

```sh
cd backend
npm start          # en una terminal
npm test           # en otra terminal
```

Última ejecución anterior al cambio de contraseña: **61 OK, 0 fallos**. Se añadieron pruebas automáticas para el cambio de contraseña; aún no se han ejecutado contra una base de datos.

| Área | Qué se prueba |
|---|---|
| Autenticación | registro, login, clave incorrecta, cambio de contraseña verificando la actual, contraseña corta, registro como guía, nadie puede registrarse como admin |
| Perfil | ver perfil, guardar preferencias, guardar favoritos (sin duplicados), favoritos con id inválido |
| Destinos | crear/ver/editar/borrar (solo admin/guía), validaciones, filtros por ciudad, tipo, presupuesto y calificación, búsqueda por cercanía, guía agrega fotos |
| Foro | crear, editar, borrar, responder; nadie edita/borra lo ajeno; nombre del autor |
| Reseñas | crear, editar, borrar; calificación 1–5; recálculo automático del promedio del destino |
| Itinerarios | crear, agregar días y destinos, privacidad entre usuarios |
| Reservas | crear, cancelar, borrar, privacidad, estados válidos |
| Soporte | crear consulta, privacidad, el usuario no puede marcarla como respondida |

## 2. Pruebas de la app (versión web, simulando celular 400×860)

Cada prueba crea algo, **recarga la app** y comprueba que siga apareciendo.

| # | Prueba | Resultado |
|---|---|---|
| 1 | Login con correo/clave incorrectos muestra mensaje | ✔ |
| 2 | Registro con contraseña de menos de 6 caracteres muestra mensaje | ✔ |
| 3 | Registro como Guía con presupuesto Lujo → se guarda en Atlas | ✔ |
| 4 | Buscar "santa ana" filtra por ciudad | ✔ |
| 5 | Preferencias (tipos, intereses, presupuesto) siguen tras recargar | ✔ |
| 6 | Sugerencias en Explorar según preferencias | ✔ |
| 7 | Favorito sigue tras recargar | ✔ |
| 8 | Guía agrega fotos a un destino → galería en el detalle | ✔ |
| 9 | Reseña publicada con nombre del autor y luego eliminada | ✔ |
| 10 | Reserva aparece en Viajes y se puede cancelar | ✔ |
| 11 | "A mi viaje → Crear itinerario nuevo" crea el itinerario **con** el destino | ✔ |
| 12 | Agregar día y quitar destino del itinerario | ✔ |
| 13 | Publicación del foro: crear, editar, eliminar | ✔ |
| 14 | Consulta de soporte sigue tras recargar | ✔ |
| 15 | Mapa muestra los 13 destinos y "Cerca de mí" dibuja tu ubicación | ✔ |
| 15b | Cómo llegar: dibuja la ruta, distancia/tiempo, cambia carro ↔ a pie, lista de pasos | ✔ (servicio de rutas simulado) |
| 15c | Guía con GPS simulado: avanza indicaciones, recalcula al desviarse, detecta llegada | ✔ |
| 16 | Cerrar sesión y volver a entrar | ✔ |
| 17 | Cambiar contraseña desde Perfil, cerrar sesión e iniciar con la nueva | Pendiente |
| 18 | Cuenta admin: panel exclusivo, pantallas dedicadas por área y formularios visuales (sin JSON), incluida creación de usuarios | Pendiente |
| 19 | Admin confirma eliminación de cuentas y la API impide eliminar al administrador activo o al último admin | Pendiente |
| 20 | Alta/edición de destino: elegir coordenadas tocando el mapa | Pendiente |

## 3. Errores encontrados y corregidos en esta ronda

1. Al registrarse se elegía **rol y presupuesto**, pero nunca se enviaban al servidor. Corregido; además ya nadie se puede registrar como **admin** desde la app.
2. **Favoritos y preferencias** se perdían al cerrar la app (solo vivían en memoria). Ahora se guardan en Atlas (`users.favoritos`, `users.preferencias`).
3. **Consultas de soporte** se perdían al cerrar la app. Ahora se guardan en la colección `support_tickets`.
4. Se podía agregar **la misma foto dos veces** a un destino. Corregido.
5. Aviso `SafeAreaView has been deprecated` en la pantalla de login. Corregido.
6. El servidor aceptaba contraseñas cortas y correos inválidos. Corregido.
7. Login esperaba solo 8 s; con Atlas recién encendido a veces tarda más. Ahora espera 15 s.

## 4. Pendiente de probar en celular (Expo Go)

Las pruebas de arriba se hicieron en la versión web. En el celular hay que repetir:

- [ ] Registro y login
- [ ] Mapa (OpenStreetMap): se ven calles, marcadores y "Cerca de mí"
- [ ] Cómo llegar → Iniciar guía: caminar/manejar una cuadra y ver que avanza la indicación y se escucha la voz
- [ ] Permiso de ubicación denegado → muestra mensaje
- [ ] Clima en el detalle del destino (necesita internet)
- [ ] Reservar, crear itinerario, reseña, publicación y **cerrar la app por completo** → siguen ahí
- [ ] Sin Wi-Fi: la app muestra el aviso amarillo y no se cierra
- [ ] Verificar en Atlas (Browse Collections) que aparecen los registros creados desde el celular

## 5. Limitaciones conocidas

- Las imágenes del mapa y el cálculo de rutas necesitan internet (servidores gratuitos de OpenStreetMap).
- Las fotos elegidas desde el panel se guardan en `backend/uploads/`; el servidor debe conservar esa carpeta para que los enlaces sigan disponibles.
- Los precios de alojamientos y actividades del script `npm run seed` son de referencia.
