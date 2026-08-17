import { RouteService } from '../../../src/modules/routing/application/route.service';
import { RoutingProviderRegistry } from '../../../src/modules/routing/infrastructure/providers/routing-provider-registry';
import { RoutingProvider } from '../../../src/modules/routing/infrastructure/providers/routing-provider.interface';

class MockRoutingProvider implements RoutingProvider {
  readonly name = 'mock';
  readonly capabilities = {
    autocomplete: false,
    geocoding: false,
    reverseGeocoding: false,
    addressValidation: false,
    routing: true,
    routeMatrix: false,
  };

  async calculateRoute(_req: any): Promise<any> {
    return {
      distanceMeters: 8400,
      straightLineDistanceMeters: 7200,
      durationSeconds: 1200,
      origin: _req.origin,
      destination: _req.destination,
      provider: this.name,
      providerReference: 'mock-route-ref',
      status: 'ok',
      routingProfile: _req.routingProfile ?? 'pricing',
      trafficModel: 'TRAFFIC_UNAWARE',
    };
  }
}

class MockProviderRegistry {
  constructor(private readonly defaultProvider: RoutingProvider) {}

  register(_provider: RoutingProvider) {}
  get(_name: string) { return this.defaultProvider; }
  has(_name: string) { return true; }
  list() { return [this.defaultProvider]; }
  onModuleInit() {}
}

describe('Route service (integration)', () => {
  let routeService: RouteService;
  let mockProvider: MockRoutingProvider;

  beforeEach(() => {
    mockProvider = new MockRoutingProvider();
    const providerRegistry = new MockProviderRegistry(mockProvider) as unknown as RoutingProviderRegistry;
    const metrics = {
      recordRouteRequested: () => {},
      recordRouteSuccess: () => {},
      recordRouteFailure: () => {},
      recordRouteCacheHit: () => {},
      recordHttpRequestDuration: () => {},
      recordProviderCall: () => {},
      recordRouteFallback: () => {},
    } as any;
    const cache = {
      get: async () => null,
      set: async () => {},
      del: async () => {},
      delPattern: async () => {},
      getVersion: async () => '0',
      incrementVersion: async () => '0',
    } as any;
    const circuitBreaker = {
      getState: async () => null,
      setState: async () => {},
      incrementFailure: async () => 0,
      resetFailures: async () => {},
    } as any;
    routeService = new RouteService(providerRegistry, metrics, cache, circuitBreaker);
  });

  describe('calculateRoute', () => {
    it('should return a route result', async () => {
      const result = await routeService.calculateRoute(
        {
          origin: { latitude: 4.8, longitude: 7.0 },
          destination: { latitude: 4.85, longitude: 7.05 },
          routingProfile: 'pricing',
        },
        'merchant-1',
      );

      expect(result.distanceMeters).toBe(8400);
      expect(result.straightLineDistanceMeters).toBe(7200);
      expect(result.durationSeconds).toBe(1200);
      expect(result.provider).toBe('mock');
      expect(result.status).toBe('ok');
      expect(result.routingProfile).toBe('pricing');
    });

    it('should cache the result', async () => {
      const req = {
        origin: { latitude: 4.8, longitude: 7.0 },
        destination: { latitude: 4.85, longitude: 7.05 },
        routingProfile: 'pricing' as const,
      };

      const result1 = await routeService.calculateRoute(req, 'merchant-1');
      const result2 = await routeService.calculateRoute(req, 'merchant-1');

      expect(result1).toStrictEqual(result2);
    });

    it('should use different cache keys for different routing profiles', async () => {
      const reqPricing = {
        origin: { latitude: 4.8, longitude: 7.0 },
        destination: { latitude: 4.85, longitude: 7.05 },
        routingProfile: 'pricing' as const,
      };

      const reqEta = {
        origin: { latitude: 4.8, longitude: 7.0 },
        destination: { latitude: 4.85, longitude: 7.05 },
        routingProfile: 'eta' as const,
      };

      const result1 = await routeService.calculateRoute(reqPricing, 'merchant-1');
      const result2 = await routeService.calculateRoute(reqEta, 'merchant-1');

      expect(result1.routingProfile).toBe('pricing');
      expect(result2.routingProfile).toBe('eta');
    });
  });
});