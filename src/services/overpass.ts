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
  if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
  const body = 'data=' + encodeURIComponent(buildQuery(center, radiusMeters));

  // Race all mirrors in parallel and take the first that answers — Overpass
  // instances vary wildly in latency, so this is far faster than trying them
  // one by one. A local controller cancels the losers once we have a winner.
  const local = new AbortController();
  const onAbort = () => local.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  const attempts = ENDPOINTS.map(async (endpoint): Promise<OverpassResponse> => {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: local.signal,
    });
    if (!res.ok) throw new OverpassError(`Overpass ${res.status} @ ${new URL(endpoint).host}`);
    return (await res.json()) as OverpassResponse;
  });

  try {
    const data = await firstSuccess(attempts);
    local.abort(); // cancel slower mirrors
    return normalise(data.elements, center);
  } catch (err) {
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
    throw err instanceof Error ? err : new OverpassError('All Overpass endpoints failed');
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }
}

/** Resolve with the first fulfilled promise; reject only if all reject. */
async function firstSuccess<T>(promises: Promise<T>[]): Promise<T> {
  const errors: unknown[] = [];
  return new Promise<T>((resolve, reject) => {
    let remaining = promises.length;
    for (const p of promises) {
      p.then(resolve, (e) => {
        errors.push(e);
        if (--remaining === 0) {
          reject(errors.find((x) => x instanceof OverpassError) ?? errors[0] ?? new OverpassError('failed'));
        }
      });
    }
  });
}

function normalise(elements: OverpassElement[], center: LatLng): Pharmacy[] {
  return elements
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
}
