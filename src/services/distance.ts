import type { LatLng } from '../types';

const EARTH_RADIUS_M = 6_371_000;
const toRad = (deg: number): number => (deg * Math.PI) / 180;

/**
 * Great-circle distance between two coordinates, in metres (haversine).
 * Accurate to well within 0.5% at city scale, which is all we need for
 * ranking nearby pharmacies.
 */
export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Format a metre distance for display, locale-aware and compact. */
export function formatDistance(meters: number, locale = 'en'): string {
  if (!Number.isFinite(meters)) return '';
  if (meters < 1000) {
    return `${Math.round(meters / 10) * 10} m`;
  }
  const km = meters / 1000;
  const n = new Intl.NumberFormat(locale, {
    minimumFractionDigits: km < 10 ? 1 : 0,
    maximumFractionDigits: km < 10 ? 1 : 0,
  }).format(km);
  return `${n} km`;
}

/**
 * Rough walking time estimate at 1.35 m/s (~4.9 km/h), rounded up to the
 * nearest minute. Deliberately a heuristic — we never claim it's a routed time.
 */
export function walkingMinutes(meters: number): number {
  return Math.max(1, Math.ceil(meters / 1.35 / 60));
}
