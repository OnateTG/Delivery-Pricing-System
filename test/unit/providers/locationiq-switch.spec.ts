import type { LocationProvider, LocationSearchInput, LocationSelectionInput, GeocodeInput, Coordinates } from '../../../src/modules/locations/infrastructure/providers/location-provider.interface';
import { MockLocationProvider } from './mock-location.adapter';
import { MockGeoapifyProvider } from './mock-geoapify.adapter';
import { MockLocationIQProvider } from './mock-locationiq.adapter';

describe('Provider switch: Google vs Geoapify vs LocationIQ', () => {
  let googleProvider: LocationProvider;
  let geoapifyProvider: LocationProvider;
  let locationIqProvider: LocationProvider;

  beforeEach(() => {
    googleProvider = new MockLocationProvider();
    geoapifyProvider = new MockGeoapifyProvider();
    locationIqProvider = new MockLocationIQProvider();
  });

  describe('search', () => {
    it('should return same shape from all providers', async () => {
      const googleResult = await googleProvider.search({ query: 'Port Harcourt' });
      const geoapifyResult = await geoapifyProvider.search({ query: 'Port Harcourt' });
      const locationIqResult = await locationIqProvider.search({ query: 'Port Harcourt' });

      expect(googleResult.provider).toBe('mock');
      expect(geoapifyResult.provider).toBe('geoapify');
      expect(locationIqResult.provider).toBe('locationiq');

      expect(Array.isArray(googleResult.suggestions)).toBe(true);
      expect(Array.isArray(geoapifyResult.suggestions)).toBe(true);
      expect(Array.isArray(locationIqResult.suggestions)).toBe(true);

      if (locationIqResult.suggestions.length > 0) {
        expect(locationIqResult.suggestions[0].providerReference).toBeDefined();
        expect(locationIqResult.suggestions[0].formattedAddress).toBeDefined();
        expect(locationIqResult.suggestions[0].confidence).toMatch(/high|medium|low/);
      }
    });
  });

  describe('geocode', () => {
    it('should return same shape from all providers', async () => {
      const googleResult = await googleProvider.geocode({ query: '15 Aba Road, Port Harcourt' });
      const geoapifyResult = await geoapifyProvider.geocode({ query: '15 Aba Road, Port Harcourt' });
      const locationIqResult = await locationIqProvider.geocode({ query: '15 Aba Road, Port Harcourt' });

      expect(googleResult.provider).toBe('mock');
      expect(geoapifyResult.provider).toBe('geoapify');
      expect(locationIqResult.provider).toBe('locationiq');

      expect(locationIqResult.coordinates.latitude).toBeDefined();
      expect(locationIqResult.coordinates.longitude).toBeDefined();
      expect(typeof locationIqResult.coordinates.latitude).toBe('number');
      expect(typeof locationIqResult.coordinates.longitude).toBe('number');

      expect(['provider_geocode', 'provider_autocomplete']).toContain(locationIqResult.provenance);
      expect(typeof locationIqResult.confirmed).toBe('boolean');
    });
  });

  describe('reverseGeocode', () => {
    it('should return same shape from all providers', async () => {
      const coords: Coordinates = { latitude: 4.8156, longitude: 7.0498 };
      const googleResult = await googleProvider.reverseGeocode(coords);
      const geoapifyResult = await geoapifyProvider.reverseGeocode(coords);
      const locationIqResult = await locationIqProvider.reverseGeocode(coords);

      expect(googleResult.provider).toBe('mock');
      expect(geoapifyResult.provider).toBe('geoapify');
      expect(locationIqResult.provider).toBe('locationiq');

      expect(locationIqResult.coordinates.latitude).toBeDefined();
      expect(locationIqResult.coordinates.longitude).toBeDefined();
      expect(typeof locationIqResult.formattedAddress).toBe('string');
    });
  });

  describe('resolveSelection', () => {
    it('should return same shape from all providers', async () => {
      const input: LocationSelectionInput = { providerReference: 'test-place-id' };
      const googleResult = await googleProvider.resolveSelection(input);
      const geoapifyResult = await geoapifyProvider.resolveSelection(input);
      const locationIqResult = await locationIqProvider.resolveSelection(input);

      expect(googleResult.provider).toBe('mock');
      expect(geoapifyResult.provider).toBe('geoapify');
      expect(locationIqResult.provider).toBe('locationiq');

      expect(locationIqResult.coordinates.latitude).toBeDefined();
      expect(locationIqResult.coordinates.longitude).toBeDefined();
      expect(locationIqResult.formattedAddress).toBeDefined();
      expect(['high', 'medium', 'low']).toContain(locationIqResult.confidence);
      expect(['provider_geocode', 'provider_autocomplete', 'provider_reverse_geocode', 'map_pin', 'manual_coordinate']).toContain(locationIqResult.provenance);
      expect(typeof locationIqResult.confirmed).toBe('boolean');
    });
  });

  describe('capabilities', () => {
    it('should declare compatible capabilities', () => {
      expect(googleProvider.capabilities.autocomplete).toBe(true);
      expect(geoapifyProvider.capabilities.autocomplete).toBe(true);
      expect(locationIqProvider.capabilities.autocomplete).toBe(true);

      expect(googleProvider.capabilities.geocoding).toBe(true);
      expect(geoapifyProvider.capabilities.geocoding).toBe(true);
      expect(locationIqProvider.capabilities.geocoding).toBe(true);

      expect(googleProvider.capabilities.reverseGeocoding).toBe(true);
      expect(geoapifyProvider.capabilities.reverseGeocoding).toBe(true);
      expect(locationIqProvider.capabilities.reverseGeocoding).toBe(true);
    });
  });
});