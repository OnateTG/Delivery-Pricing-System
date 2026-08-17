import type { RouteResult } from '../../../src/shared/types/route-result';

describe('RouteResult', () => {
  it('should be a valid RouteResult shape', () => {
    const route: RouteResult = {
      distanceMeters: 8400,
      straightLineDistanceMeters: 7200,
      durationSeconds: 1200,
      origin: { latitude: 4.8, longitude: 7.0 },
      destination: { latitude: 4.85, longitude: 7.05 },
      provider: 'google',
      providerReference: 'route-123',
      status: 'ok',
      routingProfile: 'pricing',
    };

    expect(route.distanceMeters).toBe(8400);
    expect(route.routingProfile).toBe('pricing');
    expect(route.straightLineDistanceMeters).toBeLessThan(route.distanceMeters);
  });
});