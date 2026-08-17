import type {
  LocationProvider,
  LocationSearchInput,
  LocationSearchResult,
  LocationSelectionInput,
  GeocodeInput,
  Coordinates,
  NormalizedLocation,
  LocationValidationResult,
} from '../../../src/modules/locations/infrastructure/providers/location-provider.interface';

export class MockGeoapifyProvider implements LocationProvider {
  readonly name = 'geoapify';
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
          providerReference: 'geoapify-ref-1',
          formattedAddress: 'Geoapify Mock Street',
          confidence: 'high',
          placeType: 'premise',
        },
      ],
      provider: this.name,
    };
  }

  async resolveSelection(_input: LocationSelectionInput): Promise<NormalizedLocation> {
    return {
      provider: this.name,
      providerReference: _input.providerReference,
      formattedAddress: 'Geoapify Mock Street',
      coordinates: { latitude: 4.8, longitude: 7.0 },
      components: {
        country: 'NG',
        city: 'Port Harcourt',
      },
      confidence: 'high',
      provenance: 'provider_geocode',
      confirmed: true,
    };
  }

  async geocode(_input: GeocodeInput): Promise<NormalizedLocation> {
    return {
      provider: this.name,
      providerReference: 'geoapify-geocode-ref',
      formattedAddress: 'Geoapify Mock Avenue',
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
      providerReference: 'geoapify-reverse-ref',
      formattedAddress: 'Geoapify Mock Boulevard',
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