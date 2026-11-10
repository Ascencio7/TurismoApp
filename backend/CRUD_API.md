# CRUD de MongoDB

El servidor Express (`npm start`) expone estos recursos bajo `http://<IP-DE-LA-PC>:5000/api`:

| Recurso | Ruta | Lectura | Escritura |
| --- | --- | --- | --- |
| Publicaciones del foro | `/forum_posts` | Pública | Sesión requerida; solo el autor o un admin puede editar o borrar |
| Reservas | `/bookings` | Solo registros propios; admin ve todas | Solo registros propios; admin puede gestionar todas |
| Itinerarios | `/itineraries` | Solo registros propios; admin ve todos | Solo registros propios; admin puede gestionar todos |
| Reseñas | `/reviews` | Pública | Sesión requerida; solo el autor o un admin puede editar o borrar |
| Destinos | `/destinations` | Pública | Sesión con rol `admin` o `guia` |
| Consultas de soporte | `/support_tickets` | Solo registros propios; admin ve todas | Solo registros propios; admin puede gestionar todas |
| Eventos | `/events` | Pública | Solo admin |
| Tours guiados | `/tour_services` | Pública para tours activos; los guías ven sus propios tours | El guía propietario o admin |
| Notificaciones | `/notifications` | Solo registros propios; admin ve todas | Admin puede crearlas; el backend también genera avisos de actividad. Cada usuario solo puede cambiar `leido` en las propias |
| Lugares guardados | `/saved_places` | Solo registros propios; admin ve todos | Solo registros propios; admin puede gestionar todos |
| Usuarios | `/admin/users` | Solo admin | Admin puede editar, asignar roles y eliminar otras cuentas; no puede eliminar su propia cuenta ni al último administrador |

Cada recurso admite `GET /recurso`, `GET /recurso/:id`, `POST /recurso`, `PUT` o `PATCH /recurso/:id` y `DELETE /recurso/:id`. Las listas aceptan `?limit=N` (máximo 100). Las operaciones protegidas reciben `Authorization: Bearer <token>` usando el token de login existente. El servidor obtiene el `usuarioId` del token; no se debe enviar ese campo al crear ni se puede cambiar al actualizar.

Las listas aceptan `?limit=N` (máximo 100) y `?skip=N` para paginar. Un admin puede asignar el propietario de un registro al crearlo; el propietario no se puede cambiar al actualizar.

La API crea notificaciones automáticamente para acciones nuevas: al registrar una reserva y cuando un administrador cambia su estado; cuando alguien responde a una publicación (aviso al autor) o crea una publicación (aviso a los demás usuarios); y cuando se crea un evento o destino (aviso a usuarios y guías). Los avisos no se generan retroactivamente para registros creados antes del despliegue.

## Novedades

- **Login y registro** devuelven también `user.id` (el `_id` de Mongo). La app lo usa para mostrar Editar/Eliminar solo en lo propio.
- `GET /api/auth/me` (con token) devuelve el usuario de la sesión, con `prefs` y `favorites`.
- `PATCH /api/auth/me` guarda `{ nombre, preferencias: { tiposDeViaje, intereses, categoriaPresupuesto }, favoritos: [destinoId] }` (todo opcional).
- `GET /api/admin/users?limit=50&skip=0` lista usuarios sin exponer contraseñas. `POST /api/admin/users` crea una cuenta con nombre, correo, contraseña inicial y rol (`usuario`, `guia` o `admin`); la contraseña se guarda con bcrypt. `PATCH /api/admin/users/:id` permite gestionar nombre, correo, rol, preferencias y favoritos. `DELETE /api/admin/users/:id` requiere confirmación en la app, bloquea la cuenta de la sesión actual y también impide eliminar al último administrador.
- `POST /api/admin/users/:id/photo` recibe un archivo multipart `photo` (JPG, PNG o WEBP, máximo 5 MB); el usuario puede actualizar su propia foto y un admin puede gestionar cualquier cuenta. `POST /api/admin/destinations/:id/photos` conserva acceso solo para administradores. Al configurar `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` en el backend, las nuevas cargas se guardan en Cloudinary y MongoDB conserva la URL segura; la API mantiene la misma respuesta. Sin esas variables completas se conserva el almacenamiento local existente (`PHOTO_UPLOAD_DIR` y, como respaldo, el directorio temporal), que puede perder archivos en Render Free. Las fotos ya cargadas localmente no se migran automáticamente.
- Para desplegar el sitio y la API en el mismo Render Web Service:
  - Dejar **Root Directory** vacío (raíz del repositorio).
  - Usar como **Build Command**: `cd mobile && npm ci && npx expo export -p web && cd ../backend && npm ci`.
  - Usar como **Start Command**: `cd backend && npm start`.
  - Configurar `MONGO_URI`, `JWT_SECRET` y `EXPO_PUBLIC_API_URL=https://turismoapp-ev2s.onrender.com/api` en **Environment**. Expo incorpora la URL al sitio durante el build.
  - Para conservar nuevas fotos sin un Persistent Disk, configurar `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` en **Environment** del backend. Mantener el secreto solo en Render y en el `.env` local ignorado por Git; no ponerlo en variables `EXPO_PUBLIC_*` ni compartirlo en capturas. Cloudinary aplica límites de uso según el plan, y las URL de imágenes pegadas en vez de subidas siguen dependiendo del sitio de origen.
  - Alternativamente, adjuntar un **Persistent Disk** montado en `/var/data` y configurar `PHOTO_UPLOAD_DIR=/var/data/uploads`. Sin Cloudinary ni disco, el servidor usa almacenamiento temporal.

  Express publica `mobile/dist`, la API `/api` y las imágenes `/uploads` bajo el mismo dominio. En desarrollo local, `PHOTO_UPLOAD_DIR` puede apuntar a `backend/uploads`.
- Al iniciar sesión como admin, la app muestra un panel exclusivo con una pantalla dedicada para cada área. La ubicación de destinos se selecciona tocando el mapa, y las opciones de los formularios se eligen desde listas legibles.
- `POST /api/auth/register` acepta además `rol` (`usuario` o `guia`; `admin` solo se asigna en Atlas) y `preferencias`.
- Nuevo recurso `/support_tickets` (privado): `asunto`, `mensaje` obligatorios; `estado` y `respuesta` solo los cambia un admin.
- Recursos añadidos: `/events`, `/tour_services`, `/notifications` y `/saved_places`. Los tours pertenecen a una cuenta con rol `guia`; los lugares guardados mantienen sincronizado `users.favoritos` para compatibilidad con clientes anteriores.
- Tras cambiar rutas del backend, hay que desplegar la versión actualizada del servicio de Render. El `404 Cannot GET /api/events` indica que el servidor publicado todavía no incluye esas rutas; crear las colecciones en Atlas por sí solo no las habilita. Reconstruir también el frontend Expo para publicar los cambios de la app.
- **Publicaciones y reseñas** incluyen `autorNombre` (y cada respuesta del foro también).
- `GET /reviews?destinoId=<id>` filtra reseñas de un destino.
- Al crear, editar o borrar una reseña se recalculan solos `promedioCalificacion` y `cantidadCalificaciones` del destino.
- Si el validador `$jsonSchema` de Atlas rechaza un documento, la API responde `400` con el detalle (antes era `500`).

### Búsqueda de destinos

| Parámetro | Ejemplo | Qué hace |
| --- | --- | --- |
| `q` | `?q=playa` | Busca en nombre, ciudad y descripción |
| `ciudad` | `?ciudad=libertad` | Ciudad (sin importar mayúsculas) |
| `tipoViaje` | `?tipoViaje=Aventura,Relax` | Cualquiera de esos tipos |
| `intereses` | `?intereses=Playas` | Cualquiera de esos intereses |
| `presupuesto` | `?presupuesto=Económico` | `Económico`, `Moderado` o `Lujo` |
| `minCalificacion` | `?minCalificacion=4` | Calificación mínima |
| `lat`, `lng`, `km` | `?lat=13.69&lng=-89.19&km=30` | Solo destinos a ≤ `km` (50 por defecto), ordenados por cercanía, con `distanciaKm` |

Se pueden combinar: `/destinations?tipoViaje=Aventura&minCalificacion=4&lat=13.69&lng=-89.19&km=40`.

### Campos nuevos (opcionales) en `destinations`

```json
"presupuesto": "Económico",
"alojamientos": [{ "nombre": "Hostal Sunset", "precio": 25 }],
"actividades":  [{ "nombre": "Clase de surf", "precio": 30 }]
```

Sin estos campos la app muestra "Sin dato" en presupuesto y "Aún no hay alojamientos/actividades registrados". Si la colección tiene validador `$jsonSchema` con `additionalProperties: false`, hay que agregarlos ahí (Vladimir).

## Datos de destinos

`npm run seed -- --dry` muestra qué haría; `npm run seed` completa/crea 13 destinos de El Salvador (no borra ni pisa datos existentes).

## Prueba automática del CRUD

Con el servidor corriendo (`npm start`) en otra terminal:

```sh
npm test
```

Crea usuarios y datos de prueba, prueba crear/ver/editar/borrar de los 5 recursos, permisos, filtros y cercanía, y al final **borra todo lo que creó**. Debe terminar en `61 OK, 0 fallos`.

## Campos obligatorios

- `forum_posts`: `titulo`, `contenido`, `categoria` (`Consejos`, `Preguntas`, `Experiencias` o `Recomendaciones`). `respuestas` es opcional.
- `bookings`: `tipo` (`Alojamiento`, `Actividad`, `Tour` o `Transporte`), `titulo`, `fechaInicio`, `precioTotal` y `estado` (`Pendiente`, `Confirmado` o `Cancelado`). `destinoId` y `fechaFin` son opcionales.
- `itineraries`: `titulo`, `fechaInicio` y `fechaFin`. `dias` y `descripcion` son opcionales.
- `reviews`: `destinoId`, `calificacion` (entero de 1 a 5), `tipoViajero` y `tipoPresupuesto`. La temporada, comentario, pros, contras y fotos son opcionales.
- `destinations`: `nombre`, `pais` (`El Salvador`), `ciudad`, `tipoViaje`, `ubicacion` GeoJSON y `promedioCalificacion` (0 a 5). Coordenadas en orden `[longitud, latitud]`.

Ejemplo de creación de publicación:

```sh
curl -X POST http://<IP-DE-LA-PC>:5000/api/forum_posts \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"titulo":"Consejo de viaje","contenido":"Visita temprano","categoria":"Consejos"}'
```

Las respuestas usan JSON. Una validación devuelve `400` con `details`; un registro ajeno o inexistente devuelve `404`.