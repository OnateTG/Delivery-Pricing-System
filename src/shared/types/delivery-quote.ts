import type { Coordinates } from './coordinates';
import type { Money } from './money';

export type DeliveryQuote = {
  id: string;
  merchantId: string;
  fulfillmentLocationId: string;
  destination: { coordinates: Coordinates; formattedAddress: string };
  straightLineDistanceMeters: number;
  roadDistanceMeters: number;
  durationSeconds?: number;
  zoneId?: string;
  pricingVersion: number;
  fee: Money;
  locationProvider: string;
  locationProviderReference: string;
  routingProvider: string;
  routingProviderReference: string;
  fallbackUsed: boolean;
  fallbackReason?: string;
  signature: string;
  expiresAt: string;
  status: 'active' | 'redeemed' | 'expired' | 'cancelled';
  redeemedAt?: string;
  redeemedBy?: string;
  createdAt: string;
};