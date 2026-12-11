/** A geographic coordinate (WGS84). */
export interface LatLng {
  lat: number;
  lng: number;
}

/** Where the user's location came from — affects how we message accuracy. */
export type LocationSource = 'gps' | 'search' | 'manual';

export interface UserLocation extends LatLng {
  source: LocationSource;
  /** Accuracy radius in metres, when known (GPS only). */
  accuracy?: number;
  label?: string;
}

/** Normalised pharmacy, independent of the OpenStreetMap payload shape. */
export interface Pharmacy {
  id: string;
  name: string;
  location: LatLng;
  /** Straight-line distance from the user, in metres. Filled in after a query. */
  distanceMeters: number;
  address?: string;
  phone?: string;
  website?: string;
  openingHoursRaw?: string;
  /** True when the pharmacy is tagged as a 24h / on-call dispensary. */
  dispensing?: boolean;
  wheelchair?: 'yes' | 'limited' | 'no';
}

export type OpenState = 'open' | 'closed' | 'unknown';

export interface OpeningStatus {
  state: OpenState;
  /** Minutes until the next open/close transition, when computable. */
  minutesUntilChange?: number;
  /** Human-friendly note, e.g. "Open until 20:00" or "Opens Mon 08:00". */
  note?: string;
}
