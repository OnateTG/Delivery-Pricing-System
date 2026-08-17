import { DeliveryController } from '../../../src/modules/delivery/interfaces/delivery.controller';
import { RouteService } from '../../../src/modules/routing/application/route.service';
import { ZoneEngine } from '../../../src/modules/delivery/application/zone.engine';
import { PricingEngine } from '../../../src/modules/delivery/application/pricing.engine';
import { QuoteService, CreateQuoteInput } from '../../../src/modules/delivery/application/quote.service';
import { RoutingProvider } from '../../../src/modules/routing/infrastructure/providers/routing-provider.interface';
import { OutsideServiceAreaError, RoutingFailedError } from '../../../src/shared/errors/provider.errors';
import { QuoteExpiredError, QuoteAlreadyRedeemedError, QuoteSignatureInvalidError } from '../../../src/shared/errors/quote.errors';
import { NotFoundException } from '@nestjs/common';
import { sign } from '../../../src/shared/utils/hmac';

process.env.HMAC_SECRET = 'test-secret';

function camelToSnake(obj: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    const snakeKey = key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
    result[snakeKey] = value;
  }
  return result;
}

class MockRoutingProvider implements RoutingProvider {
  readonly name = 'mock';
  readonly capabilities = {
    autocomplete: false,
    geocoding: false,
    reverseGeocoding: false,
    addressValidation: false,
    routing: true,
    routeMatrix: false,
  };

  async calculateRoute(_req: any): Promise<any> {
    return {
      distanceMeters: 8400,
      straightLineDistanceMeters: 7200,
      durationSeconds: 1200,
      origin: _req.origin,
      destination: _req.destination,
      provider: this.name,
      providerReference: 'mock-route-ref',
      status: 'ok',
      routingProfile: _req.routingProfile ?? 'pricing',
      trafficModel: 'TRAFFIC_UNAWARE',
    };
  }
}

class MockProviderRegistry {
  constructor(private readonly defaultProvider: RoutingProvider) {}

  register(_provider: RoutingProvider) {}
  get(_name: string) { return this.defaultProvider; }
  has(_name: string) { return true; }
  list() { return [this.defaultProvider]; }
  onModuleInit() {}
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
        maxDistanceMeters: 10000,
        fulfillmentLocationId: _fulfillmentLocationId,
        notes: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      distanceFromOriginMeters: _roadDistanceMeters,
    };
  }
}

class MockPricingEngine {
  async price(_merchantId: string, _zoneId: string | null, _roadDistanceMeters: number, _pricingVersion: number) {
    return {
      fee: { amountMinor: 2000n, currency: 'USD' },
      rule: {
        id: 'rule-1',
        merchantId: _merchantId,
        zoneId: _zoneId,
        pricingVersion: _pricingVersion,
        minDistanceMeters: 1000,
        maxDistanceMeters: 10000,
        feeMinor: 2000,
        currency: 'USD',
        effectiveFrom: new Date(),
        effectiveTo: null,
        createdAt: new Date(),
      },
    };
  }
}

class QueryBuilder {
  constructor(private results: any[], private tableName?: string) {}

  from(table: any) {
    return new QueryBuilder(this.results, table?.name || this.tableName);
  }

  where(_condition: any) {
    return this;
  }

  orderBy(_order: any) {
    return this;
  }

  async limit(_count: number) {
    return this.results;
  }
}

class MockDb {
  organizations: any[] = [];
  merchants: any[] = [];
  fulfillmentLocations: any[] = [];
  zones: any[] = [];
  pricingRules: any[] = [];
  quotes: any[] = [];
  usage: any[] = [];
  audit: any[] = [];
  private nextId = 1;
  private updateLock = false;

  setQuotes(quotes: any[]) {
    this.quotes = quotes;
  }

  setFulfillmentLocations(locations: any[]) {
    this.fulfillmentLocations = locations;
  }

  select() {
    const self = this;
    const builder: any = {
      _table: null as any,
      from(table: any) {
        this._table = table;
        return this;
      },
      where(_condition: any) {
        return this;
      },
      orderBy(_order: any) {
        return this;
      },
      async limit(_count: number) {
        const table = this._table;
        if (!table) return Promise.resolve([]);
        const tableName = typeof table === 'string' ? table : self.getTableName(table);
        return Promise.resolve(self.getData(tableName));
      },
    };
    return builder;
  }

  insert(_table: any) {
    const self = this;
    return {
      values: (values: any) => {
        const record = Array.isArray(values) ? values[0] : values;
        const camelRecord = { id: `quote-${self.nextId++}`, ...record };
        const snakeRecord = camelToSnake(camelRecord);
        self.quotes.push(snakeRecord);
        return {
          returning: () => [snakeRecord],
        };
      },
    };
  }

  update(_table: any) {
    const self = this;
    return {
      set: (changes: any) => {
        const snakeChanges = camelToSnake(changes);
        return {
          where: (_condition: any) => ({
            returning: async () => {
              while (self.updateLock) {
                await new Promise((resolve) => setTimeout(resolve, 10));
              }
              self.updateLock = true;
              try {
                const now = new Date();
                const idx = self.quotes.findIndex((q: any) => q.status === 'active' && new Date(q.expires_at) > now);
                if (idx >= 0) {
                  const existing = self.quotes[idx];
                  self.quotes[idx] = { ...existing, ...snakeChanges, signature: existing.signature };
                  return [self.quotes[idx]];
                }
                return [];
              } finally {
                self.updateLock = false;
              }
            },
          }),
        };
      },
    };
  }

  transaction(callback: (tx: any) => Promise<any>) {
    return callback(this);
  }

  getTableName(table: any): string {
    if (!table || typeof table !== 'object') return '';
    const keys = Object.keys(table);
    if (keys.includes('status') && keys.includes('expiresAt')) return 'delivery_quotes';
    if (keys.includes('zoneType')) return 'delivery_zones';
    if (keys.includes('pricingVersion') && keys.includes('feeMinor')) return 'delivery_pricing_rules';
    if (keys.includes('provider') && keys.includes('capability')) return 'provider_usage_daily';
    if (keys.includes('latencyMs')) return 'provider_call_audit';
    if (keys.includes('merchantId')) return 'fulfillment_locations';
    if (keys.includes('description') && keys.includes('status') && !keys.includes('merchantId')) return 'organizations';
    return 'merchants';
  }

  getData(tableName: string) {
    const data = {
      organizations: this.organizations,
      merchants: this.merchants,
      fulfillment_locations: this.fulfillmentLocations,
      delivery_zones: this.zones,
      delivery_pricing_rules: this.pricingRules,
      delivery_quotes: this.quotes,
      provider_usage_daily: this.usage,
      provider_call_audit: this.audit,
    }[tableName] || [];
    return data;
  }
}

describe('Delivery controller (integration)', () => {
  let controller: DeliveryController;
  let mockProvider: MockRoutingProvider;
  let mockDb: MockDb;

  beforeEach(() => {
    mockProvider = new MockRoutingProvider();
    const providerRegistry = new MockProviderRegistry(mockProvider) as any;
    const metrics = {
      recordRouteRequested: () => {},
      recordRouteSuccess: () => {},
      recordRouteFailure: () => {},
      recordRouteCacheHit: () => {},
      recordHttpRequestDuration: () => {},
      recordDeliveryQuoteRequested: () => {},
      recordDeliveryQuoteCreated: () => {},
      recordDeliveryQuoteFailed: () => {},
      recordDeliveryQuoteExpired: () => {},
      recordDeliveryQuoteRedeemed: () => {},
      recordDeliveryOutsideServiceArea: () => {},
      recordQuoteCreated: () => {},
      recordQuoteRedeemed: () => {},
      recordQuoteExpired: () => {},
      recordProviderCall: () => {},
    } as any;
    const routeService = new RouteService(providerRegistry, metrics, {
      get: async () => null,
      set: async () => {},
      del: async () => {},
      delPattern: async () => {},
      getVersion: async () => '0',
      incrementVersion: async () => '0',
    } as any, {
      getState: async () => null,
      setState: async () => {},
      incrementFailure: async () => 0,
      resetFailures: async () => {},
    } as any);
    const zoneEngine = new MockZoneEngine() as any;
    const pricingEngine = new MockPricingEngine() as any;
    mockDb = new MockDb();
    mockDb.setFulfillmentLocations([{ id: '00000000-0000-0000-0000-000000000001', merchantId: 'merchant-1', name: 'Test Location', provider: 'mock', providerReference: 'ref' }]);
    const quoteService = new QuoteService(zoneEngine, pricingEngine, metrics);
    controller = new DeliveryController(routeService, zoneEngine, pricingEngine, quoteService, metrics, mockDb as any);
  });

  describe('createQuote', () => {
    it('should create a quote with route, zone, and pricing', async () => {
      const dto = {
        fulfillmentLocationId: '00000000-0000-0000-0000-000000000001',
        destination: { latitude: 4.85, longitude: 7.05 },
        destinationFormattedAddress: '456 Oak Avenue',
      };

      const req = { merchantId: 'merchant-1' };
      const quote = await controller.createQuote(req, dto);

      expect(quote.merchantId).toBe('merchant-1');
      expect(quote.roadDistanceMeters).toBe(8400);
      expect(quote.fee.amountMinor).toBe(2000n);
      expect(quote.fee.currency).toBe('USD');
      expect(quote.status).toBe('active');
      expect(quote.signature).toBeDefined();
    });

    it('should throw RoutingFailedError when route fails', async () => {
      const failingProvider = new MockRoutingProvider();
      failingProvider.calculateRoute = async () => {
        throw new Error('Route failed');
      };
      const providerRegistry = new MockProviderRegistry(failingProvider) as any;
      const metrics = {
        recordRouteRequested: () => {},
        recordRouteSuccess: () => {},
        recordRouteFailure: () => {},
        recordRouteCacheHit: () => {},
        recordHttpRequestDuration: () => {},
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
      const routeService = new RouteService(providerRegistry, metrics, {
        get: async () => null,
        set: async () => {},
        del: async () => {},
        delPattern: async () => {},
        getVersion: async () => '0',
        incrementVersion: async () => '0',
      } as any, {
        getState: async () => null,
        setState: async () => {},
        incrementFailure: async () => 0,
        resetFailures: async () => {},
      } as any);
      const zoneEngine = new MockZoneEngine() as any;
      const pricingEngine = new MockPricingEngine() as any;
      const quoteService = new QuoteService(zoneEngine, pricingEngine, metrics);
      controller = new DeliveryController(routeService, zoneEngine, pricingEngine, quoteService, metrics, mockDb as any);

      const dto = {
        fulfillmentLocationId: '00000000-0000-0000-0000-000000000001',
        destination: { latitude: 4.85, longitude: 7.05 },
        destinationFormattedAddress: '456 Oak Avenue',
      };

      const req = { merchantId: 'merchant-1' };
      await expect(controller.createQuote(req, dto)).rejects.toThrow(RoutingFailedError);
    });
  });

  describe('redeemQuote', () => {
    const makeQuote = (overrides: any = {}) => {
      const expiresAt = new Date(Date.now() + 60 * 1000).toISOString();
      const base = {
        id: 'quote-1',
        merchant_id: 'merchant-1',
        fulfillment_location_id: 'fl-1',
        status: 'active',
        expires_at: expiresAt,
        road_distance_meters: 8400,
        fee_minor: 2000,
        currency: 'USD',
        ...overrides,
      };
      const payload = `${base.id}:${base.merchant_id}:${base.fulfillment_location_id}:${base.road_distance_meters}:${base.fee_minor}:${base.currency}:${base.expires_at}:${base.status}`;
      return { ...base, signature: sign(payload, 'test-secret') };
    };

    it('should redeem an active quote', async () => {
      mockDb.setQuotes([makeQuote()]);

      const req = { merchantId: 'merchant-1' };
      const result = await controller.redeemQuote(req, 'quote-1', {});

      expect(result.status).toBe('redeemed');
      expect(result.redeemed_at).toBeDefined();
    });

    it('should throw QuoteAlreadyRedeemedError for already redeemed quote', async () => {
      mockDb.setQuotes([makeQuote({ status: 'redeemed' })]);

      const req = { merchantId: 'merchant-1' };
      await expect(controller.redeemQuote(req, 'quote-1', {})).rejects.toThrow(QuoteAlreadyRedeemedError);
    });

    it('should throw QuoteExpiredError for expired quote', async () => {
      mockDb.setQuotes([makeQuote({ expires_at: new Date(Date.now() - 60 * 1000).toISOString() })]);

      const req = { merchantId: 'merchant-1' };
      await expect(controller.redeemQuote(req, 'quote-1', {})).rejects.toThrow(QuoteExpiredError);
    });

    it('should throw NotFoundException for cross-tenant quote redemption', async () => {
      mockDb.setQuotes([makeQuote({ merchant_id: 'merchant-2' })]);

      const req = { merchantId: 'merchant-1' };
      await expect(controller.redeemQuote(req, 'quote-1', {})).rejects.toThrow(NotFoundException);
    });

    it('should throw QuoteSignatureInvalidError for tampered signature', async () => {
      const quote = makeQuote();
      quote.signature = 'tampered-signature';
      mockDb.setQuotes([quote]);

      const req = { merchantId: 'merchant-1' };
      await expect(controller.redeemQuote(req, 'quote-1', {})).rejects.toThrow(QuoteSignatureInvalidError);
    });

    it('should handle concurrent redemption atomically', async () => {
      mockDb.setQuotes([makeQuote()]);

      const req = { merchantId: 'merchant-1' };
      const results = await Promise.allSettled([
        controller.redeemQuote(req, 'quote-1', { redeemedBy: 'order-1' }),
        controller.redeemQuote(req, 'quote-1', { redeemedBy: 'order-2' }),
      ]);

      const redeemed = results.filter((r) => r.status === 'fulfilled' && r.value && r.value.status === 'redeemed');
      expect(redeemed).toHaveLength(1);
    });
  });
});
