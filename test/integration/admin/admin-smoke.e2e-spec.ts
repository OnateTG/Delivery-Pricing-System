import { AdminController } from '../../../src/modules/admin/interfaces/admin.controller';

class MockDb {
  private organizations: any[] = [];
  private merchants: any[] = [];
  private fulfillmentLocations: any[] = [];
  private zones: any[] = [];
  private pricingRules: any[] = [];
  private quotes: any[] = [];
  private usage: any[] = [];
  private audit: any[] = [];

  setOrganizations(organizations: any[]) {
    this.organizations = organizations;
  }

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
        return Promise.resolve(self.getData(tableName));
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
          if (tableName === 'organizations') this.organizations.push(record);
          else if (tableName === 'merchants') this.merchants.push(record);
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
            const collection = tableName === 'organizations' ? this.organizations : tableName === 'merchants' ? this.merchants : tableName === 'fulfillment_locations' ? this.fulfillmentLocations : tableName === 'delivery_zones' ? this.zones : this.pricingRules;
            const idx = collection.findIndex((item: any) => item.id === _condition);
            if (idx >= 0) {
              collection[idx] = { ...collection[idx], ...changes };
              return [collection[idx]];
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
        const collection = tableName === 'organizations' ? this.organizations : tableName === 'merchants' ? this.merchants : tableName === 'fulfillment_locations' ? this.fulfillmentLocations : tableName === 'delivery_zones' ? this.zones : this.pricingRules;
        const idx = collection.findIndex((item: any) => item.id === _condition);
        if (idx >= 0) {
          collection.splice(idx, 1);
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

describe('Admin smoke (Nigeria/Rivers)', () => {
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

  it('should create and read back an organization', async () => {
    const created = await controller.createOrganization({
      name: 'GeoPricer Nigeria Group',
      description: 'Nigerian operations',
    } as any);

    expect(created.name).toBe('GeoPricer Nigeria Group');

    mockDb.setOrganizations([created]);
    const list = await controller.listOrganizations({ merchantId: created.id, merchantRole: 'admin' } as any);
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('GeoPricer Nigeria Group');
  });

  it('should seed and read back a merchant', async () => {
    const created = await controller.createMerchant({
      name: 'GeoPricer Nigeria',
      defaultCountryCode: 'NG',
      defaultCurrency: 'NGN',
      distanceUnit: 'kilometers',
    } as any);

    expect(created.name).toBe('GeoPricer Nigeria');
    expect(created.defaultCurrency).toBe('NGN');

    mockDb.setMerchants([created]);
    const list = await controller.listMerchants({ merchantId: created.id } as any);
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('GeoPricer Nigeria');
  });

  it('should create fulfillment locations for the merchant', async () => {
    const merchant = await controller.createMerchant({
      name: 'GeoPricer Nigeria',
      defaultCountryCode: 'NG',
      defaultCurrency: 'NGN',
      distanceUnit: 'kilometers',
    } as any);

    const location = await controller.createFulfillmentLocation(merchant.id, {
      name: 'Port Harcourt Central Hub',
      formattedAddress: '15 Aba Road, Port Harcourt, Rivers State, Nigeria',
      location: { latitude: 4.8156, longitude: 7.0498 },
      isDefault: true,
      status: 'active',
    } as any);

    expect(location.name).toBe('Port Harcourt Central Hub');

    mockDb.setFulfillmentLocations([location]);
    const list = await controller.listFulfillmentLocations(merchant.id);
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('Port Harcourt Central Hub');
  });

  it('should create zones and pricing rules', async () => {
    const merchant = await controller.createMerchant({
      name: 'GeoPricer Nigeria',
      defaultCountryCode: 'NG',
      defaultCurrency: 'NGN',
      distanceUnit: 'kilometers',
    } as any);

    const zone = await controller.createZone(merchant.id, {
      name: 'Port Harcourt Core',
      zoneType: 'distance',
      priority: 10,
      minDistanceMeters: 0,
      maxDistanceMeters: 5000,
    } as any);

    expect(zone.name).toBe('Port Harcourt Core');

    const rule = await controller.createPricingRule(merchant.id, {
      pricingVersion: 1,
      minDistanceMeters: 0,
      maxDistanceMeters: 5000,
      feeMinor: 250000,
      currency: 'NGN',
      effectiveFrom: new Date().toISOString(),
    } as any);

    expect(rule.feeMinor).toBe(250000);
    expect(rule.currency).toBe('NGN');
  });

  it('should return delivery test message', async () => {
    const result = await controller.deliveryTest({ merchantId: 'merchant_dev' } as any);
    expect(result.message).toBeDefined();
  });
});