import { MockLocationProvider } from './mock-location.adapter';
import type {
  LocationSearchInput,
  LocationSelectionInput,
  GeocodeInput,
} from '../../../src/modules/locations/infrastructure/providers/location-provider.interface';
import type { NormalizedLocation } from '../../../src/shared/types/normalized-location';
import type { Coordinates } from '../../../src/shared/types/coordinates';

describe('MockLocationProvider', () => {
  const provider = new MockLocationProvider();

  it('should have name and capabilities', () => {
    expect(provider.name).toBe('mock');
    expect(provider.capabilities.autocomplete).toBe(true);
    expect(provider.capabilities.geocoding).toBe(true);
    expect(provider.capabilities.routing).toBe(false);
  });

  it('search should return suggestions with providerReference', async () => {
    const input: LocationSearchInput = { query: 'test' };
    const result = await provider.search(input);
    expect(result.suggestions.length).toBeGreaterThan(0);
    expect(result.suggestions[0].providerReference).toBeDefined();
    expect(result.suggestions[0].formattedAddress).toBeDefined();
    expect(result.provider).toBe('mock');
  });

  it('resolveSelection should return NormalizedLocation', async () => {
    const input: LocationSelectionInput = { providerReference: 'ref-1' };
    const result = await provider.resolveSelection(input);
    expect(result.provider).toBe('mock');
    expect(result.coordinates.latitude).toBeCloseTo(4.8);
    expect(result.confirmed).toBe(true);
    expect(result.provenance).toBe('provider_autocomplete');
  });

  it('geocode should return NormalizedLocation', async () => {
    const input: GeocodeInput = { query: '123 Main St' };
    const result = await provider.geocode(input);
    expect(result.provider).toBe('mock');
    expect(result.provenance).toBe('provider_geocode');
  });

  it('reverseGeocode should return NormalizedLocation', async () => {
    const coords: Coordinates = { latitude: 4.8, longitude: 7.0 };
    const result = await provider.reverseGeocode(coords);
    expect(result.provider).toBe('mock');
    expect(result.provenance).toBe('provider_reverse_geocode');
  });

  it('validate should return validation result', async () => {
    const location: NormalizedLocation = {
      provider: 'mock',
      providerReference: 'ref-1',
      formattedAddress: '123 Mock St',
      coordinates: { latitude: 4.8, longitude: 7.0 },
      components: {},
      confidence: 'high',
      provenance: 'provider_autocomplete',
      confirmed: true,
    };
    const result = await provider.validate(location);
    expect(result.valid).toBe(true);
    expect(result.confidence).toBe('high');
  });
});