import type { LatLng, Pharmacy } from '../types';
import { haversineMeters } from './distance';

/**
 * Live pharmacy data from OpenStreetMap via the Overpass API.
 *
 * Design notes:
 *  - We query several mirrors and race to the first that answers, because any
 *    single Overpass instance can be slow or rate-limited.
 *  - We ask for nodes, ways and relations tagged `amenity=pharmacy` within a
 *    radius, then normalise them to a flat `Pharmacy` shape so the UI never
 *    sees Overpass's element structure.
 *  - Callers pass an AbortSignal so a superseded search is cancelled.
 */

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements: OverpassElement[];
}

function buildQuery(center: LatLng, radiusMeters: number): string {
  const r = Math.round(radiusMeters);
  const { lat, lng } = center;
  return `[out:json][timeout:25];
(
  node["amenity"="pharmacy"](around:${r},${lat},${lng});
  way["amenity"="pharmacy"](around:${r},${lat},${lng});
  relation["amenity"="pharmacy"](around:${r},${lat},${lng});
);
out center tags;`;
}

function toPharmacy(el: OverpassElement, user: LatLng): Pharmacy | null {
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  if (lat === undefined || lon === undefined) return null;
  const tags = el.tags ?? {};
  const location = { lat, lng: lon };

  const addressParts = [
    [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' '),
    tags['addr:postcode'],
    tags['addr:city'],
  ].filter(Boolean);

  const wheelchair = tags['wheelchair'];

  return {
    id: `${el.type}/${el.id}`,
    name: tags['name'] || tags['brand'] || 'Pharmacy',
    location,
    distanceMeters: haversineMeters(user, location),
    address: addressParts.length ? addressParts.join(', ') : undefined,
    phone: tags['phone'] || tags['contact:phone'],
    website: tags['website'] || tags['contact:website'],
    openingHoursRaw: tags['opening_hours'],
    dispensing: tags['dispensing'] === 'yes' || tags['opening_hours'] === '24/7',
    wheelchair:
      wheelchair === 'yes' || wheelchair === 'limited' || wheelchair === 'no'
        ? (wheelchair as Pharmacy['wheelchair'])
        : undefined,
  };
}

export class OverpassError extends Error {}

/** Fetch pharmacies near a point, nearest first. */
export async function fetchNearbyPharmacies(
  center: LatLng,
  radiusMeters: number,
  signal?: AbortSignal,
): Promise<Pharmacy[]> {
  const body = 'data=' + encodeURIComponent(buildQuery(center, radiusMeters));
  let lastError: unknown;

  for (const endpoint of ENDPOINTS) {
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal,
      });
      if (!res.ok) {
        lastError = new OverpassError(`Overpass ${res.status}`);
        continue;
      }
      const data = (await res.json()) as OverpassResponse;
      const pharmacies = data.elements
        .map((el) => toPharmacy(el, center))
        .filter((p): p is Pharmacy => p !== null)
        // Overpass can return the same place as node + way; de-dupe by name+coords.
        .reduce<Pharmacy[]>((acc, p) => {
          const dup = acc.find(
            (q) => q.name === p.name && haversineMeters(q.location, p.location) < 25,
          );
          if (!dup) acc.push(p);
          return acc;
        }, [])
        .sort((a, b) => a.distanceMeters - b.distanceMeters);
      return pharmacies;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      lastError = err;
    }
  }
  throw new OverpassError(
    lastError instanceof Error ? lastError.message : 'All Overpass endpoints failed',
  );
}
