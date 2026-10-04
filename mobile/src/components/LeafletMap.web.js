// Mapa para la versión web: el mismo HTML de Leaflet dentro de un iframe.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { buildMapHtml } from './leafletHtml';

export default function LeafletMap({ points = [], me, route, dest, selection, view = 'all', refitKey, onSelect, onCoordinateSelect }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);
  const pointsKey = points.map((p) => `${p.id}:${p.lat}:${p.lon}`).join('|');
  const html = useMemo(() => buildMapHtml(points, 'web'), [pointsKey]);

  useEffect(() => { setReady(false); }, [html]);

  useEffect(() => {
    const onMessage = (event) => {
      if (!event.data?.turismoMap || event.source !== ref.current?.contentWindow) return;
      if (event.data.mapReady) setReady(true);
      if (event.data.turismoDest) onSelect?.(event.data.turismoDest);
      if (event.data.turismoCoordinates) onCoordinateSelect?.(event.data.turismoCoordinates);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onSelect, onCoordinateSelect]);

  useEffect(() => {
    if (!ready) return;
    ref.current?.contentWindow?.api?.update({ me, route, dest, selection, view, refit: refitKey });
  }, [ready, me, route, dest, selection, view, refitKey]);

  return React.createElement('iframe', {
    ref,
    title: 'Mapa',
    srcDoc: html,
    style: { border: 0, width: '100%', height: '100%', flex: 1, display: 'block' },
  });
}
