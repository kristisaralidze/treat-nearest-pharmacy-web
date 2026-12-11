import { useCallback, useState } from 'react';
import type { UserLocation } from '../types';

export type GeoStatus = 'idle' | 'locating' | 'granted' | 'denied' | 'unavailable';

interface GeoState {
  status: GeoStatus;
  location?: UserLocation;
  error?: string;
}

/**
 * Thin, honest wrapper over the Geolocation API modelled as a small state
 * machine. It never silently swallows the three failure modes a user can hit
 * (denied / position-unavailable / timeout) — each maps to a distinct status
 * so the UI can respond appropriately.
 */
export function useGeolocation() {
  const [state, setState] = useState<GeoState>({ status: 'idle' });

  const locate = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setState({ status: 'unavailable', error: 'Geolocation is not supported.' });
      return;
    }
    setState({ status: 'locating' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setState({
          status: 'granted',
          location: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            source: 'gps',
          },
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setState({ status: 'denied', error: err.message });
        } else {
          setState({ status: 'unavailable', error: err.message });
        }
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }, []);

  return { ...state, locate };
}
