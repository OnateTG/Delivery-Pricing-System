import { LocationService } from '../../../src/modules/locations/application/location.service';
import { ProviderRegistry } from '../../../src/modules/locations/infrastructure/providers/provider-registry';
import { LocationProvider } from '../../../src/modules/locations/infrastructure/providers/location-provider.interface';
import { SessionTokenService } from '../../../src/modules/locations/infrastructure/providers/google/session-token.service';

class MockLocationProvider implements LocationProvider {
  readonly name = 'mock';
  readonly capabilities = {
    autocomplete: true,
    geocoding: true,
    reverseGeocoding: true,
    addressValidation: false,
    routing: false,
    routeMatrix: false,
  };

  async search(_input: any): Promise<any> {
    return {
      suggestions: [
        {
          providerReference: 'place-123',
          formattedAddress: '123 Main Street',
          confidence: 'high' as const,
          placeType: 'premise',
        },
      ],
      sessionToken: 'mock-session',
      provider: this.name,
    };
  }

  async resolveSelection(_input: any): Promise<any> {
    return {
      provider: this.name,
      providerReference: 'place-123',
      formattedAddress: '123 Main Street',
      coordinates: { latitude: 4.8, longitude: 7.0 },
      components: {},
      confidence: 'high' as const,
      provenance: 'provider_geocode',
      confirmed: false,
    };
  }

  async geocode(_input: any): Promise<any> {
    return {
      provider: this.name,
      providerReference: 'place-456',
      formattedAddress: '456 Oak Avenue',
      coordinates: { latitude: 4.85, longitude: 7.05 },
      components: {},
      confidence: 'high' as const,
      provenance: 'provider_geocode',
      confirmed: false,
    };
  }

  async reverseGeocode(_coords: any): Promise<any> {
    return {
      provider: this.name,
      providerReference: 'place-789',
      formattedAddress: 'Nearby Address',
      coordinates: _coords,
      components: {},
      confidence: 'high' as const,
      provenance: 'provider_reverse_geocode',
      confirmed: false,
    };
  }

  async validate(_location: any): Promise<any> {
    return { valid: true, confidence: 'high' as const, reason: undefined };
  }
}

class MockProviderRegistry {
  private readonly providers = new Map<string, LocationProvider>();
  constructor(private readonly defaultProvider: LocationProvider) {}

  register(_provider: LocationProvider) {}
  get(_name: string) { return this.defaultProvider; }
  has(_name: string) { return true; }
  list() { return [this.defaultProvider]; }
  onModuleInit() {}
}

class MockSessionTokenService {}

describe('Locations service (integration)', () => {
  let locationService: LocationService;
  let mockProvider: MockLocationProvider;

  beforeAll(() => {
    process.env.GOOGLE_SERVER_KEY = 'test-key';
    process.env.LOCATION_PROVIDER = 'mock';
  });

  afterAll(() => {
    delete process.env.GOOGLE_SERVER_KEY;
    delete process.env.LOCATION_PROVIDER;
  });

  beforeEach(() => {
    mockProvider = new MockLocationProvider();
    const providerRegistry = new MockProviderRegistry(mockProvider) as unknown as ProviderRegistry;
    const sessionTokenService = new MockSessionTokenService() as unknown as SessionTokenService;
    const metrics = {
      recordLocationFunnel: () => {},
      recordProviderCall: () => {},
      recordProviderFallback: () => {},
    } as any;
    const circuitBreaker = {
      getState: async () => null,
      setState: async () => {},
      incrementFailure: async () => 0,
      resetFailures: async () => {},
    } as any;
    locationService = new LocationService(providerRegistry, sessionTokenService, metrics, circuitBreaker);
  });

  describe('search', () => {
    it('should return suggestions from provider', async () => {
      const result = await locationService.search({ query: 'test' });
      expect(result.suggestions).toHaveLength(1);
      expect(result.suggestions[0].providerReference).toBe('place-123');
      expect(result.provider).toBe('mock');
    });
  });

  describe('resolveSelection', () => {
    it('should resolve a place to normalized location', async () => {
      const result = await locationService.resolveSelection({ providerReference: 'place-123' });
      expect(result.provider).toBe('mock');
      expect(result.providerReference).toBe('place-123');
      expect(result.coordinates.latitude).toBeCloseTo(4.8);
      expect(result.confirmed).toBe(false);
      expect(result.provenance).toBe('provider_geocode');
    });
  });

  describe('geocode', () => {
    it('should geocode an address', async () => {
      const result = await locationService.geocode({ query: '456 Oak Avenue' });
      expect(result.provider).toBe('mock');
      expect(result.coordinates.latitude).toBeCloseTo(4.85);
      expect(result.provenance).toBe('provider_geocode');
    });
  });

  describe('reverseGeocode', () => {
    it('should reverse geocode coordinates', async () => {
      const result = await locationService.reverseGeocode({ latitude: 4.8, longitude: 7.0 });
      expect(result.provider).toBe('mock');
      expect(result.provenance).toBe('provider_reverse_geocode');
    });
  });

  describe('validate', () => {
    it('should validate a location', async () => {
      const result = await locationService.validate({
        provider: 'mock',
        providerReference: 'place-123',
        formattedAddress: '123 Main Street',
        coordinates: { latitude: 4.8, longitude: 7.0 },
        confidence: 'high',
        provenance: 'provider_geocode',
        confirmed: false,
        components: {},
      });
      expect(result.valid).toBe(true);
      expect(result.confidence).toBe('high');
    });
  });
});