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
import { ProviderHttpClient } from '@app/infrastructure/http/provider-http.client';

@Injectable()
export class GeoapifyLocationProvider implements LocationProvider {
  readonly name = 'geoapify';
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
    return this.config.get<string>('GEOAPIFY_API_KEY') ?? '';
  }

  private get baseUrl(): string {
    return 'https://api.geoapify.com/v1/geocode';
  }

  async search(input: LocationSearchInput): Promise<LocationSearchResult> {
    const limit = input.limit ?? 5;
    const params: Record<string, string> = {
      text: input.query,
      apiKey: this.apiKey,
      limit: String(limit),
    };

    if (input.bias?.countryCodes?.length) {
      params.countrycode = input.bias.countryCodes.join(',');
    }

    try {
      const data = await this.httpClient.request<any>(
        { method: 'GET', url: `${this.baseUrl}/autocomplete`, params },
        {
          provider: this.name,
          capability: 'search',
          timeoutMs: 5000,
          maxRetries: 3,
          initialDelayMs: 500,
          maxDelayMs: 5000,
        },
      );

      const suggestions = (data.results ?? [])
        .filter((result: Record<string, unknown>) => result.place_id)
        .map((result: Record<string, unknown>) => ({
          providerReference: result.place_id as string,
          formattedAddress: result.formatted as string,
          confidence: this.mapConfidence(result),
          placeType: result.type as string | undefined,
        }));

      return {
        suggestions,
        provider: this.name,
      };
    } catch (error) {
      throw new Error(`Geoapify autocomplete failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  async resolveSelection(input: LocationSelectionInput): Promise<NormalizedLocation> {
    try {
      const data = await this.httpClient.request<any>(
        {
          method: 'GET',
          url: `${this.baseUrl}/details`,
          params: {
            place_id: input.providerReference,
            apiKey: this.apiKey,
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

      const result = data as any;
      return {
        provider: this.name,
        providerReference: result.place_id ?? input.providerReference,
        formattedAddress: result.formatted ?? '',
        coordinates: {
          latitude: result.lat ?? 0,
          longitude: result.lon ?? 0,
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
      throw new Error(`Geoapify details failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  async geocode(input: GeocodeInput): Promise<NormalizedLocation> {
    try {
      const data = await this.httpClient.request<any>(
        {
          method: 'GET',
          url: `${this.baseUrl}/search`,
          params: {
            text: input.query,
            apiKey: this.apiKey,
            ...(input.language ? { lang: input.language } : {}),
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

      const result = (data as any).results?.[0];
      if (!result) {
        throw new Error('No geocode result');
      }

      return {
        provider: this.name,
        providerReference: result.place_id ?? '',
        formattedAddress: result.formatted ?? '',
        coordinates: {
          latitude: result.lat ?? 0,
          longitude: result.lon ?? 0,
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
      throw new Error(`Geoapify geocoding failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  async reverseGeocode(coords: Coordinates): Promise<NormalizedLocation> {
    try {
      const data = await this.httpClient.request<any>(
        {
          method: 'GET',
          url: `${this.baseUrl}/reverse`,
          params: {
            lat: coords.latitude,
            lon: coords.longitude,
            apiKey: this.apiKey,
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

      const result = (data as any).results?.[0];
      if (!result) {
        throw new Error('No reverse geocode result');
      }

      return {
        provider: this.name,
        providerReference: result.place_id ?? '',
        formattedAddress: result.formatted ?? '',
        coordinates: {
          latitude: result.lat ?? coords.latitude,
          longitude: result.lon ?? coords.longitude,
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
      throw new Error(`Geoapify reverse geocoding failed: ${error instanceof Error ? error.message : 'unknown error'}`);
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
    const rank = (result.rank as number) ?? 0;
    if (rank >= 0.9) return 'high';
    if (rank >= 0.5) return 'medium';
    return 'low';
  }

  private parseComponents(result: Record<string, unknown>): NormalizedLocation['components'] {
    return {
      country: result.country as string | undefined,
      state: result.state as string | undefined,
      city: result.city as string | undefined,
      locality: result.district as string | undefined,
      district: result.suburb as string | undefined,
      postalCode: result.postcode as string | undefined,
    };
  }
}