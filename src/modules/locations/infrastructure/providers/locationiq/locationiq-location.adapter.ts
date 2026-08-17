import { Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  LocationProvider,
  LocationSearchInput,
  LocationSearchResult,
  LocationSelectionInput,
  GeocodeInput,
  Coordinates,
  NormalizedLocation,
  LocationValidationResult,
} from '../location-provider.interface';
import { ProviderHttpClient } from '../../../../../infrastructure/http/provider-http.client';

@Injectable()
export class LocationIQLocationProvider implements LocationProvider {
  readonly name = 'locationiq';
  readonly capabilities = {
    autocomplete: true,
    geocoding: true,
    reverseGeocoding: true,
    addressValidation: false,
    routing: false,
    routeMatrix: false,
  };

  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    private readonly httpClient: ProviderHttpClient,
  ) {}

  private get apiKey(): string {
    return this.config.get<string>('LOCATIONIQ_API_KEY') ?? '';
  }

  private get baseUrl(): string {
    return 'https://us1.locationiq.com/v1';
  }

  async search(input: LocationSearchInput): Promise<LocationSearchResult> {
    const limit = input.limit ?? 5;
    try {
      const data = await this.httpClient.request<any>(
        {
          method: 'GET',
          url: `${this.baseUrl}/autocomplete.php`,
          params: {
            key: this.apiKey,
            q: input.query,
            limit,
            ...(input.language ? { language: input.language } : {}),
          },
        },
        {
          provider: this.name,
          capability: 'search',
          timeoutMs: 5000,
          maxRetries: 3,
          initialDelayMs: 500,
          maxDelayMs: 5000,
        },
      );

      const suggestions = (data ?? [])
        .filter((result: Record<string, unknown>) => result.place_id)
        .map((result: Record<string, unknown>) => ({
          providerReference: result.place_id as string,
          formattedAddress: result.display_name as string,
          confidence: this.mapConfidence(result),
          placeType: result.type as string | undefined,
        }));

      return {
        suggestions,
        provider: this.name,
      };
    } catch (error) {
      throw new Error(`LocationIQ autocomplete failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  async resolveSelection(input: LocationSelectionInput): Promise<NormalizedLocation> {
    try {
      const data = await this.httpClient.request<any>(
        {
          method: 'GET',
          url: `${this.baseUrl}/details.php`,
          params: {
            key: this.apiKey,
            place_id: input.providerReference,
            format: 'json',
          },
        },
        {
          provider: this.name,
          capability: 'resolveSelection',
          timeoutMs: 5000,
          maxRetries: 3,
          initialDelayMs: 500,
          maxDelayMs: 5000,
        },
      );

      const result = data;
      return {
        provider: this.name,
        providerReference: result.place_id ?? input.providerReference,
        formattedAddress: result.display_name ?? '',
        coordinates: {
          latitude: Number(result.lat) || 0,
          longitude: Number(result.lon) || 0,
        },
        components: this.parseComponents(result),
        placeType: result.type,
        confidence: 'high',
        confidenceEvidence: {
          addressPrecision: 'rooftop',
        },
        provenance: 'provider_geocode',
        confirmed: false,
        raw: result,
      };
    } catch (error) {
      throw new Error(`LocationIQ details failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  async geocode(input: GeocodeInput): Promise<NormalizedLocation> {
    try {
      const data = await this.httpClient.request<any>(
        {
          method: 'GET',
          url: `${this.baseUrl}/search.php`,
          params: {
            key: this.apiKey,
            q: input.query,
            format: 'json',
            limit: 1,
            ...(input.language ? { language: input.language } : {}),
          },
        },
        {
          provider: this.name,
          capability: 'geocode',
          timeoutMs: 5000,
          maxRetries: 3,
          initialDelayMs: 500,
          maxDelayMs: 5000,
        },
      );

      const result = data?.[0];
      if (!result) {
        throw new Error('No geocode result');
      }

      return {
        provider: this.name,
        providerReference: result.place_id ?? '',
        formattedAddress: result.display_name ?? '',
        coordinates: {
          latitude: Number(result.lat) || 0,
          longitude: Number(result.lon) || 0,
        },
        components: this.parseComponents(result),
        placeType: result.type,
        confidence: 'high',
        confidenceEvidence: {
          addressPrecision: 'rooftop',
        },
        provenance: 'provider_geocode',
        confirmed: false,
        raw: result,
      };
    } catch (error) {
      throw new Error(`LocationIQ geocoding failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  async reverseGeocode(coords: Coordinates): Promise<NormalizedLocation> {
    try {
      const data = await this.httpClient.request<any>(
        {
          method: 'GET',
          url: `${this.baseUrl}/reverse.php`,
          params: {
            key: this.apiKey,
            lat: coords.latitude,
            lon: coords.longitude,
            format: 'json',
          },
        },
        {
          provider: this.name,
          capability: 'reverseGeocode',
          timeoutMs: 5000,
          maxRetries: 3,
          initialDelayMs: 500,
          maxDelayMs: 5000,
        },
      );

      const result = data;
      if (!result || !result.display_name) {
        throw new Error('No reverse geocode result');
      }

      return {
        provider: this.name,
        providerReference: result.place_id ?? '',
        formattedAddress: result.display_name ?? '',
        coordinates: {
          latitude: Number(result.lat) || coords.latitude,
          longitude: Number(result.lon) || coords.longitude,
        },
        components: this.parseComponents(result),
        placeType: result.type,
        confidence: 'high',
        confidenceEvidence: {
          addressPrecision: 'rooftop',
        },
        provenance: 'provider_reverse_geocode',
        confirmed: false,
        raw: result,
      };
    } catch (error) {
      throw new Error(`LocationIQ reverse geocoding failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  async validate(_location: NormalizedLocation): Promise<LocationValidationResult> {
    return {
      valid: true,
      confidence: 'high',
      reason: undefined,
    };
  }

  private mapConfidence(result: Record<string, unknown>): 'high' | 'medium' | 'low' {
    const importance = Number(result.importance) || 0;
    if (importance >= 0.7) return 'high';
    if (importance >= 0.3) return 'medium';
    return 'low';
  }

  private parseComponents(result: Record<string, unknown>): NormalizedLocation['components'] {
    const address = (result.address as Record<string, string>) || {};
    return {
      country: address.country || (result.country as string | undefined),
      state: address.state || (address.region as string | undefined),
      city: address.city || (address.town as string | undefined) || (address.village as string | undefined),
      locality: address.suburb || (address.neighbourhood as string | undefined),
      district: address.road || (address.street as string | undefined),
      postalCode: address.postcode as string | undefined,
    };
  }
}
