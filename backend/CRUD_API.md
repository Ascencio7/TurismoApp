# CRUD de MongoDB

El servidor Express (`npm start`) expone estos recursos bajo `http://<IP-DE-LA-PC>:5000/api`:

| Recurso | Ruta | Lectura | Escritura |
| --- | --- | --- | --- |
| Publicaciones del foro | `/forum_posts` | Pública | Sesión requerida; solo el autor puede editar o borrar |
| Reservas | `/bookings` | Solo registros propios; sesión requerida | Solo registros propios; sesión requerida |
| Itinerarios | `/itineraries` | Solo registros propios; sesión requerida | Solo registros propios; sesión requerida |
| Reseñas | `/reviews` | Pública | Sesión requerida; solo el autor puede editar o borrar |
| Destinos | `/destinations` | Pública | Sesión con rol `admin` o `guia` |

Cada recurso admite `GET /recurso`, `GET /recurso/:id`, `POST /recurso`, `PUT` o `PATCH /recurso/:id` y `DELETE /recurso/:id`. Las listas aceptan `?limit=N` (máximo 100). Las operaciones protegidas reciben `Authorization: Bearer <token>` usando el token de login existente. El servidor obtiene el `usuarioId` del token; no se debe enviar ese campo al crear ni se puede cambiar al actualizar.

Campos obligatorios:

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