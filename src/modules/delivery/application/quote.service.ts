import { Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import type { Coordinates } from '../../../shared/types';
import type { RouteResult } from '../../../shared/types/route-result';
import { ZoneEngine, ResolvedZone } from './zone.engine';
import { PricingEngine } from './pricing.engine';
import { deliveryPricingRules } from '../../../infrastructure/database/schema/delivery-pricing-rules';
import { RoutingFailedError, OutsideServiceAreaError } from '../../../shared/errors/provider.errors';
import { MetricsService } from '../../../infrastructure/observability/metrics.service';
import { createId } from '@paralleldrive/cuid2';

export type CreateQuoteInput = {
  merchantId: string;
  fulfillmentLocationId: string;
  destination: Coordinates;
  destinationFormattedAddress: string;
  routeResult: RouteResult;
  locationProvider: string;
  locationProviderReference: string;
};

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
  fee: { amountMinor: bigint; currency: string };
  locationProvider: string;
  locationProviderReference: string;
  routingProvider: string;
  routingProviderReference: string;
  fallbackUsed: boolean;
  fallbackReason?: string;
  signature: string;
  expiresAt: string;
  status: 'active' | 'redeemed' | 'expired' | 'cancelled';
  createdAt: string;
};

@Injectable()
export class QuoteService {
  constructor(
    private readonly zoneEngine: ZoneEngine,
    private readonly pricingEngine: PricingEngine,
    private readonly metrics: MetricsService,
  ) {}

  async createQuote(input: CreateQuoteInput, db: any): Promise<DeliveryQuote> {
    const { merchantId, fulfillmentLocationId, destination, destinationFormattedAddress, routeResult, locationProvider, locationProviderReference } = input;

    if (routeResult.status === 'failed') {
      this.metrics.recordDeliveryQuoteFailed(merchantId, 'routing_failed');
      throw new RoutingFailedError();
    }

    let resolvedZone: ResolvedZone;
    try {
      resolvedZone = await this.zoneEngine.resolve(
        merchantId,
        fulfillmentLocationId,
        destination,
        routeResult.distanceMeters,
        db,
      );
    } catch (error) {
      if (error instanceof OutsideServiceAreaError) {
        this.metrics.recordDeliveryOutsideServiceArea(merchantId);
        throw error;
      }
      this.metrics.recordDeliveryQuoteFailed(merchantId, 'zone_resolution_failed');
      throw new RoutingFailedError(error instanceof Error ? error : undefined);
    }

    const pricingVersion = await this.getPricingVersion(merchantId, db);
    const pricing = await this.pricingEngine.price(
      merchantId,
      resolvedZone.zone.id,
      routeResult.distanceMeters,
      pricingVersion,
      db,
    );

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000);

    const quote: DeliveryQuote = {
      id: createId(),
      merchantId,
      fulfillmentLocationId,
      destination: {
        coordinates: destination,
        formattedAddress: destinationFormattedAddress,
      },
      straightLineDistanceMeters: routeResult.straightLineDistanceMeters,
      roadDistanceMeters: routeResult.distanceMeters,
      durationSeconds: routeResult.durationSeconds,
      zoneId: resolvedZone.zone.id,
      pricingVersion,
      fee: pricing.fee,
      locationProvider,
      locationProviderReference,
      routingProvider: routeResult.provider,
      routingProviderReference: routeResult.providerReference,
      fallbackUsed: routeResult.fallbackUsed || false,
      signature: '',
      expiresAt: expiresAt.toISOString(),
      status: 'active',
      createdAt: now.toISOString(),
    };

    return quote;
  }

  private async getPricingVersion(merchantId: string, db: any): Promise<number> {
    const result = await db
      .select({ pricingVersion: sql`MAX(${deliveryPricingRules.pricingVersion})` })
      .from(deliveryPricingRules)
      .where(eq(deliveryPricingRules.merchantId, merchantId));

    return result[0]?.pricingVersion ?? 1;
  }
}
