import { QuoteService } from '../../../src/modules/delivery/application/quote.service';
import { OutsideServiceAreaError } from '../../../src/shared/errors/provider.errors';
import type { DeliveryZone } from '../../../src/infrastructure/database/schema/delivery-zones';
import type { DeliveryPricingRule } from '../../../src/infrastructure/database/schema/delivery-pricing-rules';

function createQueryBuilder(results: any[]) {
  return {
    results,
    from() {
      return this;
    },
    where() {
      return this;
    },
    orderBy() {
      return this;
    },
    async limit() {
      return this.results;
    },
  };
}

class MockZoneEngine {
  async resolve(_merchantId: string, _fulfillmentLocationId: string | undefined, _destination: any, _roadDistanceMeters: number) {
    return {
      zone: {
        id: 'zone-1',
        merchantId: _merchantId,
        name: 'Test Zone',
        zoneType: 'distance',
        status: 'active',
        priority: 1,
        area: null,
        minDistanceMeters: 1000,
        maxDistanceMeters: 5000,
        fulfillmentLocationId: _fulfillmentLocationId,
        notes: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as DeliveryZone,
    };
  }
}

class MockPricingEngine {
  async price(_merchantId: string, _zoneId: string | null, _roadDistanceMeters: number, _pricingVersion: number) {
    return {
      fee: { amountMinor: 2000n, currency: 'USD' },
      rule: {} as DeliveryPricingRule,
    };
  }
}

describe('QuoteService', () => {
  let quoteService: QuoteService;

  beforeEach(() => {
    const mockZoneEngine = new MockZoneEngine();
    const mockPricingEngine = new MockPricingEngine();
    const metrics = {
      recordDeliveryQuoteRequested: () => {},
      recordDeliveryQuoteCreated: () => {},
      recordDeliveryQuoteFailed: () => {},
      recordDeliveryQuoteExpired: () => {},
      recordDeliveryQuoteRedeemed: () => {},
      recordDeliveryOutsideServiceArea: () => {},
      recordQuoteCreated: () => {},
      recordQuoteRedeemed: () => {},
      recordQuoteExpired: () => {},
    } as any;
    quoteService = new QuoteService(mockZoneEngine as any, mockPricingEngine as any, metrics);
  });

  describe('createQuote', () => {
    it('should create a quote with zone and pricing', async () => {
      const mockDb = {
        select: () => createQueryBuilder([{ pricingVersion: 1 }]),
      };

      const quote = await quoteService.createQuote(
        {
          merchantId: 'merchant-1',
          fulfillmentLocationId: 'fl-1',
          destination: { latitude: 4.85, longitude: 7.05 },
          destinationFormattedAddress: '456 Oak Avenue',
          routeResult: {
            distanceMeters: 2500,
            straightLineDistanceMeters: 2000,
            durationSeconds: 600,
            origin: { latitude: 4.8, longitude: 7.0 },
            destination: { latitude: 4.85, longitude: 7.05 },
            provider: 'google',
            providerReference: 'route-123',
            status: 'ok',
            routingProfile: 'pricing',
          },
          locationProvider: 'google',
          locationProviderReference: 'loc-123',
        },
        mockDb as any,
      );

      expect(quote.merchantId).toBe('merchant-1');
      expect(quote.roadDistanceMeters).toBe(2500);
      expect(quote.fee.amountMinor).toBe(2000n);
      expect(quote.fee.currency).toBe('USD');
      expect(quote.status).toBe('active');
      expect(quote.zoneId).toBe('zone-1');
    });

    it('should throw RoutingFailedError when route fails', async () => {
      const mockDb = {
        select: () => createQueryBuilder([]),
      };

      await expect(
        quoteService.createQuote(
          {
            merchantId: 'merchant-1',
            fulfillmentLocationId: 'fl-1',
            destination: { latitude: 4.85, longitude: 7.05 },
            destinationFormattedAddress: '456 Oak Avenue',
            routeResult: {
              distanceMeters: 0,
              straightLineDistanceMeters: 0,
              origin: { latitude: 4.8, longitude: 7.0 },
              destination: { latitude: 4.85, longitude: 7.05 },
              provider: 'google',
              providerReference: 'route-123',
              status: 'failed',
              routingProfile: 'pricing',
              failureReason: 'No route found',
            },
            locationProvider: 'google',
            locationProviderReference: 'loc-123',
          },
          mockDb as any,
        ),
      ).rejects.toThrow();
    });
  });
});