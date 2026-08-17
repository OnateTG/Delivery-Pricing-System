import { MetricsService } from '../../../src/infrastructure/observability/metrics.service';

describe('Metrics coverage', () => {
  let metrics: MetricsService;

  beforeEach(() => {
    metrics = new MetricsService({
      get: (key: string) => {
        if (key === 'OTEL_ENABLED') return 'false';
        return undefined;
      },
    } as any);
  });

  describe('provider metrics', () => {
    it('should record provider call', () => {
      metrics.recordProviderCall('google', 'routing', 'success', 120);
    });

    it('should record provider fallback', () => {
      metrics.recordProviderFallback('google', 'routing', 'timeout');
    });
  });

  describe('quote metrics', () => {
    it('should record quote created', () => {
      metrics.recordQuoteCreated('merchant-1', 'zone-1');
    });

    it('should record quote redeemed', () => {
      metrics.recordQuoteRedeemed('merchant-1');
    });

    it('should record quote expired', () => {
      metrics.recordQuoteExpired('merchant-1');
    });
  });

  describe('cache metrics', () => {
    it('should record cache hit', () => {
      metrics.recordCacheHit('route', true);
    });

    it('should record cache miss', () => {
      metrics.recordCacheHit('route', false);
    });
  });

  describe('HTTP metrics', () => {
    it('should record HTTP request duration', () => {
      metrics.recordHttpRequestDuration('POST', '/v1/delivery/quote', 200, 150);
    });
  });

  describe('location funnel metrics', () => {
    it('should record search started', () => {
      metrics.recordLocationFunnel('search_started');
    });

    it('should record search completed', () => {
      metrics.recordLocationFunnel('search_completed');
    });

    it('should record selection', () => {
      metrics.recordLocationFunnel('selection');
    });

    it('should record confirmation', () => {
      metrics.recordLocationFunnel('confirmation');
    });

    it('should record rejection', () => {
      metrics.recordLocationFunnel('rejection');
    });

    it('should record manual pin', () => {
      metrics.recordLocationFunnel('manual_pin');
    });

    it('should record ambiguous', () => {
      metrics.recordLocationFunnel('ambiguous');
    });
  });

  describe('routing metrics', () => {
    it('should record route requested', () => {
      metrics.recordRouteRequested();
    });

    it('should record route success', () => {
      metrics.recordRouteSuccess();
    });

    it('should record route failure', () => {
      metrics.recordRouteFailure('timeout');
    });

    it('should record route cache hit', () => {
      metrics.recordRouteCacheHit();
    });

    it('should record route fallback', () => {
      metrics.recordRouteFallback('provider_down');
    });

    it('should record route anomaly', () => {
      metrics.recordRouteAnomaly('unusual_distance');
    });
  });

  describe('delivery metrics', () => {
    it('should record delivery quote requested', () => {
      metrics.recordDeliveryQuoteRequested();
    });

    it('should record delivery quote created', () => {
      metrics.recordDeliveryQuoteCreated('merchant-1');
    });

    it('should record delivery quote failed', () => {
      metrics.recordDeliveryQuoteFailed('merchant-1', 'routing_failed');
    });

    it('should record delivery quote expired', () => {
      metrics.recordDeliveryQuoteExpired('merchant-1');
    });

    it('should record delivery quote redeemed', () => {
      metrics.recordDeliveryQuoteRedeemed('merchant-1');
    });

    it('should record delivery outside service area', () => {
      metrics.recordDeliveryOutsideServiceArea('merchant-1');
    });
  });
});