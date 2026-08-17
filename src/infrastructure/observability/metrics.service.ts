import { Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Counter, Histogram, Meter, metrics } from '@opentelemetry/api';

@Injectable()
export class MetricsService {
  private readonly meter: Meter;
  private readonly providerCallsCounter: Counter;
  private readonly providerCallsLatency: Histogram;
  private readonly providerFallbackCounter: Counter;
  private readonly quoteCreatedCounter: Counter;
  private readonly quoteRedeemedCounter: Counter;
  private readonly quoteExpiredCounter: Counter;
  private readonly cacheHitRatio: Counter;
  private readonly httpRequestDuration: Histogram;
  private readonly locationFunnelCounter: Counter;
  private readonly routeRequestedCounter: Counter;
  private readonly routeSuccessCounter: Counter;
  private readonly routeFailureCounter: Counter;
  private readonly routeCacheHitCounter: Counter;
  private readonly routeFallbackCounter: Counter;
  private readonly routeAnomalyCounter: Counter;
  private readonly deliveryQuoteRequestedCounter: Counter;
  private readonly deliveryQuoteCreatedCounter: Counter;
  private readonly deliveryQuoteFailedCounter: Counter;
  private readonly deliveryQuoteExpiredCounter: Counter;
  private readonly deliveryQuoteRedeemedCounter: Counter;
  private readonly deliveryOutsideServiceAreaCounter: Counter;

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {
    this.meter = metrics.getMeter('geopricer');

    this.providerCallsCounter = this.meter.createCounter('provider.calls.count', {
      description: 'Total provider API calls',
      unit: '1',
    });

    this.providerCallsLatency = this.meter.createHistogram('provider.calls.latency', {
      description: 'Provider call latency in milliseconds',
      unit: 'ms',
    });

    this.providerFallbackCounter = this.meter.createCounter('provider.fallback.count', {
      description: 'Provider fallback triggers',
      unit: '1',
    });

    this.quoteCreatedCounter = this.meter.createCounter('quote.created.count', {
      description: 'Delivery quotes created',
      unit: '1',
    });

    this.quoteRedeemedCounter = this.meter.createCounter('quote.redeemed.count', {
      description: 'Delivery quotes redeemed',
      unit: '1',
    });

    this.quoteExpiredCounter = this.meter.createCounter('quote.expired.count', {
      description: 'Delivery quotes expired',
      unit: '1',
    });

    this.cacheHitRatio = this.meter.createCounter('cache.hit_ratio', {
      description: 'Cache hit ratio',
      unit: '1',
    });

    this.httpRequestDuration = this.meter.createHistogram('http.request.duration', {
      description: 'HTTP request duration in milliseconds',
      unit: 'ms',
    });

    this.locationFunnelCounter = this.meter.createCounter('location.funnel', {
      description: 'Location funnel events',
      unit: '1',
    });

    this.routeRequestedCounter = this.meter.createCounter('route.requested', {
      description: 'Route calculations requested',
      unit: '1',
    });

    this.routeSuccessCounter = this.meter.createCounter('route.success', {
      description: 'Successful route calculations',
      unit: '1',
    });

    this.routeFailureCounter = this.meter.createCounter('route.failure', {
      description: 'Failed route calculations',
      unit: '1',
    });

    this.routeCacheHitCounter = this.meter.createCounter('route.cache_hit', {
      description: 'Route cache hits',
      unit: '1',
    });

    this.routeFallbackCounter = this.meter.createCounter('route.fallback', {
      description: 'Route fallback triggers',
      unit: '1',
    });

    this.routeAnomalyCounter = this.meter.createCounter('route.anomaly', {
      description: 'Route anomalies detected',
      unit: '1',
    });

    this.deliveryQuoteRequestedCounter = this.meter.createCounter('delivery.quote.requested', {
      description: 'Delivery quote requests',
      unit: '1',
    });

    this.deliveryQuoteCreatedCounter = this.meter.createCounter('delivery.quote.created', {
      description: 'Delivery quotes created',
      unit: '1',
    });

    this.deliveryQuoteFailedCounter = this.meter.createCounter('delivery.quote.failed', {
      description: 'Delivery quote failures',
      unit: '1',
    });

    this.deliveryQuoteExpiredCounter = this.meter.createCounter('delivery.quote.expired', {
      description: 'Delivery quotes expired',
      unit: '1',
    });

    this.deliveryQuoteRedeemedCounter = this.meter.createCounter('delivery.quote.redeemed', {
      description: 'Delivery quotes redeemed',
      unit: '1',
    });

    this.deliveryOutsideServiceAreaCounter = this.meter.createCounter('delivery.outside_service_area', {
      description: 'Delivery requests outside service area',
      unit: '1',
    });
  }

  recordProviderCall(provider: string, capability: string, outcome: string, latencyMs: number) {
    this.providerCallsCounter.add(1, { provider, capability, outcome });
    this.providerCallsLatency.record(latencyMs, { provider, capability });
  }

  recordProviderFallback(provider: string, capability: string, reason: string) {
    this.providerFallbackCounter.add(1, { provider, capability, reason });
  }

  recordQuoteCreated(merchantId: string, zoneId?: string) {
    this.quoteCreatedCounter.add(1, { merchant_id: merchantId, zone_id: zoneId || 'unknown' });
  }

  recordQuoteRedeemed(merchantId: string) {
    this.quoteRedeemedCounter.add(1, { merchant_id: merchantId });
  }

  recordQuoteExpired(merchantId: string) {
    this.quoteExpiredCounter.add(1, { merchant_id: merchantId });
  }

  recordCacheHit(cacheName: string, hit: boolean) {
    this.cacheHitRatio.add(1, { cache_name: cacheName, hit: hit ? 'true' : 'false' });
  }

  recordHttpRequestDuration(method: string, route: string, statusCode: number, durationMs: number) {
    this.httpRequestDuration.record(durationMs, { method, route, status_code: String(statusCode) });
  }

  recordLocationFunnel(event: 'search_started' | 'search_completed' | 'selection' | 'confirmation' | 'rejection' | 'manual_pin' | 'ambiguous') {
    this.locationFunnelCounter.add(1, { event });
  }

  recordRouteRequested() {
    this.routeRequestedCounter.add(1, {});
  }

  recordRouteSuccess() {
    this.routeSuccessCounter.add(1, {});
  }

  recordRouteFailure(reason?: string) {
    this.routeFailureCounter.add(1, { reason: reason || 'unknown' });
  }

  recordRouteCacheHit() {
    this.routeCacheHitCounter.add(1, {});
  }

  recordRouteFallback(reason?: string) {
    this.routeFallbackCounter.add(1, { reason: reason || 'unknown' });
  }

  recordRouteAnomaly(reason?: string) {
    this.routeAnomalyCounter.add(1, { reason: reason || 'unknown' });
  }

  recordDeliveryQuoteRequested() {
    this.deliveryQuoteRequestedCounter.add(1, {});
  }

  recordDeliveryQuoteCreated(merchantId: string) {
    this.deliveryQuoteCreatedCounter.add(1, { merchant_id: merchantId });
  }

  recordDeliveryQuoteFailed(merchantId: string, reason?: string) {
    this.deliveryQuoteFailedCounter.add(1, { merchant_id: merchantId, reason: reason || 'unknown' });
  }

  recordDeliveryQuoteExpired(merchantId: string) {
    this.deliveryQuoteExpiredCounter.add(1, { merchant_id: merchantId });
  }

  recordDeliveryQuoteRedeemed(merchantId: string) {
    this.deliveryQuoteRedeemedCounter.add(1, { merchant_id: merchantId });
  }

  recordDeliveryOutsideServiceArea(merchantId: string) {
    this.deliveryOutsideServiceAreaCounter.add(1, { merchant_id: merchantId });
  }
}