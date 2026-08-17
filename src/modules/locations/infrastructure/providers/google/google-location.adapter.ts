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
import { SessionTokenService } from './session-token.service';
import { ProviderHttpClient } from '@app/infrastructure/http/provider-http.client';

@Injectable()
export class GoogleLocationProvider implements LocationProvider {
  readonly name = 'google';
  readonly capabilities = {
    autocomplete: true,
    geocoding: true,
    reverseGeocoding: true,
    addressValidation: true,
    routing: false,
    routeMatrix: false,
  };

  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    private readonly sessionTokenService: SessionTokenService,
    private readonly httpClient: ProviderHttpClient,
  ) {}

  private get apiKey(): string {
    return this.config.get<string>('GOOGLE_SERVER_KEY') ?? '';
  }

  private get baseUrl(): string {
    return 'https://places.googleapis.com/v1';
  }

  private get headers() {
    return {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': this.apiKey,
      'X-Goog-FieldMask': 'suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat,suggestions.placePrediction.types,suggestions.placePrediction.distanceMeters,suggestions.placePrediction.matchStatus,nextPageToken',
    };
  }

  async search(input: LocationSearchInput): Promise<LocationSearchResult> {
    const sessionToken = this.sessionTokenService.createOrReuseSession(input.query, input.bias);

    const requestBody: Record<string, unknown> = {
      input: input.query,
      sessionToken,
    };

    if (input.bias) {
      if (input.bias.rectangle) {
        requestBody.locationBias = {
          rectangle: {
            low: { latitude: input.bias.rectangle.sw.latitude, longitude: input.bias.rectangle.sw.longitude },
            high: { latitude: input.bias.rectangle.ne.latitude, longitude: input.bias.rectangle.ne.longitude },
          },
        };
      } else if (input.bias.circle) {
        requestBody.locationBias = {
          circle: {
            center: { latitude: input.bias.circle.center.latitude, longitude: input.bias.circle.center.longitude },
            radius: input.bias.circle.radiusMeters,
          },
        };
      }
      if (input.bias.countryCodes && input.bias.countryCodes.length > 0) {
        requestBody.regionCode = input.bias.countryCodes[0];
      }
    }

    if (input.language) {
      requestBody.languageCode = input.language;
    }

    try {
      const data = await this.httpClient.request<any>(
        { method: 'POST', url: `${this.baseUrl}/places:searchAutocomplete`, data: requestBody, headers: this.headers },
        {
          provider: this.name,
          capability: 'search',
          timeoutMs: 5000,
          maxRetries: 3,
          initialDelayMs: 500,
          maxDelayMs: 5000,
        },
      );

      const suggestions = (data.suggestions ?? [])
        .filter((s: Record<string, unknown>) => s.placePrediction)
        .map((s: Record<string, unknown>) => {
          const prediction = s.placePrediction as {
            placeId?: string;
            text?: { text?: string };
            structuredFormat?: { mainText?: string };
            matchStatus?: string;
            types?: string[];
          };
          return {
            providerReference: prediction.placeId ?? '',
            formattedAddress: prediction.text?.text ?? prediction.structuredFormat?.mainText ?? '',
            confidence: this.mapMatchStatus(prediction.matchStatus ?? ''),
            placeType: prediction.types?.[0],
          };
        });

      return {
        suggestions,
        sessionToken,
        provider: this.name,
      };
    } catch (error) {
      throw new Error(`Google Places search failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  async resolveSelection(input: LocationSelectionInput): Promise<NormalizedLocation> {
    const sessionToken = input.sessionToken ?? this.sessionTokenService.createOrReuseSession('', undefined);

    try {
      const data = await this.httpClient.request<any>(
        {
          method: 'GET',
          url: `${this.baseUrl}/places/${input.providerReference}`,
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': this.apiKey,
            'X-Goog-FieldMask': 'id,displayName,formattedAddress,location,addressComponents,types,addressDescriptor,plusCode',
          },
          params: { sessionToken },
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

      const place = data as any;
      const location = place.location ?? {};

      this.sessionTokenService.endSession(sessionToken);

      return {
        provider: this.name,
        providerReference: place.id ?? input.providerReference,
        formattedAddress: place.formattedAddress ?? place.displayName?.text ?? '',
        coordinates: {
          latitude: location.latitude ?? 0,
          longitude: location.longitude ?? 0,
        },
        components: this.parseAddressComponents(place.addressComponents ?? []),
        placeType: place.types?.[0],
        confidence: 'high',
        confidenceEvidence: {
          addressPrecision: 'rooftop',
        },
        provenance: 'provider_geocode',
        confirmed: false,
        raw: place,
      };
    } catch (error) {
      this.sessionTokenService.endSession(sessionToken);
      throw new Error(`Google Places resolveSelection failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  async geocode(input: GeocodeInput): Promise<NormalizedLocation> {
    try {
      const data = await this.httpClient.request<any>(
        {
          method: 'GET',
          url: `${this.baseUrl}/places:searchText`,
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': this.apiKey,
            'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.addressComponents,places.types',
          },
          params: {
            textQuery: input.query,
            ...(input.language ? { languageCode: input.language } : {}),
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

      const place = (data as any).places?.[0];
      if (!place) {
        throw new Error('No geocode result');
      }

      const location = place.location ?? {};

      return {
        provider: this.name,
        providerReference: place.id ?? '',
        formattedAddress: place.formattedAddress ?? place.displayName?.text ?? '',
        coordinates: {
          latitude: location.latitude ?? 0,
          longitude: location.longitude ?? 0,
        },
        components: this.parseAddressComponents(place.addressComponents ?? []),
        placeType: place.types?.[0],
        confidence: 'high',
        confidenceEvidence: {
          addressPrecision: 'rooftop',
        },
        provenance: 'provider_geocode',
        confirmed: false,
        raw: place,
      };
    } catch (error) {
      throw new Error(`Google geocode failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  async reverseGeocode(coords: Coordinates): Promise<NormalizedLocation> {
    try {
      const data = await this.httpClient.request<any>(
        {
          method: 'GET',
          url: `${this.baseUrl}/places:searchNearby`,
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': this.apiKey,
            'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.addressComponents,places.types',
          },
          params: {
            locationBias: {
              type: 'circle',
              radius: 100,
              center: { latitude: coords.latitude, longitude: coords.longitude },
            },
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

      const place = (data as any).places?.[0];
      if (!place) {
        throw new Error('No reverse geocode result');
      }

      const location = place.location ?? {};

      return {
        provider: this.name,
        providerReference: place.id ?? '',
        formattedAddress: place.formattedAddress ?? place.displayName?.text ?? '',
        coordinates: {
          latitude: location.latitude ?? coords.latitude,
          longitude: location.longitude ?? coords.longitude,
        },
        components: this.parseAddressComponents(place.addressComponents ?? []),
        placeType: place.types?.[0],
        confidence: 'high',
        confidenceEvidence: {
          addressPrecision: 'rooftop',
        },
        provenance: 'provider_reverse_geocode',
        confirmed: false,
        raw: place,
      };
    } catch (error) {
      throw new Error(`Google reverse geocode failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  async validate(_location: NormalizedLocation): Promise<LocationValidationResult> {
    return {
      valid: true,
      confidence: 'high',
      reason: undefined,
    };
  }

  private mapMatchStatus(status: string): 'high' | 'medium' | 'low' {
    switch (status) {
      case 'EXACT':
      case 'ROOFTOP':
        return 'high';
      case 'RANGE_INTERPOLATED':
        return 'medium';
      default:
        return 'low';
    }
  }

  private parseAddressComponents(components: Array<{ types: string[]; longText: string; shortText: string }>): NormalizedLocation['components'] {
    const result: NormalizedLocation['components'] = {};

    for (const component of components) {
      const type = component.types[0];
      const value = component.longText;

      switch (type) {
        case 'country':
          result.country = value;
          break;
        case 'administrative_area_level_1':
          result.state = value;
          break;
        case 'locality':
        case 'administrative_area_level_2':
          result.city = value;
          break;
        case 'sublocality':
        case 'neighborhood':
          result.locality = value;
          break;
        case 'postal_code':
          result.postalCode = value;
          break;
        case 'route':
          result.district = value;
          break;
        default:
          break;
      }
    }

    return result;
  }
}