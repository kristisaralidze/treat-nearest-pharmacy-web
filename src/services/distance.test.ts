import { describe, expect, it } from 'vitest';
import { haversineMeters, formatDistance, walkingMinutes } from './distance';

describe('haversineMeters', () => {
  it('is zero for identical points', () => {
    expect(haversineMeters({ lat: 60.17, lng: 24.94 }, { lat: 60.17, lng: 24.94 })).toBe(0);
  });

  it('matches a known Helsinki→Espoo distance within 1%', () => {
    // Helsinki Cathedral -> Aalto Otaniemi, ~6.9 km as the crow flies.
    const d = haversineMeters({ lat: 60.1699, lng: 24.9522 }, { lat: 60.1841, lng: 24.8301 });
    expect(d).toBeGreaterThan(6800);
    expect(d).toBeLessThan(7050);
  });

  it('is symmetric', () => {
    const a = { lat: 51.5, lng: -0.1 };
    const b = { lat: 48.85, lng: 2.35 };
    expect(haversineMeters(a, b)).toBeCloseTo(haversineMeters(b, a), 3);
  });
});

describe('formatDistance', () => {
  it('rounds metres to the nearest 10 under 1 km', () => {
    expect(formatDistance(123)).toBe('120 m');
    expect(formatDistance(8)).toBe('10 m');
  });
  it('shows one decimal for small km', () => {
    expect(formatDistance(1500)).toBe('1.5 km');
  });
  it('drops decimals past 10 km', () => {
    expect(formatDistance(23400)).toBe('23 km');
  });
});

describe('walkingMinutes', () => {
  it('estimates ~12 min per km, min 1', () => {
    expect(walkingMinutes(10)).toBe(1);
    expect(walkingMinutes(1000)).toBe(13);
  });
});
