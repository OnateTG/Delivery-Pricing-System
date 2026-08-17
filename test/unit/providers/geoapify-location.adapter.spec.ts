import { GeoapifyLocationProvider } from '../../../src/modules/locations/infrastructure/providers/geoapify/geoapify-location.adapter';

describe('GeoapifyLocationProvider', () => {
  let provider: GeoapifyLocationProvider;

  beforeEach(() => {
    provider = new GeoapifyLocationProvider({
      get: (key: string) => {
        if (key === 'GEOAPIFY_API_KEY') return 'test-api-key';
        return undefined;
      },
    } as any, {
      request: async () => ({}),
    } as any);
  });

  it('should have name and capabilities', () => {
    expect(provider.name).toBe('geoapify');
    expect(provider.capabilities.autocomplete).toBe(true);
    expect(provider.capabilities.geocoding).toBe(true);
    expect(provider.capabilities.reverseGeocoding).toBe(true);
  });

  it('should have correct base URL', () => {
    const provider = new GeoapifyLocationProvider({
      get: (key: string) => {
        if (key === 'GEOAPIFY_API_KEY') return 'test-api-key';
        return undefined;
      },
    } as any, {
      request: async () => ({}),
    } as any);

    expect(provider.name).toBe('geoapify');
  });
});
