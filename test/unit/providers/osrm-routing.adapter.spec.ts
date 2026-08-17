import nock from 'nock';
import { OSRMRoutingProvider } from '../../../src/modules/routing/infrastructure/providers/osrm/osrm-routing.adapter';

describe('OSRMRoutingProvider', () => {
  let provider: OSRMRoutingProvider;

  beforeEach(() => {
    provider = new OSRMRoutingProvider({
      request: async (config: any) => {
        const url = typeof config === 'string' ? config : config.url;
        if (url.includes('/route/')) {
          return {
            routes: [
              {
                distance: 8500,
                duration: 1200,
                geometry: {
                  coordinates: [[7.0498, 4.8156], [7.05, 4.85]],
                },
              },
            ],
          };
        }
        return {};
      },
    } as any);
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('should have name and capabilities', () => {
    expect(provider.name).toBe('osrm');
    expect(provider.capabilities.routing).toBe(true);
    expect(provider.capabilities.routeMatrix).toBe(true);
  });

  it('should calculate a route', async () => {
    const result = await provider.calculateRoute({
      origin: { latitude: 4.8156, longitude: 7.0498 },
      destination: { latitude: 4.85, longitude: 7.05 },
      routingProfile: 'pricing',
    });

    expect(result.provider).toBe('osrm');
    expect(result.distanceMeters).toBeGreaterThan(0);
    expect(result.durationSeconds).toBeGreaterThan(0);
    expect(result.status).toBe('ok');
  });

  it('should return route result with required fields', async () => {
    const result = await provider.calculateRoute({
      origin: { latitude: 4.8156, longitude: 7.0498 },
      destination: { latitude: 4.85, longitude: 7.05 },
      routingProfile: 'pricing',
    });

    expect(result).toHaveProperty('provider');
    expect(result).toHaveProperty('providerReference');
    expect(result).toHaveProperty('distanceMeters');
    expect(result).toHaveProperty('straightLineDistanceMeters');
    expect(result).toHaveProperty('durationSeconds');
    expect(result).toHaveProperty('status');
  });
});
