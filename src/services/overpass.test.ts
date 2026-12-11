import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchNearbyPharmacies } from './overpass';

const user = { lat: 60.17, lng: 24.94 };

function mockOnce(body: unknown, ok = true, status = 200) {
  return vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => body,
  } as Response);
}

afterEach(() => vi.restoreAllMocks());

describe('fetchNearbyPharmacies', () => {
  it('normalises elements, sorts by distance and de-dupes', async () => {
    const elements = [
      { type: 'node', id: 2, lat: 60.18, lon: 24.95, tags: { name: 'Far Pharmacy' } },
      { type: 'node', id: 1, lat: 60.171, lon: 24.941, tags: { name: 'Near Pharmacy', 'addr:street': 'Main', 'addr:housenumber': '1' } },
      // duplicate of node 1 as a way at nearly the same coords -> should be dropped
      { type: 'way', id: 9, center: { lat: 60.1711, lon: 24.9411 }, tags: { name: 'Near Pharmacy' } },
    ];
    vi.stubGlobal('fetch', mockOnce({ elements }));
    const result = await fetchNearbyPharmacies(user, 3000);
    expect(result).toHaveLength(2);
    expect(result[0]!.name).toBe('Near Pharmacy');
    expect(result[0]!.address).toBe('Main 1');
    expect(result[0]!.distanceMeters).toBeLessThan(result[1]!.distanceMeters);
  });

  it('races mirrors and returns the first success, ignoring a failing one', async () => {
    const good = { ok: true, status: 200, json: async () => ({ elements: [
      { type: 'node', id: 7, lat: 60.17, lon: 24.94, tags: { name: 'OK Pharmacy' } },
    ] }) } as Response;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 504, json: async () => ({}) } as Response)
      .mockResolvedValueOnce(good)
      .mockResolvedValueOnce({ ok: false, status: 429, json: async () => ({}) } as Response);
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchNearbyPharmacies(user, 1000);
    expect(result).toHaveLength(1);
    expect(result[0]!.name).toBe('OK Pharmacy');
    // All mirrors are raced in parallel.
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('throws when every endpoint fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({}) } as Response));
    await expect(fetchNearbyPharmacies(user, 1000)).rejects.toThrow();
  });
});
