import { describe, expect, it } from 'vitest';
import { openingStatus, parseOpeningHours } from './openingHours';

// Wednesday 2026-01-07 14:00 local for deterministic checks.
const wed1400 = new Date(2026, 0, 7, 14, 0);
const wed2200 = new Date(2026, 0, 7, 22, 0);
const sun1000 = new Date(2026, 0, 11, 10, 0);

describe('parseOpeningHours', () => {
  it('expands 24/7 to every day', () => {
    const iv = parseOpeningHours('24/7');
    expect(iv).toHaveLength(7);
    expect(iv?.every((i) => i.start === 0 && i.end === 1440)).toBe(true);
  });
  it('returns null for unparseable input', () => {
    expect(parseOpeningHours('by appointment')).toBeNull();
    expect(parseOpeningHours('sunrise-sunset')).toBeNull();
  });
});

describe('openingStatus', () => {
  it('reports open inside a weekday span', () => {
    const s = openingStatus('Mo-Fr 08:00-20:00', wed1400);
    expect(s.state).toBe('open');
    expect(s.note).toBe('closes 20:00');
    expect(s.minutesUntilChange).toBe(360);
  });

  it('reports closed outside the span and finds the next opening', () => {
    const s = openingStatus('Mo-Fr 08:00-20:00', wed2200);
    expect(s.state).toBe('closed');
    expect(s.note).toBe('opens 08:00');
  });

  it('handles multi-rule specs with weekend hours', () => {
    const spec = 'Mo-Fr 08:00-20:00; Sa 09:00-18:00; Su off';
    expect(openingStatus(spec, sun1000).state).toBe('closed');
    expect(openingStatus(spec, new Date(2026, 0, 10, 10, 0)).state).toBe('open'); // Saturday
  });

  it('treats 24/7 as always open', () => {
    expect(openingStatus('24/7', sun1000).state).toBe('open');
  });

  it('returns unknown when hours are missing or unparseable', () => {
    expect(openingStatus(undefined, wed1400).state).toBe('unknown');
    expect(openingStatus('whenever', wed1400).state).toBe('unknown');
  });

  it('handles overnight spans crossing midnight', () => {
    // Open 22:00–02:00; at 01:00 Thursday it should still read as open.
    const thu0100 = new Date(2026, 0, 8, 1, 0);
    expect(openingStatus('Mo-Su 22:00-02:00', thu0100).state).toBe('open');
  });
});
