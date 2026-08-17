import axios, { AxiosInstance } from 'axios';
import type {
  Coordinates,
  DeliveryQuote,
  CreateQuoteInput,
  RedeemQuoteInput,
  SearchLocationsInput,
  SearchLocationsResult,
  NormalizedLocation,
  LocationValidationResult,
  RouteResult,
  CalculateRouteInput,
  DeliveryClientConfig,
} from './types';

export class DeliveryClient {
  private readonly client: AxiosInstance;

  constructor(config: DeliveryClientConfig) {
    this.client = axios.create({
      baseURL: config.baseUrl,
      headers: {
        'X-API-Key': config.apiKey,
        'Content-Type': 'application/json',
      },
      timeout: config.timeout ?? 10000,
    });
  }

  async searchLocations(input: SearchLocationsInput): Promise<SearchLocationsResult> {
    const response = await this.client.post('/v1/locations/search', input);
    return response.data;
  }

  async resolveSelection(providerReference: string, sessionToken?: string): Promise<NormalizedLocation> {
    const response = await this.client.post('/v1/locations/resolve-selection', {
      providerReference,
      sessionToken,
    });
    return response.data;
  }

  async geocode(query: string, language?: string): Promise<NormalizedLocation> {
    const response = await this.client.post('/v1/locations/geocode', { query, language });
    return response.data;
  }

  async reverseGeocode(coords: Coordinates): Promise<NormalizedLocation> {
    const response = await this.client.post('/v1/locations/reverse', { latitude: coords.latitude, longitude: coords.longitude });
    return response.data;
  }

  async validateLocation(location: Partial<NormalizedLocation>): Promise<LocationValidationResult> {
    const response = await this.client.post('/v1/locations/validate', location);
    return response.data;
  }

  async calculateRoute(input: CalculateRouteInput): Promise<RouteResult> {
    const response = await this.client.post('/v1/routes/calculate', input);
    return response.data;
  }

  async createQuote(input: CreateQuoteInput): Promise<DeliveryQuote> {
    const response = await this.client.post('/v1/delivery/quote', input);
    return response.data;
  }

  async redeemQuote(input: RedeemQuoteInput): Promise<DeliveryQuote> {
    const response = await this.client.post(`/v1/delivery/quote/${input.quoteId}/redeem`, {
      redeemedBy: input.redeemedBy,
    });
    return response.data;
  }
}