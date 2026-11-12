import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';

// Importación dinámica solo para Web 
let html2pdf;
if (Platform.OS === 'web') {
  html2pdf = require('html2pdf.js');
}

// Diccionario de nombres legibles para recursos
export const RESOURCE_TITLES = {
  destinations: 'Destinos Turísticos',
  users: 'Usuarios y Cuentas',
  bookings: 'Reservas de Viajes y Actividades',
  itineraries: 'Itinerarios Planificados',
  reviews: 'Reseñas y Calificaciones',
  forum_posts: 'Publicaciones del Foro',
  support_tickets: 'Tickets de Soporte',
  events: 'Eventos Culturales y Turísticos',
  tour_services: 'Servicios de Tours Ofrecidos',
  custom_tour_requests: 'Solicitudes Personalizadas de Tours',
  guide_availability: 'Agenda y Disponibilidad de Guías',
  guide_profiles: 'Perfiles Profesionales de Guías',
  notifications: 'Historial de Notificaciones',
  saved_places: 'Lugares Guardados por Usuarios',
};

// Columnas recomendadas por cada recurso para reportes claros
export const RESOURCE_COLUMNS = {
  destinations: [
    { key: 'nombre', label: 'Nombre' },
    { key: 'ciudad', label: 'Ciudad' },
    { key: 'pais', label: 'País' },
    { key: 'presupuesto', label: 'Presupuesto' },
    { key: 'promedioCalificacion', label: 'Calificación', format: (v) => (v ? `${Number(v).toFixed(1)} ★` : 'N/A') },
    { key: 'tipoViaje', label: 'Tipo de Viaje', format: (v) => (Array.isArray(v) ? v.join(', ') : v || 'N/A') },
  ],
  users: [
    { key: 'nombreCompleto', label: 'Nombre Completo' },
    { key: 'correo', label: 'Correo' },
    { key: 'rol', label: 'Rol', badge: true },
    { key: 'creadoEn', label: 'Fecha Registro', format: formatDate },
  ],
  bookings: [
    { key: 'titulo', label: 'Servicio / Título' },
    { key: 'tipo', label: 'Tipo' },
    { key: 'usuarioNombre', label: 'Viajero' },
    { key: 'destinoNombre', label: 'Destino' },
    { key: 'fechaInicio', label: 'Fecha', format: formatDate },
    { key: 'precioTotal', label: 'Total', format: (v) => (v != null ? `$${Number(v).toFixed(2)}` : '$0.00') },
    { key: 'estado', label: 'Estado', badge: true },
  ],
  itineraries: [
    { key: 'titulo', label: 'Título' },
    { key: 'usuarioNombre', label: 'Viajero' },
    { key: 'fechaInicio', label: 'Inicio', format: formatDate },
    { key: 'fechaFin', label: 'Fin', format: formatDate },
    { key: 'diasCount', label: 'Días', format: (v, r) => (r.dias ? `${r.dias.length} día(s)` : 'N/A') },
  ],
  reviews: [
    { key: 'destinoNombre', label: 'Destino' },
    { key: 'usuarioNombre', label: 'Viajero' },
    { key: 'calificacion', label: 'Calificación', format: (v) => `${v ?? 5} ★` },
    { key: 'comentario', label: 'Comentario' },
    { key: 'tipoPresupuesto', label: 'Presupuesto' },
    { key: 'creadoEn', label: 'Fecha', format: formatDate },
  ],
  forum_posts: [
    { key: 'titulo', label: 'Título' },
    { key: 'usuarioNombre', label: 'Autor' },
    { key: 'categoria', label: 'Categoría', badge: true },
    { key: 'contenido', label: 'Contenido' },
    { key: 'creadoEn', label: 'Fecha', format: formatDate },
  ],
  support_tickets: [
    { key: 'asunto', label: 'Asunto' },
    { key: 'usuarioNombre', label: 'Usuario' },
    { key: 'estado', label: 'Estado', badge: true },
    { key: 'mensaje', label: 'Mensaje' },
    { key: 'respuesta', label: 'Respuesta' },
    { key: 'creadoEn', label: 'Fecha', format: formatDate },
  ],
  events: [
    { key: 'titulo', label: 'Evento' },
    { key: 'destinoNombre', label: 'Destino' },
    { key: 'fechaInicio', label: 'Inicio', format: formatDateTime },
    { key: 'precioEntrada', label: 'Entrada', format: (v, r) => (r.esGratuito ? 'Gratis' : `$${Number(v || 0).toFixed(2)}`) },
    { key: 'estado', label: 'Estado', badge: true },
  ],
  tour_services: [
    { key: 'titulo', label: 'Tour' },
    { key: 'guiaNombre', label: 'Guía', format: (v, r) => v || r.usuarioNombre || r.nombreCompleto || '-' },
    { key: 'guiaCorreo', label: 'Correo Guía', format: (v, r) => v || r.usuarioCorreo || r.correo || '-' },
    { key: 'destinoNombre', label: 'Destino' },
    { key: 'duracionHoras', label: 'Duración', format: (v) => `${v || 1} h` },
    { key: 'precioPorPersona', label: 'Precio/Pers.', format: (v) => `$${Number(v || 0).toFixed(2)}` },
    { key: 'activo', label: 'Disponibilidad', format: (v) => (v ? 'Disponible' : 'Inactivo'), badge: true },
  ],
  custom_tour_requests: [
    { key: 'turistaNombre', label: 'Turista', format: (v, r) => v || r.usuarioNombre || r.nombreCompleto || '-' },
    { key: 'turistaCorreo', label: 'Correo Turista', format: (v, r) => v || r.usuarioCorreo || r.correo || '-' },
    { key: 'destinoNombre', label: 'Destino Solicitado' },
    { key: 'guiaNombre', label: 'Guía Asignado', format: (v, r) => v || r.guiaCorreo || 'Sin asignar' },
    { key: 'fechaPropuesta', label: 'Fecha', format: formatDate },
    { key: 'cantidadPersonas', label: 'Personas', format: (v) => `${v || 1}` },
    { key: 'presupuestoOfrecido', label: 'Presupuesto', format: (v) => `$${Number(v || 0).toFixed(2)}` },
    { key: 'estado', label: 'Estado', badge: true },
  ],
  guide_availability: [
    { key: 'guiaNombre', label: 'Guía', format: (v, r) => v || r.usuarioNombre || r.nombreCompleto || '-' },
    { key: 'guiaCorreo', label: 'Correo Guía', format: (v, r) => v || r.usuarioCorreo || r.correo || '-' },
    { key: 'fecha', label: 'Fecha', format: formatDate },
    { key: 'estado', label: 'Estado', badge: true },
    { key: 'notas', label: 'Notas' },
  ],
  guide_profiles: [
    { key: 'usuarioNombre', label: 'Guía', format: (v, r) => v || r.nombreCompleto || r.guiaNombre || '-' },
    { key: 'usuarioCorreo', label: 'Correo del Guía', format: (v, r) => v || r.correo || r.guiaCorreo || '-' },
    { key: 'licenciaTurismo', label: 'N° Licencia' },
    { key: 'tarifaPorHora', label: 'Tarifa/Hora', format: (v) => `$${Number(v || 0).toFixed(2)}` },
    { key: 'experienciaAnos', label: 'Experiencia', format: (v) => `${v || 0} años` },
    { key: 'idiomas', label: 'Idiomas', format: (v) => Array.isArray(v) ? v.join(', ') : (v || 'Español') },
    { key: 'departamentosCobertura', label: 'Cobertura', format: (v) => Array.isArray(v) ? v.join(', ') : (v || 'Nacional') },
    { key: 'disponible', label: 'Estado', format: (v) => (v ? 'Disponible' : 'No disponible'), badge: true },
  ],
  notifications: [
    { key: 'titulo', label: 'Título' },
    { key: 'usuarioNombre', label: 'Destinatario' },
    { key: 'tipo', label: 'Tipo', badge: true },
    { key: 'mensaje', label: 'Mensaje' },
    { key: 'leido', label: 'Leído', format: (v) => (v ? 'Sí' : 'No') },
  ],
  saved_places: [
    { key: 'usuarioNombre', label: 'Usuario' },
    { key: 'destinoNombre', label: 'Destino Guardado' },
    { key: 'coleccionPersonal', label: 'Colección' },
    { key: 'guardadoEn', label: 'Fecha', format: formatDate },
  ],
};

function formatDate(val) {
  if (!val) return 'N/A';
  try {
    const d = new Date(val);
    if (!Number.isFinite(d.getTime())) return String(val);
    return d.toLocaleDateString('es-SV', { year: 'numeric', month: '2-digit', day: '2-digit' });
  } catch {
    return String(val);
  }
}

function formatDateTime(val) {
  if (!val) return 'N/A';
  try {
    const d = new Date(val);
    if (!Number.isFinite(d.getTime())) return String(val);
    return d.toLocaleDateString('es-SV', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(val);
  }
}

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeCsv(val) {
  if (val == null) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

function getBadgeStyle(text) {
  const t = String(text || '').toLowerCase();
  if (['confirmado', 'disponible', 'aceptado', 'respondido', 'completado', 'admin'].some((w) => t.includes(w))) {
    return 'background:#e6f7ed; color:#137547; border:1px solid #b7ebd0;';
  }
  if (['pendiente', 'en curso', 'en revisión', 'programado', 'moderado', 'guia'].some((w) => t.includes(w))) {
    return 'background:#fef3c7; color:#92400e; border:1px solid #fde68a;';
  }
  if (['cancelado', 'rechazado', 'inactivo', 'bloqueado', 'no disponible'].some((w) => t.includes(w))) {
    return 'background:#fee2e2; color:#991b1b; border:1px solid #fecaca;';
  }
  return 'background:#e5f4f3; color:#005f73; border:1px solid #cae9e7;';
}

/**
 * Genera la plantilla HTML ejecutiva para exportar a PDF o Imprimir
 */
export function buildReportHtml({
  title,
  subtitle = 'Sistema de Información Turística de El Salvador',
  columns,
  rows,
  summaryCards = [],
  generatedBy = 'Explora Admin',
}) {
  const now = new Date();
  const dateStr = now.toLocaleDateString('es-SV', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const timeStr = now.toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' });

  const summaryHtml = summaryCards.length > 0 ? `
    <div class="summary-grid">
      ${summaryCards
        .map(
          (c) => `
        <div class="summary-card">
          <div class="summary-label">${escapeHtml(c.label)}</div>
          <div class="summary-value">${escapeHtml(c.value)}</div>
          ${c.sub ? `<div class="summary-sub">${escapeHtml(c.sub)}</div>` : ''}
        </div>
      `
        )
        .join('')}
    </div>
  ` : '';

  const tableHeaderHtml = columns
    .map((col) => `<th>${escapeHtml(col.label)}</th>`)
    .join('');

  const tableRowsHtml = rows.length > 0
    ? rows
        .map(
          (row, i) => `
      <tr class="${i % 2 === 0 ? 'even' : 'odd'}">
        ${columns
          .map((col) => {
            const rawVal = row[col.key];
            const displayVal = col.format ? col.format(rawVal, row) : (rawVal != null ? String(rawVal) : '-');
            if (col.badge && displayVal !== '-') {
              return `<td><span class="badge" style="${getBadgeStyle(displayVal)}">${escapeHtml(displayVal)}</span></td>`;
            }
            return `<td>${escapeHtml(displayVal)}</td>`;
          })
          .join('')}
      </tr>
    `
        )
        .join('')
    : `<tr><td colspan="${columns.length}" style="text-align:center; padding: 28px; color: #64748b;">No hay registros disponibles para este reporte.</td></tr>`;

  return `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} - Explora</title>
  <style>
    @page {
      size: letter landscape;
      margin: 14mm 12mm 14mm 12mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #1e293b;
      background: #ffffff;
      margin: 0;
      padding: 20px;
      font-size: 11.5px;
      line-height: 1.4;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 3px solid #005F73;
      padding-bottom: 14px;
      margin-bottom: 16px;
    }
    .brand-section {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand-logo {
      background: #005F73;
      color: #ffffff;
      font-weight: 900;
      font-size: 18px;
      padding: 10px 14px;
      border-radius: 10px;
      letter-spacing: 1px;
      display: inline-block;
    }
    .brand-title {
      font-size: 20px;
      font-weight: 800;
      color: #005F73;
      margin: 0;
    }
    .brand-subtitle {
      font-size: 11px;
      color: #64748b;
      margin-top: 2px;
    }
    .meta-box {
      text-align: right;
      font-size: 11px;
      color: #475569;
    }
    .meta-box strong {
      color: #0f172a;
    }
    .report-title-bar {
      background: #f0fdfa;
      border-left: 4px solid #0A9396;
      padding: 10px 14px;
      border-radius: 6px;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .report-title {
      font-size: 15px;
      font-weight: 700;
      color: #005F73;
      margin: 0;
    }
    .report-total {
      font-size: 12px;
      font-weight: 700;
      color: #0A9396;
    }
    .summary-grid {
      display: flex;
      gap: 12px;
      margin-bottom: 16px;
    }
    .summary-card {
      flex: 1;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px 14px;
    }
    .summary-label {
      font-size: 10px;
      text-transform: uppercase;
      font-weight: 700;
      color: #64748b;
      letter-spacing: 0.5px;
    }
    .summary-value {
      font-size: 18px;
      font-weight: 800;
      color: #005F73;
      margin-top: 2px;
    }
    .summary-sub {
      font-size: 10px;
      color: #94a3b8;
      margin-top: 2px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
      font-size: 11px;
    }
    th {
      background: #005F73;
      color: #ffffff;
      font-weight: 700;
      text-align: left;
      padding: 8px 10px;
      border: 1px solid #005F73;
      letter-spacing: 0.3px;
    }
    td {
      padding: 7px 10px;
      border: 1px solid #e2e8f0;
      vertical-align: middle;
    }
    tr.even {
      background: #ffffff;
    }
    tr.odd {
      background: #f8fafc;
    }
    tr:hover {
      background: #f1f5f9;
    }
    .badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 12px;
      font-size: 9.5px;
      font-weight: 700;
      text-transform: capitalize;
    }
    .footer {
      margin-top: 24px;
      border-top: 1px solid #e2e8f0;
      padding-top: 10px;
      display: flex;
      justify-content: space-between;
      color: #94a3b8;
      font-size: 10px;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand-section">
      <div class="brand-logo">EXPLORA</div>
      <div>
        <h1 class="brand-title">Explora El Salvador</h1>
        <div class="brand-subtitle">${escapeHtml(subtitle)}</div>
      </div>
    </div>
    <div class="meta-box">
      <div>Fecha: <strong>${escapeHtml(dateStr)}</strong></div>
      <div>Hora: <strong>${escapeHtml(timeStr)}</strong></div>
      <div>Generado por: <strong>${escapeHtml(generatedBy)}</strong></div>
    </div>
  </div>

  <div class="report-title-bar">
    <div class="report-title">${escapeHtml(title)}</div>
    <div class="report-total">Total: ${rows.length} registros</div>
  </div>

  ${summaryHtml}

  <table>
    <thead>
      <tr>${tableHeaderHtml}</tr>
    </thead>
    <tbody>
      ${tableRowsHtml}
    </tbody>
  </table>

  <div class="footer">
    <div>Explora • Plataforma Digital de Turismo Nacional de El Salvador</div>
    <div>Documento oficial generado digitalmente • Válido para control y auditoría</div>
  </div>
</body>
</html>
`;
}

/**
 * Descarga o comparte el reporte como PDF
 * Web: Usa html2pdf.js para descargar el archivo directamente.
 * Android/iOS: Usa expo-print y expo-sharing.
 */
export async function downloadReportPdf({ html, filename = 'reporte_explora.pdf' }) {
  const cleanName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;

  if (Platform.OS === 'web') {
    try {
      // Crear un contenedor temporal en el DOM para renderizar el HTML
      const element = document.createElement('div');
      element.innerHTML = html;
      
      // Opciones de configuración de html2pdf
      const opt = {
        margin:       [10, 10, 10, 10],
        filename:     cleanName,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2, useCORS: true, letterRendering: true },
        jsPDF:        { unit: 'mm', format: 'letter', orientation: 'landscape' }
      };

      // Generar y descargar el PDF
      await html2pdf().set(opt).from(element).save();
      
      return { success: true, method: 'web_download' };
    } catch (error) {
      console.error('Error generando PDF en Web:', error);
      throw new Error('No se pudo generar el PDF. Asegúrate de tener instalada la librería html2pdf.js');
    }
  }

  // En Android / iOS: Generar archivo PDF físico y compartirlo/guardarlo
  const { base64 } = await Print.printToFileAsync({ html, base64: true });
  if (!base64) {
    throw new Error('No se pudo preparar el archivo PDF para compartir.');
  }
  const directory = FileSystem.cacheDirectory;
  if (!directory) {
    throw new Error('No está disponible la carpeta temporal para guardar el reporte.');
  }
  const uri = `${directory}${cleanName}`;
  await FileSystem.writeAsStringAsync(uri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const isAvailable = await Sharing.isAvailableAsync();

  if (isAvailable) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Descargar ${cleanName}`,
      UTI: 'com.adobe.pdf',
    });
  } else {
    await Print.printAsync({ uri });
  }

  return { success: true, uri };
}

/**
 * Descarga o comparte el reporte como archivo CSV / Excel (.csv con BOM UTF-8)
 * Compatible al 100% con Web, Android y iOS
 */
export async function downloadReportCsv({ columns, rows, filename = 'reporte_explora.csv' }) {
  const cleanName = filename.endsWith('.csv') ? filename : `${filename}.csv`;

  // Encabezados
  const headerLine = columns.map((col) => escapeCsv(col.label)).join(',');

  // Filas
  const dataLines = rows.map((row) =>
    columns
      .map((col) => {
        const rawVal = row[col.key];
        const displayVal = col.format ? col.format(rawVal, row) : (rawVal != null ? String(rawVal) : '');
        return escapeCsv(displayVal);
      })
      .join(',')
  );

  // BOM UTF-8 (\uFEFF) para que Excel reconozca acentos y ñ sin problemas
  const csvContent = '\uFEFF' + [headerLine, ...dataLines].join('\r\n');

  if (Platform.OS === 'web') {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = cleanName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { success: true, method: 'web_download' };
  }

  // En Android / iOS
  const directory = FileSystem.cacheDirectory;
  if (!directory) {
    throw new Error('No está disponible la carpeta temporal para guardar el reporte.');
  }
  const fileUri = `${directory}${cleanName}`;
  await FileSystem.writeAsStringAsync(fileUri, csvContent, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const isAvailable = await Sharing.isAvailableAsync();
  if (isAvailable) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'text/csv',
      dialogTitle: `Descargar ${cleanName}`,
      UTI: 'public.comma-separated-values-text',
    });
  }

  return { success: true, uri: fileUri };
}

/**
 * Función principal para exportar reportes de cualquiera de los 14 recursos
 */
export async function exportResourceData({
  resource,
  records = [],
  adminAccounts = [],
  destinations = [],
  format = 'pdf', // 'pdf' | 'csv'
  userName = 'Administrador',
  filterLabel = '',
}) {
  const resourceTitle = RESOURCE_TITLES[resource] || 'Reporte de Registros';
  const columns = RESOURCE_COLUMNS[resource] || [
    { key: 'titulo', label: 'Título' },
    { key: '_id', label: 'ID' },
    { key: 'creadoEn', label: 'Fecha', format: formatDate },
  ];

  // Mapas para resolver nombres de cuentas y destinos
  const userMap = new Map(adminAccounts.map((a) => [String(a._id), a.nombreCompleto || a.correo]));
  const destMap = new Map(destinations.map((d) => [String(d._id), d.nombre]));

  // Normalizar datos con nombres legibles
  const normalizedRows = records.map((record) => {
    const row = { ...record };
    if (record.usuarioId) {
      row.usuarioNombre = userMap.get(String(record.usuarioId)) || record.usuarioId;
    }
    if (record.guiaUsuarioId) {
      row.guiaNombre = userMap.get(String(record.guiaUsuarioId)) || record.guiaUsuarioId;
    }
    if (record.destinoId) {
      row.destinoNombre = destMap.get(String(record.destinoId)) || record.destinoId;
    }
    return row;
  });

  // Calcular métricas para el resumen ejecutivo
  const summaryCards = [
    { label: 'Total Registros', value: String(records.length), sub: filterLabel ? `Filtro: ${filterLabel}` : 'Todos los registros' },
  ];

  // Si tiene precios (bookings, events, tours, requests)
  if (resource === 'bookings') {
    const totalAmount = records.reduce((acc, r) => acc + (Number(r.precioTotal) || 0), 0);
    const confirmedCount = records.filter((r) => r.estado === 'Confirmado').length;
    summaryCards.push(
      { label: 'Monto Total Facturado', value: `$${totalAmount.toFixed(2)}`, sub: 'Suma de reservas cargadas' },
      { label: 'Reservas Confirmadas', value: String(confirmedCount), sub: `${Math.round((confirmedCount / (records.length || 1)) * 100)}% de efectividad` }
    );
  } else if (resource === 'destinations') {
    const avgRating = records.length > 0
      ? (records.reduce((acc, r) => acc + (Number(r.promedioCalificacion) || 0), 0) / records.length).toFixed(1)
      : '0.0';
    summaryCards.push(
      { label: 'Promedio Calificación', value: `${avgRating} ★`, sub: 'Evaluación de viajeros' }
    );
  } else if (resource === 'users') {
    const admins = records.filter((u) => u.rol === 'admin').length;
    const guias = records.filter((u) => u.rol === 'guia').length;
    const turistas = records.filter((u) => u.rol === 'usuario').length;
    summaryCards.push(
      { label: 'Turistas', value: String(turistas), sub: 'Usuarios estándar' },
      { label: 'Guías', value: String(guias), sub: 'Guías acreditados' },
      { label: 'Administradores', value: String(admins), sub: 'Gestores del sistema' }
    );
  }

  const fileDate = new Date().toISOString().slice(0, 10);
  const baseFilename = `reporte_${resource}_${fileDate}`;

  if (format === 'csv') {
    return await downloadReportCsv({
      columns,
      rows: normalizedRows,
      filename: `${baseFilename}.csv`,
    });
  }

  const html = buildReportHtml({
    title: resourceTitle,
    subtitle: `Reporte de gestión - Explora El Salvador`,
    columns,
    rows: normalizedRows,
    summaryCards,
    generatedBy: userName,
  });

  return await downloadReportPdf({
    html,
    filename: `${baseFilename}.pdf`,
  });
}

async function exportTableReport({ title, subtitle, filename, columns, rows, format = 'pdf', userName }) {
  const reportFilename = `${filename}_${new Date().toISOString().slice(0, 10)}`;
  if (format === 'csv') {
    return downloadReportCsv({ columns, rows, filename: `${reportFilename}.csv` });
  }

  const html = buildReportHtml({
    title,
    subtitle,
    columns,
    rows,
    summaryCards: [{ label: 'Total de registros', value: String(rows.length) }],
    generatedBy: userName,
  });
  return downloadReportPdf({ html, filename: `${reportFilename}.pdf` });
}

/**
 * Reporte para exportar un itinerario completo del viajero
 */
export async function exportItinerariesReport({ itineraries = [], destinations = [], format = 'pdf', userName = 'Viajero' }) {
  const destinationById = new Map(destinations.map((destination) => [String(destination.id || destination._id), destination]));
  const rows = itineraries.map((itinerary) => {
    const days = itinerary.days || itinerary.dias || [];
    const stops = days.flat();
    const route = days
      .map((day, index) => {
        const names = day
          .map((id) => {
            const destination = destinationById.get(String(id));
            return destination ? destination.name || destination.nombre : null;
          })
          .filter(Boolean);
        return names.length ? `Día ${index + 1}: ${names.join(' → ')}` : null;
      })
      .filter(Boolean)
      .join(' | ');
    return {
      nombre: itinerary.name || itinerary.titulo || 'Mi viaje',
      dias: String(days.length),
      destinos: String(stops.length),
      ruta: route || 'Sin destinos agregados',
    };
  });

  return exportTableReport({
    title: 'Mis Itinerarios',
    subtitle: 'Resumen de itinerarios y destinos planificados - Explora',
    filename: 'explora_mis_itinerarios',
    columns: [
      { key: 'nombre', label: 'Itinerario' },
      { key: 'dias', label: 'Días' },
      { key: 'destinos', label: 'Destinos' },
      { key: 'ruta', label: 'Ruta planificada' },
    ],
    rows,
    format,
    userName,
  });
}

export async function exportItineraryReport({ itinerary, destinations = [], format = 'pdf', userName = 'Viajero' }) {
  if (!itinerary) return;
  const destMap = new Map(destinations.map((d) => [String(d.id || d._id), d]));
  const rows = [];
  const days = itinerary.days || itinerary.dias || [];

  days.forEach((dayDestIds, dayIndex) => {
    (dayDestIds || []).forEach((destId, destIndex) => {
      const dest = destMap.get(String(destId));
      rows.push({
        dia: `Día ${dayIndex + 1}`,
        orden: `${destIndex + 1}`,
        destino: dest ? dest.name || dest.nombre : 'Destino no disponible',
        ciudad: dest ? dest.city || dest.ciudad || '-' : '-',
        actividades: dest && dest.activities ? dest.activities.map((a) => a.name || a.nombre).join(', ') : '-',
      });
    });
  });

  const columns = [
    { key: 'dia', label: 'Día' },
    { key: 'orden', label: 'Parada #' },
    { key: 'destino', label: 'Destino / Punto de Interés' },
    { key: 'ciudad', label: 'Ubicación' },
    { key: 'actividades', label: 'Actividades Recomendadas' },
  ];

  const title = `Itinerario: ${itinerary.name || itinerary.titulo || 'Mi Viaje'}`;
  const baseFilename = `itinerario_${(itinerary.name || 'viaje').toLowerCase().replace(/\s+/g, '_')}`;

  if (format === 'csv') {
    return await downloadReportCsv({ columns, rows, filename: `${baseFilename}.csv` });
  }

  const html = buildReportHtml({
    title,
    subtitle: 'Plan de Viaje y Rutas Turísticas - Explora',
    columns,
    rows,
    summaryCards: [
      { label: 'Total de Días', value: `${days.length} día(s)` },
      { label: 'Destinos Programados', value: `${rows.length} parada(s)` },
    ],
    generatedBy: userName,
  });

  return await downloadReportPdf({ html, filename: `${baseFilename}.pdf` });
}

/**
 * Reporte para exportar las reservas del viajero
 */
export async function exportReservationsReport({ reservations = [], destinations = [], format = 'pdf', userName = 'Viajero' }) {
  const destMap = new Map(destinations.map((d) => [String(d.id || d._id), d]));
  const total = reservations.reduce((s, r) => s + (Number(r.price || r.precioTotal) || 0), 0);

  const rows = reservations.map((r) => {
    const dest = destMap.get(String(r.destId || r.destinoId));
    return {
      nombre: r.name || r.titulo || 'Reserva',
      tipo: r.kind || r.tipo || 'Actividad',
      destino: dest ? dest.name || dest.nombre : '-',
      precio: `$${Number(r.price || r.precioTotal || 0).toFixed(2)}`,
    };
  });

  const columns = [
    { key: 'nombre', label: 'Servicio / Reserva' },
    { key: 'tipo', label: 'Tipo' },
    { key: 'destino', label: 'Destino' },
    { key: 'precio', label: 'Precio' },
  ];

  const baseFilename = `mis_reservas_${new Date().toISOString().slice(0, 10)}`;

  if (format === 'csv') {
    return await downloadReportCsv({ columns, rows, filename: `${baseFilename}.csv` });
  }

  const html = buildReportHtml({
    title: 'Mis Reservas de Turismo',
    subtitle: 'Comprobante y Resumen de Reservas - Explora',
    columns,
    rows,
    summaryCards: [
      { label: 'Total Reservas', value: String(reservations.length) },
      { label: 'Monto Total', value: `$${total.toFixed(2)}` },
    ],
    generatedBy: userName,
  });

  return await downloadReportPdf({ html, filename: `${baseFilename}.pdf` });
}

export async function exportGuideToursReport({ tours = [], destinations = [], format = 'pdf', userName = 'Guía' }) {
  const destinationById = new Map(destinations.map((destination) => [String(destination.id || destination._id), destination]));
  const rows = tours.map((tour) => {
    const destination = destinationById.get(String(tour.destId || tour.destinoId));
    return {
      nombre: tour.title || tour.titulo || 'Tour',
      destino: destination ? `${destination.name || destination.nombre} · ${destination.city || destination.ciudad || ''}` : 'Destino no disponible',
      duracion: `${Number(tour.duration || tour.duracionHoras) || 0} h`,
      precio: `$${(Number(tour.price ?? tour.precioPorPersona) || 0).toFixed(2)}`,
      estado: (tour.active ?? tour.activo) ? 'Activo' : 'Inactivo',
    };
  });

  return exportTableReport({
    title: 'Mis Tours Publicados',
    subtitle: 'Reporte profesional de servicios turísticos - Explora',
    filename: 'explora_guia_tours',
    columns: [
      { key: 'nombre', label: 'Tour' },
      { key: 'destino', label: 'Destino' },
      { key: 'duracion', label: 'Duración' },
      { key: 'precio', label: 'Precio por persona' },
      { key: 'estado', label: 'Estado' },
    ],
    rows,
    format,
    userName,
  });
}

export async function exportGuideRequestsReport({ requests = [], format = 'pdf', userName = 'Guía' }) {
  const rows = requests.map((request) => ({
    cliente: request.touristName || 'Turista',
    destino: [request.destName, request.destCity].filter(Boolean).join(' · ') || 'A convenir',
    fecha: request.proposedDate ? formatDate(request.proposedDate) : 'A convenir',
    personas: String(Number(request.peopleCount) || 1),
    presupuesto: `$${(Number(request.offeredBudget) || 0).toFixed(2)}`,
    estado: request.status || 'Pendiente',
    detalles: request.requirements || '-',
  }));

  return exportTableReport({
    title: 'Solicitudes de Tours Recibidas',
    subtitle: 'Seguimiento de solicitudes de clientes - Explora',
    filename: 'explora_guia_solicitudes',
    columns: [
      { key: 'cliente', label: 'Cliente' },
      { key: 'destino', label: 'Destino' },
      { key: 'fecha', label: 'Fecha propuesta' },
      { key: 'personas', label: 'Personas' },
      { key: 'presupuesto', label: 'Presupuesto' },
      { key: 'estado', label: 'Estado' },
      { key: 'detalles', label: 'Detalles' },
    ],
    rows,
    format,
    userName,
  });
}

export async function exportGuideAvailabilityReport({ availability = [], format = 'pdf', userName = 'Guía' }) {
  const rows = availability.map((item) => ({
    fecha: formatDate(item.date || item.fecha),
    estado: item.status || item.estado || 'Disponible',
    notas: item.notes || item.notas || '-',
  }));

  return exportTableReport({
    title: 'Mi Agenda de Guía',
    subtitle: 'Reporte de disponibilidad y fechas reservadas - Explora',
    filename: 'explora_guia_agenda',
    columns: [
      { key: 'fecha', label: 'Fecha' },
      { key: 'estado', label: 'Estado' },
      { key: 'notas', label: 'Notas' },
    ],
    rows,
    format,
    userName,
  });
}