import type { LatLng } from '../types';

/**
 * Forward and reverse geocoding via OpenStreetMap Nominatim.
 * Used for the "search by place name / postcode" path and to label the
 * user's position after a GPS fix. Nominatim asks callers to identify
 * themselves; Referer from the browser fulfils that in production.
 */

const BASE = 'https://nominatim.openstreetmap.org';

export interface Place {
  label: string;
  location: LatLng;
}

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
}

export async function geocode(query: string, signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `${BASE}/search?format=jsonv2&limit=5&addressdetails=0&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' }, signal });
  if (!res.ok) throw new Error(`Geocoding failed (${res.status})`);
  const data = (await res.json()) as NominatimResult[];
  return data.map((r) => ({
    label: r.display_name,
    location: { lat: Number(r.lat), lng: Number(r.lon) },
  }));
}

export async function reverseGeocode(loc: LatLng, signal?: AbortSignal): Promise<string | null> {
  const url = `${BASE}/reverse?format=jsonv2&zoom=14&lat=${loc.lat}&lon=${loc.lng}`;
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, signal });
    if (!res.ok) return null;
    const data = (await res.json()) as { display_name?: string };
    return data.display_name ?? null;
  } catch {
    return null;
  }
}
