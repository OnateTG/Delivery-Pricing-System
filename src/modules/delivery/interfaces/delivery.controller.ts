import { Controller, Post, Body, Param, UseGuards, UseInterceptors, HttpCode, HttpStatus, Req, Inject, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { eq, gt, and } from 'drizzle-orm';
import { RouteService } from '../../routing/application/route.service';
import { ZoneEngine } from '../../delivery/application/zone.engine';
import { PricingEngine } from '../../delivery/application/pricing.engine';
import { QuoteService } from '../../delivery/application/quote.service';
import { validateBody } from '../../../infrastructure/validation/validation.middleware';
import { CreateQuoteSchema, CreateQuoteInput } from './dto/create-quote.dto';
import { RedeemQuoteSchema, RedeemQuoteInput } from './dto/redeem-quote.dto';
import { ApiKeyGuard } from '../../../infrastructure/security/auth.guard';
import { TenantGuard } from '../../../infrastructure/security/tenant.guard';
import { RolesGuard } from '../../../infrastructure/security/roles.guard';
import { IdempotencyInterceptor } from '../../../infrastructure/security/idempotency.interceptor';
import { sign, verify } from '../../../shared/utils/hmac';
import { deliveryQuotes } from '../../../infrastructure/database/schema/delivery-quotes';
import { fulfillmentLocations } from '../../../infrastructure/database/schema/fulfillment-locations';
import { QuoteExpiredError, QuoteAlreadyRedeemedError, QuoteSignatureInvalidError } from '../../../shared/errors/quote.errors';
import { MetricsService } from '../../../infrastructure/observability/metrics.service';

@ApiTags('delivery')
@Controller('v1/delivery')
@UseGuards(ApiKeyGuard, TenantGuard, RolesGuard)
@UseInterceptors(IdempotencyInterceptor)
@ApiBearerAuth()
export class DeliveryController {
  constructor(
    private readonly routeService: RouteService,
    private readonly zoneEngine: ZoneEngine,
    private readonly pricingEngine: PricingEngine,
    private readonly quoteService: QuoteService,
    private readonly metrics: MetricsService,
    @Inject('DATABASE_CONNECTION') private readonly db: any,
  ) {}

  @Post('quote')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create a delivery quote' })
  @ApiResponse({ status: 200, description: 'Delivery quote created' })
  @ApiResponse({ status: 422, description: 'Outside service area' })
  @ApiResponse({ status: 503, description: 'Routing provider unavailable' })
  async createQuote(@Req() req: any, @Body() body: any) {
    const dto = validateBody(CreateQuoteSchema, body);
    const merchantId = req.merchantId;
    const hmacSecret = process.env.HMAC_SECRET || '';

    this.metrics.recordDeliveryQuoteRequested();

    const routeResult = await this.routeService.calculateRoute(
      {
        origin: { latitude: 4.8, longitude: 7.0 },
        destination: dto.destination,
        routingProfile: 'pricing',
      },
      merchantId,
    );

    const [fulfillmentLocation] = await this.db.select().from(fulfillmentLocations).where(
      and(
        eq(fulfillmentLocations.id, dto.fulfillmentLocationId),
        eq(fulfillmentLocations.merchantId, merchantId),
      ),
    ).limit(1);
    if (!fulfillmentLocation) {
      throw new NotFoundException('Fulfillment location not found');
    }
    const locationProvider = fulfillmentLocation.provider || 'unknown';
    const locationProviderReference = fulfillmentLocation.providerReference || '';

    const quoteInput = {
      merchantId,
      fulfillmentLocationId: dto.fulfillmentLocationId,
      destination: dto.destination,
      destinationFormattedAddress: dto.destinationFormattedAddress,
      routeResult,
      locationProvider,
      locationProviderReference,
    };

    const inserted = await this.db.transaction(async (tx: any) => {
      const quote = await this.quoteService.createQuote(quoteInput, tx);

      const [row] = await tx.insert(deliveryQuotes).values({
        merchantId: quote.merchantId,
        fulfillmentLocationId: quote.fulfillmentLocationId,
        destinationPoint: `POINT(${dto.destination.longitude} ${dto.destination.latitude})`,
        destinationFormattedAddress: quote.destination.formattedAddress,
        straightLineDistanceMeters: quote.straightLineDistanceMeters,
        roadDistanceMeters: quote.roadDistanceMeters,
        durationSeconds: quote.durationSeconds,
        zoneId: quote.zoneId,
        pricingVersion: quote.pricingVersion,
        feeMinor: quote.fee.amountMinor,
        currency: quote.fee.currency,
        locationProvider: quote.locationProvider,
        locationProviderReference: quote.locationProviderReference,
        routingProvider: quote.routingProvider,
        routingProviderReference: quote.routingProviderReference,
        fallbackUsed: quote.fallbackUsed,
        fallbackReason: quote.fallbackReason,
        signature: '',
        expiresAt: quote.expiresAt,
        status: 'active',
      }).returning();

      return row;
    });

    this.metrics.recordDeliveryQuoteCreated(merchantId);
    this.metrics.recordQuoteCreated(merchantId, inserted.zone_id);

    const expiresAtStr = inserted.expires_at instanceof Date ? inserted.expires_at.toISOString() : inserted.expires_at;
    const createdAtStr = inserted.created_at instanceof Date ? inserted.created_at.toISOString() : inserted.created_at;
    const payload = `${inserted.id}:${inserted.merchant_id}:${inserted.fulfillment_location_id}:${inserted.road_distance_meters}:${inserted.fee_minor}:${inserted.currency}:${expiresAtStr}:${inserted.status}`;
    const signature = sign(payload, hmacSecret);

    await this.db.update(deliveryQuotes).set({ signature }).where(eq(deliveryQuotes.id, inserted.id));

    return {
      id: inserted.id,
      merchantId: inserted.merchant_id,
      fulfillmentLocationId: inserted.fulfillment_location_id,
      destination: {
        coordinates: dto.destination,
        formattedAddress: inserted.destination_formatted_address,
      },
      straightLineDistanceMeters: inserted.straight_line_distance_meters,
      roadDistanceMeters: inserted.road_distance_meters,
      durationSeconds: inserted.duration_seconds,
      zoneId: inserted.zone_id,
      pricingVersion: inserted.pricing_version,
      fee: { amountMinor: BigInt(inserted.fee_minor), currency: inserted.currency },
      locationProvider: inserted.location_provider,
      locationProviderReference: inserted.location_provider_reference,
      routingProvider: inserted.routing_provider,
      routingProviderReference: inserted.routing_provider_reference,
      fallbackUsed: inserted.fallback_used,
      fallbackReason: inserted.fallback_reason,
      signature,
      expiresAt: expiresAtStr,
      status: inserted.status,
      createdAt: createdAtStr,
    };
  }

  @Post('quote/:quoteId/redeem')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Redeem a delivery quote' })
  @ApiParam({ name: 'quoteId', description: 'ID of the quote to redeem' })
  @ApiResponse({ status: 200, description: 'Quote redeemed successfully' })
  @ApiResponse({ status: 409, description: 'Quote already redeemed' })
  @ApiResponse({ status: 410, description: 'Quote expired' })
  async redeemQuote(@Req() req: any, @Param('quoteId') quoteId: string, @Body() body: any) {
    const dto = validateBody(RedeemQuoteSchema, body);
    const merchantId = req.merchantId;
    const hmacSecret = process.env.HMAC_SECRET || '';

    const existing = await this.db.select().from(deliveryQuotes).where(eq(deliveryQuotes.id, quoteId)).limit(1);
    if (existing.length === 0) {
      this.metrics.recordDeliveryQuoteExpired(merchantId);
      this.metrics.recordQuoteExpired(merchantId);
      throw new QuoteExpiredError();
    }
    const quote = existing[0];
    if (quote.merchant_id !== merchantId) {
      throw new NotFoundException();
    }

    if (quote.status === 'redeemed') {
      throw new QuoteAlreadyRedeemedError();
    }

    const expiresAtStr = quote.expires_at instanceof Date ? quote.expires_at.toISOString() : quote.expires_at;
    const payload = `${quote.id}:${quote.merchant_id}:${quote.fulfillment_location_id}:${quote.road_distance_meters}:${quote.fee_minor}:${quote.currency}:${expiresAtStr}:${quote.status}`;
    const isValid = verify(payload, quote.signature, hmacSecret);
    if (!isValid) {
      throw new QuoteSignatureInvalidError();
    }

    const result = await this.db
      .update(deliveryQuotes)
      .set({
        status: 'redeemed',
        redeemedAt: new Date(),
        redeemedBy: dto.redeemedBy,
      })
      .where(and(eq(deliveryQuotes.id, quoteId), eq(deliveryQuotes.status, 'active'), gt(deliveryQuotes.expiresAt, new Date())))
      .returning();

    if (result.length === 0) {
      const refreshed = await this.db.select().from(deliveryQuotes).where(eq(deliveryQuotes.id, quoteId)).limit(1);
      if (refreshed.length === 0) {
        this.metrics.recordDeliveryQuoteExpired(merchantId);
        this.metrics.recordQuoteExpired(merchantId);
        throw new QuoteExpiredError();
      }
      if (refreshed[0].status === 'redeemed') {
        this.metrics.recordQuoteRedeemed(merchantId);
        throw new QuoteAlreadyRedeemedError();
      }
      this.metrics.recordDeliveryQuoteExpired(merchantId);
      this.metrics.recordQuoteExpired(merchantId);
      throw new QuoteExpiredError();
    }

    this.metrics.recordDeliveryQuoteRedeemed(merchantId);
    this.metrics.recordQuoteRedeemed(merchantId);

    return result[0];
  }
}
