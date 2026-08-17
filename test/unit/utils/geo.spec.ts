import { haversineMeters, roundCoordinates } from '../../../src/shared/utils/geo';
import type { Coordinates } from '../../../src/shared/types/coordinates';

describe('geo', () => {
  const a: Coordinates = { latitude: 0, longitude: 0 };
  const b: Coordinates = { latitude: 0, longitude: 1 };

  it('haversineMeters should return ~111,320m for 1 degree longitude at equator', () => {
    const distance = haversineMeters(a, b);
    expect(distance).toBeGreaterThan(111_000);
    expect(distance).toBeLessThan(112_000);
  });

  it('haversineMeters should return 0 for same point', () => {
    expect(haversineMeters(a, a)).toBe(0);
  });

  it('roundCoordinates should round to given precision', () => {
    const rounded = roundCoordinates({ latitude: 4.81234, longitude: 7.05678 }, 2);
    expect(rounded.latitude).toBe(4.81);
    expect(rounded.longitude).toBe(7.06);
  });
});