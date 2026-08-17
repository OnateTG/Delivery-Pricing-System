import type { Coordinates } from '../../../src/shared/types/coordinates';

describe('Coordinates', () => {
  it('should be a valid Coordinates shape', () => {
    const coords: Coordinates = {
      latitude: 4.8,
      longitude: 7.0,
    };
    expect(coords.latitude).toBeCloseTo(4.8);
    expect(coords.longitude).toBeCloseTo(7.0);
  });
});