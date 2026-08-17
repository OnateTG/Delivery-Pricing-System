export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface Money {
  amountMinor: number;
  currency: string;
}

export interface DeliveryQuote {
  id: string;
  merchantId: string;
  fulfillmentLocationId: string;
  destination: {
    formattedAddress: string;
    coordinates: Coordinates;
  };
  straightLineDistanceMeters: number;
  roadDistanceMeters: number;
  durationSeconds: number;
  zoneId: string;
  pricingVersion: string;
  fee: Money;
  expiresAt: string;
  signature: string;
  fallbackUsed: boolean;
  fallbackReason?: string;
}

export interface CreateQuoteInput {
  destination: Coordinates;
  fulfillmentLocationId: string;
  destinationFormattedAddress?: string;
}

export interface RedeemQuoteInput {
  quoteId: string;
  redeemedBy: string;
}

export interface LocationSuggestion {
  providerReference: string;
  formattedAddress: string;
  confidence: 'high' | 'medium' | 'low';
  placeType?: string;
}

export interface SearchLocationsResult {
  suggestions: LocationSuggestion[];
  provider: string;
}

export interface SearchLocationsInput {
  query: string;
  sessionToken?: string;
  limit?: number;
  language?: string;
  bias?: {
    rectangle?: {
      sw: Coordinates;
      ne: Coordinates;
    };
    circle?: {
      center: Coordinates;
      radiusMeters: number;
    };
    countryCodes?: string[];
  };
}

export interface NormalizedLocation {
  provider: string;
  providerReference: string;
  formattedAddress: string;
  coordinates: Coordinates;
  components: {
    country?: string;
    state?: string;
    city?: string;
    locality?: string;
    district?: string;
    postalCode?: string;
  };
  confidence: 'high' | 'medium' | 'low';
  provenance: 'provider_geocode' | 'provider_autocomplete' | 'provider_reverse_geocode' | 'map_pin' | 'manual_coordinate';
  confirmed: boolean;
}

export interface LocationValidationResult {
  valid: boolean;
  confidence?: 'high' | 'medium' | 'low';
  reason?: string;
}

export interface RouteResult {
  provider: string;
  providerReference: string;
  distanceMeters: number;
  straightLineDistanceMeters: number;
  durationSeconds: number;
  status: 'ok' | 'failed';
  origin: Coordinates;
  destination: Coordinates;
  routingProfile: 'pricing' | 'eta';
}

export interface CalculateRouteInput {
  origin: Coordinates;
  destination: Coordinates;
  routingProfile?: 'pricing' | 'eta';
}

export interface DeliveryClientConfig {
  baseUrl: string;
  apiKey: string;
  timeout?: number;
}