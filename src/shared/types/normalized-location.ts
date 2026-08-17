import type { Coordinates } from './coordinates';

export type NormalizedLocation = {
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
  placeType?: string;
  confidence: 'high' | 'medium' | 'low';
  confidenceEvidence?: {
    providerConfidence?: string;
    addressPrecision?: 'rooftop' | 'range_interpolated' | 'geometric_center' | 'approximate';
    matchType?: 'exact' | 'partial' | 'ambiguous';
  };
  provenance: 'provider_autocomplete' | 'provider_geocode' | 'provider_reverse_geocode' | 'map_pin' | 'manual_coordinate';
  confirmed: boolean;
  raw?: unknown;
};