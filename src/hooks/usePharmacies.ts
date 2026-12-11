import { useCallback, useEffect, useRef, useState } from 'react';
import type { LatLng, Pharmacy } from '../types';
import { fetchNearbyPharmacies } from '../services/overpass';

export type QueryStatus = 'idle' | 'loading' | 'success' | 'error';

interface Result {
  status: QueryStatus;
  pharmacies: Pharmacy[];
  radiusMeters: number;
  error?: string;
  search: (center: LatLng, radiusMeters?: number) => void;
  widen: () => void;
}

const DEFAULT_RADIUS = 2_000;
const MAX_RADIUS = 20_000;

/**
 * Owns the pharmacy query lifecycle: cancels superseded requests, auto-widens
 * the radius once when a search comes back empty, and surfaces a clean status.
 */
export function usePharmacies(): Result {
  const [status, setStatus] = useState<QueryStatus>('idle');
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [error, setError] = useState<string>();
  const [radiusMeters, setRadius] = useState(DEFAULT_RADIUS);

  const lastCenter = useRef<LatLng | null>(null);
  const controller = useRef<AbortController | null>(null);
  const autoWidened = useRef(false);

  const run = useCallback((center: LatLng, radius: number) => {
    controller.current?.abort();
    const ac = new AbortController();
    controller.current = ac;
    lastCenter.current = center;
    setStatus('loading');
    setError(undefined);
    setRadius(radius);

    fetchNearbyPharmacies(center, radius, ac.signal)
      .then((found) => {
        if (ac.signal.aborted) return;
        if (found.length === 0 && !autoWidened.current && radius < MAX_RADIUS) {
          autoWidened.current = true;
          run(center, Math.min(radius * 3, MAX_RADIUS));
          return;
        }
        setPharmacies(found);
        setStatus('success');
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unknown error');
        setStatus('error');
      });
  }, []);

  const search = useCallback(
    (center: LatLng, radius: number = DEFAULT_RADIUS) => {
      autoWidened.current = false;
      run(center, radius);
    },
    [run],
  );

  const widen = useCallback(() => {
    if (lastCenter.current) run(lastCenter.current, Math.min(radiusMeters * 2, MAX_RADIUS));
  }, [radiusMeters, run]);

  useEffect(() => () => controller.current?.abort(), []);

  return { status, pharmacies, radiusMeters, error, search, widen };
}
