import { MockRoutingProvider } from './mock-routing.adapter';
import type { RouteRequest, RouteMatrixRequest } from '../../../src/modules/routing/infrastructure/providers/routing-provider.interface';
import type { Coordinates } from '../../../src/shared/types/coordinates';

describe('MockRoutingProvider', () => {
  const provider = new MockRoutingProvider();

  it('should have name and capabilities', () => {
    expect(provider.name).toBe('mock');
    expect(provider.capabilities.routing).toBe(true);
    expect(provider.capabilities.routeMatrix).toBe(true);
    expect(provider.capabilities.autocomplete).toBe(false);
  });

  it('calculateRoute should return RouteResult with both distances', async () => {
    const req: RouteRequest = {
      origin: { latitude: 4.8, longitude: 7.0 },
      destination: { latitude: 4.85, longitude: 7.05 },
      routingProfile: 'pricing',
    };
    const result = await provider.calculateRoute(req);
    expect(result.provider).toBe('mock');
    expect(result.status).toBe('ok');
    expect(result.distanceMeters).toBe(8400);
    expect(result.straightLineDistanceMeters).toBe(7200);
    expect(result.routingProfile).toBe('pricing');
    expect(result.origin).toEqual(req.origin);
    expect(result.destination).toEqual(req.destination);
  });

  it('calculateRoute should default routingProfile to pricing', async () => {
    const req: RouteRequest = {
      origin: { latitude: 4.8, longitude: 7.0 },
      destination: { latitude: 4.85, longitude: 7.05 },
    };
    const result = await provider.calculateRoute(req);
    expect(result.routingProfile).toBe('pricing');
  });

  it('calculateMatrix should return RouteMatrixResult', async () => {
    const req: RouteMatrixRequest = {
      origins: [{ latitude: 4.8, longitude: 7.0 }],
      destinations: [{ latitude: 4.85, longitude: 7.05 }],
      routingProfile: 'eta',
    };
    const result = await provider.calculateMatrix(req);
    expect(result.results.length).toBe(1);
    expect(result.results[0].route.provider).toBe('mock');
    expect(result.results[0].route.routingProfile).toBe('eta');
    expect(result.results[0].origin).toEqual(req.origins[0]);
    expect(result.results[0].destination).toEqual(req.destinations[0]);
  });
});