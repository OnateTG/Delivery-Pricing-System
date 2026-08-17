import { PricingEngine } from '../../../src/modules/delivery/application/pricing.engine';
import type { DeliveryPricingRule } from '../../../src/infrastructure/database/schema/delivery-pricing-rules';

describe('PricingEngine', () => {
  const createRule = (overrides: Partial<DeliveryPricingRule> = {}): DeliveryPricingRule => ({
    id: 'rule-1',
    merchantId: 'merchant-1',
    zoneId: 'zone-1',
    pricingVersion: 1,
    priority: 0,
    minDistanceMeters: 1000,
    maxDistanceMeters: 5000,
    feeMinor: 2000,
    currency: 'USD',
    effectiveFrom: new Date(),
    effectiveTo: null,
    createdAt: new Date(),
    ...overrides,
  });

  describe('price', () => {
    it('should return fee for matching zone rule', async () => {
      const rule = createRule();
      const mockDb = {
        select: () => ({
          from: () => ({
            where: () => ({
              orderBy: () => ({
                limit: () => Promise.resolve([rule]),
              }),
            }),
          }),
        }),
      };

      const pricingEngine = new PricingEngine();
      const result = await pricingEngine.price('merchant-1', 'zone-1', 2500, 1, mockDb as any);

      expect(result.fee.amountMinor).toBe(2000n);
      expect(result.fee.currency).toBe('USD');
      expect(result.rule).toBe(rule);
    });

    it('should fallback to fallback rule when no zone rule matches', async () => {
      const fallbackRule = createRule({ zoneId: null, id: 'fallback-1' });
      let callCount = 0;
      const mockDb = {
        select: () => ({
          from: () => ({
            where: () => {
              callCount++;
              if (callCount === 1) {
                return { orderBy: () => ({ limit: () => Promise.resolve([]) }) };
              }
              return { orderBy: () => ({ limit: () => Promise.resolve([fallbackRule]) }) };
            },
          }),
        }),
      };

      const pricingEngine = new PricingEngine();
      const result = await pricingEngine.price('merchant-1', 'zone-1', 2500, 1, mockDb as any);

      expect(result.fee.amountMinor).toBe(2000n);
      expect(result.fee.currency).toBe('USD');
      expect(result.rule).toBe(fallbackRule);
    });

    it('should throw error when no rule matches', async () => {
      let callCount = 0;
      const mockDb = {
        select: () => ({
          from: () => ({
            where: () => {
              callCount++;
              return { orderBy: () => ({ limit: () => Promise.resolve([]) }) };
            },
          }),
        }),
      };

      const pricingEngine = new PricingEngine();
      await expect(pricingEngine.price('merchant-1', 'zone-1', 2500, 1, mockDb as any)).rejects.toThrow(
        'No pricing rule found for zone',
      );
    });
  });
});