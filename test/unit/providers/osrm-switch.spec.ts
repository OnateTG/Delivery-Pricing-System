import type { RoutingProvider, RouteRequest, RouteMatrixRequest } from '../../../src/modules/routing/infrastructure/providers/routing-provider.interface';
import { MockRoutingProvider } from './mock-routing.adapter';
import { MockOSRMProvider } from './mock-osrm.adapter';

describe('Routing provider switch: Google vs OSRM', () => {
  let googleProvider: RoutingProvider;
  let osrmProvider: RoutingProvider;

  beforeEach(() => {
    googleProvider = new MockRoutingProvider();
    osrmProvider = new MockOSRMProvider();
  });

  describe('calculateRoute', () => {
    it('should return same shape from both providers', async () => {
      const req: RouteRequest = {
        origin: { latitude: 4.8156, longitude: 7.0498 },
        destination: { latitude: 4.85, longitude: 7.05 },
        routingProfile: 'pricing',
      };

      const googleResult = await googleProvider.calculateRoute(req);
      const osrmResult = await osrmProvider.calculateRoute(req);

      expect(googleResult.provider).toBe('mock');
      expect(osrmResult.provider).toBe('osrm');

      expect(osrmResult).toHaveProperty('distanceMeters');
      expect(osrmResult).toHaveProperty('straightLineDistanceMeters');
      expect(osrmResult).toHaveProperty('durationSeconds');
      expect(osrmResult).toHaveProperty('provider');
      expect(osrmResult).toHaveProperty('providerReference');
      expect(osrmResult).toHaveProperty('status');

      expect(typeof osrmResult.distanceMeters).toBe('number');
      expect(osrmResult.distanceMeters).toBeGreaterThan(0);
      expect(typeof osrmResult.durationSeconds).toBe('number');
      expect(osrmResult.durationSeconds).toBeGreaterThan(0);
    });
  });

  describe('calculateMatrix', () => {
    it('should return same shape from both providers', async () => {
      const req: RouteMatrixRequest = {
        origins: [{ latitude: 4.8156, longitude: 7.0498 }],
        destinations: [{ latitude: 4.85, longitude: 7.05 }],
        routingProfile: 'pricing',
      };

      const googleResult = await (googleProvider as any).calculateMatrix(req);
      const osrmResult = await (osrmProvider as any).calculateMatrix(req);

      expect(googleResult.results.length).toBeGreaterThan(0);
      expect(osrmResult.results.length).toBeGreaterThan(0);

      const googleRoute = googleResult.results[0].route;
      const osrmRoute = osrmResult.results[0].route;

      expect(osrmRoute).toHaveProperty('distanceMeters');
      expect(osrmRoute).toHaveProperty('durationSeconds');
      expect(osrmRoute).toHaveProperty('provider');
      expect(osrmRoute.provider).toBe('osrm');
    });
  });

  describe('capabilities', () => {
    it('should declare compatible capabilities', () => {
      expect(googleProvider.capabilities.routing).toBe(true);
      expect(osrmProvider.capabilities.routing).toBe(true);

      expect(googleProvider.capabilities.routeMatrix).toBe(true);
      expect(osrmProvider.capabilities.routeMatrix).toBe(true);
    });
  });
});