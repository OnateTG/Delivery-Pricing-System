import type {
  LocationProvider,
  LocationSearchInput,
  LocationSearchResult,
  LocationSelectionInput,
  GeocodeInput,
  LocationValidationResult,
} from '../../../src/modules/locations/infrastructure/providers/location-provider.interface';
import type { NormalizedLocation } from '../../../src/shared/types/normalized-location';
import type { Coordinates } from '../../../src/shared/types/coordinates';

export class MockLocationProvider implements LocationProvider {
  readonly name = 'mock';
  readonly capabilities = {
    autocomplete: true,
    geocoding: true,
    reverseGeocoding: true,
    addressValidation: false,
    routing: false,
    routeMatrix: false,
  };

  async search(_input: LocationSearchInput): Promise<LocationSearchResult> {
    return {
      suggestions: [
        {
          providerReference: 'mock-ref-1',
          formattedAddress: '123 Mock Street',
          confidence: 'high',
          placeType: 'premise',
        },
      ],
      sessionToken: 'mock-session-token',
      provider: this.name,
    };
  }

  async resolveSelection(_input: LocationSelectionInput): Promise<NormalizedLocation> {
    return {
      provider: this.name,
      providerReference: _input.providerReference,
      formattedAddress: '123 Mock Street',
      coordinates: { latitude: 4.8, longitude: 7.0 },
      components: {
        country: 'NG',
        city: 'Port Harcourt',
      },
      confidence: 'high',
      provenance: 'provider_autocomplete',
      confirmed: true,
    };
  }

  async geocode(_input: GeocodeInput): Promise<NormalizedLocation> {
    return {
      provider: this.name,
      providerReference: 'mock-geocode-ref',
      formattedAddress: '456 Mock Avenue',
      coordinates: { latitude: 4.85, longitude: 7.05 },
      components: {
        country: 'NG',
      },
      confidence: 'high',
      provenance: 'provider_geocode',
      confirmed: true,
    };
  }

  async reverseGeocode(_coords: Coordinates): Promise<NormalizedLocation> {
    return {
      provider: this.name,
      providerReference: 'mock-reverse-ref',
      formattedAddress: '789 Mock Boulevard',
      coordinates: _coords,
      components: {
        country: 'NG',
      },
      confidence: 'high',
      provenance: 'provider_reverse_geocode',
      confirmed: true,
    };
  }

  async validate(_location: NormalizedLocation): Promise<LocationValidationResult> {
    return {
      valid: true,
      confidence: 'high',
    };
  }
}