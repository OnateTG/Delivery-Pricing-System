import type { Coordinates, NormalizedLocation } from '../../../../shared/types';
import type { ProviderCapabilities } from './provider-capabilities';

export type ProviderBias = {
  rectangle?: { sw: Coordinates; ne: Coordinates };
  circle?: { center: Coordinates; radiusMeters: number };
  countryCodes?: string[];
};

export type LocationSearchInput = {
  query: string;
  sessionToken?: string;
  bias?: ProviderBias;
  limit?: number;
  language?: string;
};

export type LocationSearchResult = {
  suggestions: Array<{
    providerReference: string;
    formattedAddress: string;
    confidence: 'high' | 'medium' | 'low';
    placeType?: string;
  }>;
  sessionToken?: string;
  provider: string;
};

export type LocationSelectionInput = {
  providerReference: string;
  sessionToken?: string;
  bias?: ProviderBias;
};

export type GeocodeInput = {
  query: string;
  bias?: ProviderBias;
  language?: string;
};

export type LocationValidationResult = {
  valid: boolean;
  confidence?: 'high' | 'medium' | 'low';
  reason?: string;
};

export interface LocationProvider {
  readonly name: string;
  readonly capabilities: ProviderCapabilities;

  search(input: LocationSearchInput): Promise<LocationSearchResult>;
  resolveSelection(input: LocationSelectionInput): Promise<NormalizedLocation>;
  geocode(input: GeocodeInput): Promise<NormalizedLocation>;
  reverseGeocode(coords: Coordinates): Promise<NormalizedLocation>;
  validate?(location: NormalizedLocation): Promise<LocationValidationResult>;
}

export { Coordinates, NormalizedLocation, Result } from '../../../../shared/types';