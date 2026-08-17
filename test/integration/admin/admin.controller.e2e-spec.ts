import { AdminController } from '../../../src/modules/admin/interfaces/admin.controller';

class MockDb {
  private merchants: any[] = [];
  private fulfillmentLocations: any[] = [];
  private zones: any[] = [];
  private pricingRules: any[] = [];
  private quotes: any[] = [];
  private usage: any[] = [];
  private audit: any[] = [];

  setMerchants(merchants: any[]) {
    this.merchants = merchants;
  }

  setFulfillmentLocations(locations: any[]) {
    this.fulfillmentLocations = locations;
  }

  setZones(zones: any[]) {
    this.zones = zones;
  }

  setPricingRules(rules: any[]) {
    this.pricingRules = rules;
  }

  setQuotes(quotes: any[]) {
    this.quotes = quotes;
  }

  setUsage(usage: any[]) {
    this.usage = usage;
  }

  setAudit(audit: any[]) {
    this.audit = audit;
  }

  select() {
    const self = this;
    const builder: any = {
      _table: null as any,
      from(table: any) {
        this._table = table;
        return this;
      },
      where() {
        return this;
      },
      orderBy() {
        return this;
      },
      limit() {
        const table = this._table;
        if (!table) return Promise.resolve([]);
        const tableName = typeof table === 'string' ? table : self.getTableName(table);
        const data = self.getData(tableName);
        return Promise.resolve(data);
      },
    };
    return builder;
  }

  insert(table: any) {
    const tableName = typeof table === 'string' ? table : this.getTableName(table);
    return {
      values: (values: any) => ({
        returning: async () => {
          const record = { id: `mock-${Date.now()}`, ...values };
          if (tableName === 'merchants') this.merchants.push(record);
          else if (tableName === 'fulfillment_locations') this.fulfillmentLocations.push(record);
          else if (tableName === 'delivery_zones') this.zones.push(record);
          else if (tableName === 'delivery_pricing_rules') this.pricingRules.push(record);
          return [record];
        },
      }),
    };
  }

  update(table: any) {
    const tableName = typeof table === 'string' ? table : this.getTableName(table);
    return {
      set: (changes: any) => ({
        where: (_condition: any) => ({
          returning: async () => {
            const collection = tableName === 'merchants' ? this.merchants : tableName === 'fulfillment_locations' ? this.fulfillmentLocations : tableName === 'delivery_zones' ? this.zones : this.pricingRules;
            if (collection.length > 0) {
              collection[0] = { ...collection[0], ...changes };
              return [collection[0]];
            }
            return [];
          },
        }),
      }),
    };
  }

  delete(table: any) {
    const tableName = typeof table === 'string' ? table : this.getTableName(table);
    return {
      where: (_condition: any) => {
        const collection = tableName === 'merchants' ? this.merchants : tableName === 'fulfillment_locations' ? this.fulfillmentLocations : tableName === 'delivery_zones' ? this.zones : this.pricingRules;
        if (collection.length > 0) {
          collection.shift();
        }
        return this;
      },
    };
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
    return 'merchants';
  }

  getData(tableName: string) {
    const data = {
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

describe('Admin controller (integration)', () => {
  let controller: AdminController;
  let mockDb: MockDb;

  beforeEach(() => {
    mockDb = new MockDb();
    controller = new AdminController(mockDb as any, {
      rotate: async () => ({ keyPrefix: 'test', apiKey: 'test-key' }),
    } as any, {
      invalidateCache: async () => {},
    } as any);
  });

  describe('merchants', () => {
    it('should create a merchant', async () => {
      const dto = {
        name: 'Test Merchant',
        defaultCountryCode: 'US',
        defaultCurrency: 'USD',
        distanceUnit: 'meters',
      };

      const result = await controller.createMerchant(dto as any);
      expect(result.name).toBe('Test Merchant');
      expect(result.defaultCurrency).toBe('USD');
    });

    it('should list merchants', async () => {
      mockDb.setMerchants([{ id: 'merchant-1', name: 'Test Merchant' }]);
      const result = await controller.listMerchants({ merchantId: 'merchant-1' } as any);
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Test Merchant');
    });

    it('should get merchant by ID', async () => {
      mockDb.setMerchants([{ id: 'merchant-1', name: 'Test Merchant' }]);
      const result = await controller.getMerchant('merchant-1');
      expect(result.name).toBe('Test Merchant');
    });

    it('should update merchant', async () => {
      mockDb.setMerchants([{ id: 'merchant-1', name: 'Old Name' }]);
      const result = await controller.updateMerchant('merchant-1', { name: 'New Name' } as any);
      expect(result.name).toBe('New Name');
    });

    it('should delete merchant', async () => {
      mockDb.setMerchants([{ id: 'merchant-1', name: 'Test Merchant' }]);
      await controller.deleteMerchant('merchant-1');
      expect(mockDb['merchants']).toHaveLength(0);
    });
  });

  describe('fulfillment locations', () => {
    it('should create fulfillment location', async () => {
      const dto = {
        name: 'Main Warehouse',
        formattedAddress: '123 Main St',
        location: { latitude: 4.8, longitude: 7.0 },
        isDefault: true,
        status: 'active' as const,
      };

      const result = await controller.createFulfillmentLocation('merchant-1', dto);
      expect(result.name).toBe('Main Warehouse');
    });

    it('should list fulfillment locations', async () => {
      mockDb.setFulfillmentLocations([{ id: 'fl-1', merchantId: 'merchant-1', name: 'Main Warehouse' }]);
      const result = await controller.listFulfillmentLocations('merchant-1');
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Main Warehouse');
    });
  });

  describe('zones', () => {
    it('should create zone', async () => {
      const dto = {
        name: 'Zone 1',
        zoneType: 'distance' as const,
        priority: 1,
        minDistanceMeters: 1000,
        maxDistanceMeters: 5000,
      };

      const result = await controller.createZone('merchant-1', dto as any);
      expect(result.name).toBe('Zone 1');
    });

    it('should list zones', async () => {
      mockDb.setZones([{ id: 'zone-1', merchantId: 'merchant-1', name: 'Zone 1', priority: 1 }]);
      const result = await controller.listZones('merchant-1');
      expect(result).toHaveLength(1);
    });
  });

  describe('pricing rules', () => {
    it('should create pricing rule', async () => {
      const dto = {
        pricingVersion: 1,
        minDistanceMeters: 1000,
        maxDistanceMeters: 5000,
        feeMinor: 2000,
        currency: 'USD',
        effectiveFrom: new Date().toISOString(),
      };

      const result = await controller.createPricingRule('merchant-1', dto);
      expect(result.feeMinor).toBe(2000);
      expect(result.currency).toBe('USD');
    });

    it('should list pricing rules', async () => {
      mockDb.setPricingRules([{ id: 'rule-1', merchantId: 'merchant-1', feeMinor: 2000 }]);
      const result = await controller.listPricingRules('merchant-1');
      expect(result).toHaveLength(1);
    });
  });

  describe('quotes and usage', () => {
    it('should get quote audit chain', async () => {
      mockDb.setQuotes([{ id: 'quote-1', merchantId: 'merchant-1' }]);
      const result = await controller.getQuote({ merchantId: 'merchant-1' } as any, 'quote-1');
      expect(result?.quote.id).toBe('quote-1');
    });

    it('should return null for non-existent quote', async () => {
      const result = await controller.getQuote({ merchantId: 'merchant-1' } as any, 'non-existent');
      expect(result).toBeNull();
    });

    it('should return delivery test message', async () => {
      const result = await controller.deliveryTest({ merchantId: 'merchant-1' } as any);
      expect(result.merchantId).toBe('merchant-1');
      expect(result.message).toBeDefined();
    });

    it('should return provider usage', async () => {
      mockDb.setUsage([{ merchantId: 'merchant-1', provider: 'google', capability: 'routing', day: '2025-01-01', callCount: 10 }]);
      const result = await controller.getUsage('merchant-1', 'google', '2025-01-01');
      expect(result).toHaveLength(1);
    });
  });
});