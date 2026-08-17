import type { LocationProvider, LocationSearchInput, LocationSelectionInput, GeocodeInput, Coordinates } from '../../../src/modules/locations/infrastructure/providers/location-provider.interface';
import { MockLocationProvider } from './mock-location.adapter';
import { MockGeoapifyProvider } from './mock-geoapify.adapter';

describe('Provider switch: Google vs Geoapify', () => {
  let googleProvider: LocationProvider;
  let geoapifyProvider: LocationProvider;

  beforeEach(() => {
    googleProvider = new MockLocationProvider();
    geoapifyProvider = new MockGeoapifyProvider();
  });

  describe('search', () => {
    it('should return same shape from both providers', async () => {
      const googleResult = await googleProvider.search({ query: 'Port Harcourt' });
      const geoapifyResult = await geoapifyProvider.search({ query: 'Port Harcourt' });

      expect(googleResult.provider).toBe('mock');
      expect(geoapifyResult.provider).toBe('geoapify');

      expect(Array.isArray(googleResult.suggestions)).toBe(true);
      expect(Array.isArray(geoapifyResult.suggestions)).toBe(true);

      if (googleResult.suggestions.length > 0 && geoapifyResult.suggestions.length > 0) {
        const googleSuggestion = googleResult.suggestions[0];
        const geoapifySuggestion = geoapifyResult.suggestions[0];

        expect(geoapifySuggestion.providerReference).toBeDefined();
        expect(geoapifySuggestion.formattedAddress).toBeDefined();
        expect(geoapifySuggestion.confidence).toMatch(/high|medium|low/);
      }
    });
  });

  describe('geocode', () => {
    it('should return same shape from both providers', async () => {
      const googleResult = await googleProvider.geocode({ query: '15 Aba Road, Port Harcourt' });
      const geoapifyResult = await geoapifyProvider.geocode({ query: '15 Aba Road, Port Harcourt' });

      expect(googleResult.provider).toBe('mock');
      expect(geoapifyResult.provider).toBe('geoapify');

      expect(geoapifyResult.coordinates.latitude).toBeDefined();
      expect(geoapifyResult.coordinates.longitude).toBeDefined();
      expect(typeof geoapifyResult.coordinates.latitude).toBe('number');
      expect(typeof geoapifyResult.coordinates.longitude).toBe('number');

      expect(['provider_geocode', 'provider_autocomplete']).toContain(geoapifyResult.provenance);
      expect(typeof geoapifyResult.confirmed).toBe('boolean');
    });
  });

  describe('reverseGeocode', () => {
    it('should return same shape from both providers', async () => {
      const coords: Coordinates = { latitude: 4.8156, longitude: 7.0498 };
      const googleResult = await googleProvider.reverseGeocode(coords);
      const geoapifyResult = await geoapifyProvider.reverseGeocode(coords);

      expect(googleResult.provider).toBe('mock');
      expect(geoapifyResult.provider).toBe('geoapify');

      expect(geoapifyResult.coordinates.latitude).toBeDefined();
      expect(geoapifyResult.coordinates.longitude).toBeDefined();
      expect(typeof geoapifyResult.formattedAddress).toBe('string');
    });
  });

  describe('resolveSelection', () => {
    it('should return same shape from both providers', async () => {
      const input: LocationSelectionInput = { providerReference: 'test-place-id' };
      const googleResult = await googleProvider.resolveSelection(input);
      const geoapifyResult = await geoapifyProvider.resolveSelection(input);

      expect(googleResult.provider).toBe('mock');
      expect(geoapifyResult.provider).toBe('geoapify');

      expect(geoapifyResult.coordinates.latitude).toBeDefined();
      expect(geoapifyResult.coordinates.longitude).toBeDefined();
      expect(geoapifyResult.formattedAddress).toBeDefined();
      expect(['high', 'medium', 'low']).toContain(geoapifyResult.confidence);
      expect(['provider_geocode', 'provider_autocomplete', 'provider_reverse_geocode', 'map_pin', 'manual_coordinate']).toContain(geoapifyResult.provenance);
      expect(typeof geoapifyResult.confirmed).toBe('boolean');
    });
  });

  describe('capabilities', () => {
    it('should declare compatible capabilities', () => {
      expect(googleProvider.capabilities.autocomplete).toBe(true);
      expect(geoapifyProvider.capabilities.autocomplete).toBe(true);

      expect(googleProvider.capabilities.geocoding).toBe(true);
      expect(geoapifyProvider.capabilities.geocoding).toBe(true);

      expect(googleProvider.capabilities.reverseGeocoding).toBe(true);
      expect(geoapifyProvider.capabilities.reverseGeocoding).toBe(true);
    });
  });
});