import { LocationIQLocationProvider } from '../../../src/modules/locations/infrastructure/providers/locationiq/locationiq-location.adapter';

describe('LocationIQLocationProvider', () => {
  let provider: LocationIQLocationProvider;

  beforeEach(() => {
    provider = new LocationIQLocationProvider({
      get: (key: string) => {
        if (key === 'LOCATIONIQ_API_KEY') return 'test-api-key';
        return undefined;
      },
    } as any, {
      request: async () => ({}),
    } as any);
  });

  it('should have name and capabilities', () => {
    expect(provider.name).toBe('locationiq');
    expect(provider.capabilities.autocomplete).toBe(true);
    expect(provider.capabilities.geocoding).toBe(true);
    expect(provider.capabilities.reverseGeocoding).toBe(true);
  });
});