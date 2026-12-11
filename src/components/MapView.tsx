import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Pharmacy, UserLocation } from '../types';

interface Props {
  user: UserLocation | null;
  pharmacies: Pharmacy[];
  activeId?: string;
  onSelect: (p: Pharmacy) => void;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Inline SVG markers so the app needs no external image assets (and they
// recolour for the active pharmacy without a second network request).
function pharmacyIcon(active: boolean): L.DivIcon {
  const fill = active ? '#b3261e' : '#1f5f4a';
  return L.divIcon({
    className: 'pin',
    html: `<svg width="30" height="40" viewBox="0 0 30 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M15 0C6.7 0 0 6.7 0 15c0 10 15 25 15 25s15-15 15-25C30 6.7 23.3 0 15 0z" fill="${fill}"/>
      <circle cx="15" cy="15" r="9" fill="#fff"/>
      <path d="M15 9v12M9 15h12" stroke="${fill}" stroke-width="3.2" stroke-linecap="round"/>
    </svg>`,
    iconSize: [30, 40],
    iconAnchor: [15, 40],
    popupAnchor: [0, -38],
  });
}

const userIcon = L.divIcon({
  className: 'pin pin--user',
  html: `<span class="pin__pulse" aria-hidden="true"></span>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

export function MapView({ user, pharmacies, activeId, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const userLayerRef = useRef<L.LayerGroup | null>(null);

  // Initialise the map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: true,
      // Respect reduced-motion for pan/zoom animations.
      zoomAnimation: !prefersReducedMotion(),
    }).setView([60.1699, 24.9384], 12); // Helsinki as a neutral default view
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors',
    }).addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Draw/refresh the user position + accuracy circle.
  useEffect(() => {
    const layer = userLayerRef.current;
    if (!layer || !user) return;
    layer.clearLayers();
    L.marker([user.lat, user.lng], { icon: userIcon, keyboard: false, interactive: false }).addTo(layer);
    if (user.accuracy && user.accuracy < 2000) {
      L.circle([user.lat, user.lng], {
        radius: user.accuracy,
        color: '#1f5f4a',
        weight: 1,
        fillColor: '#1f5f4a',
        fillOpacity: 0.08,
      }).addTo(layer);
    }
  }, [user]);

  // Reconcile pharmacy markers with the current result set.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const existing = markersRef.current;
    const nextIds = new Set(pharmacies.map((p) => p.id));

    for (const [id, marker] of existing) {
      if (!nextIds.has(id)) {
        marker.remove();
        existing.delete(id);
      }
    }
    for (const p of pharmacies) {
      let marker = existing.get(p.id);
      if (!marker) {
        marker = L.marker([p.location.lat, p.location.lng], {
          icon: pharmacyIcon(p.id === activeId),
          title: p.name,
          alt: p.name,
          riseOnHover: true,
        }).addTo(map);
        marker.on('click', () => onSelect(p));
        marker.bindPopup(`<strong>${escapeHtml(p.name)}</strong>${p.address ? `<br>${escapeHtml(p.address)}` : ''}`);
        existing.set(p.id, marker);
      } else {
        marker.setIcon(pharmacyIcon(p.id === activeId));
      }
    }

    // Fit the map to user + results on a fresh result set.
    const points: L.LatLngExpression[] = pharmacies.map((p) => [p.location.lat, p.location.lng]);
    if (user) points.push([user.lat, user.lng]);
    if (points.length === 1) {
      map.setView(points[0]!, 15, { animate: false });
    } else if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points).pad(0.15), { animate: false });
    }
  }, [pharmacies, user, activeId, onSelect]);

  // Fly to the active pharmacy when selected from the list.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !activeId) return;
    const p = pharmacies.find((x) => x.id === activeId);
    if (!p) return;
    const animate = !prefersReducedMotion();
    map.setView([p.location.lat, p.location.lng], Math.max(map.getZoom(), 16), { animate });
    markersRef.current.get(activeId)?.openPopup();
  }, [activeId, pharmacies]);

  return <div ref={containerRef} className="map" role="application" aria-label="Map of nearby pharmacies" />;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );
}
