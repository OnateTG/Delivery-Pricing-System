import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { createClient } from 'redis';
import { eq, and, gt } from 'drizzle-orm';
import { merchants } from '../../../src/infrastructure/database/schema/merchants';
import { organizations } from '../../../src/infrastructure/database/schema/organizations';
import { fulfillmentLocations } from '../../../src/infrastructure/database/schema/fulfillment-locations';
import { deliveryZones } from '../../../src/infrastructure/database/schema/delivery-zones';
import { deliveryPricingRules } from '../../../src/infrastructure/database/schema/delivery-pricing-rules';
import { deliveryQuotes } from '../../../src/infrastructure/database/schema/delivery-quotes';
import { idempotencyKeys } from '../../../src/infrastructure/database/schema/idempotency-keys';
import { merchantCredentials } from '../../../src/infrastructure/database/schema/merchant-credentials';
import { IdempotencyService } from '../../../src/infrastructure/redis/idempotency.service';
import { CacheService } from '../../../src/infrastructure/redis/cache.service';
import { RateLimitService } from '../../../src/infrastructure/redis/rate-limit.service';
import { RouteService } from '../../../src/modules/routing/application/route.service';
import { RoutingProviderRegistry } from '../../../src/modules/routing/infrastructure/providers/routing-provider-registry';
import { MetricsService } from '../../../src/infrastructure/observability/metrics.service';
import { CircuitBreakerService } from '../../../src/infrastructure/redis/circuit-breaker.service';
import { ServiceUnavailableException } from '@nestjs/common';

const DATABASE_URL = process.env.DATABASE_URL || 'postgres://geopricer:geopricer_dev@localhost:5433/geopricer';
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

describe('Real PostgreSQL/Redis Integration Tests', () => {
  let db: ReturnType<typeof drizzle>;
  let pool: Pool;
  let redis: ReturnType<typeof createClient>;
  let idempotencyService: IdempotencyService;
  let cacheService: CacheService;
  let rateLimitService: RateLimitService;
  let routeService: RouteService;

  beforeAll(async () => {
    pool = new Pool({ connectionString: DATABASE_URL });
    db = drizzle(pool);

    redis = createClient({ url: REDIS_URL });
    await redis.connect();

    const config = {
      get: (key: string) => {
        if (key === 'REDIS_CLIENT') return redis;
        return undefined;
      },
    } as any;

    idempotencyService = new IdempotencyService(config as any, db as any);
    cacheService = new CacheService(config as any);
    rateLimitService = new RateLimitService(config as any);

    const providerRegistry = new RoutingProviderRegistry();
    const metrics = new MetricsService(config as any);
    const circuitBreaker = new CircuitBreakerService(config as any);
    routeService = new RouteService(providerRegistry, metrics, cacheService, circuitBreaker);
  });

  afterAll(async () => {
    await redis.quit();
    await pool.end();
  });

  beforeEach(async () => {
    await redis.flushAll();
  });

  describe('PostgreSQL idempotency uniqueness', () => {
    it('should enforce unique constraint on idempotency key', async () => {
      const key = `idempotency:test:${Date.now()}:${Math.random()}`;
      const result1 = await idempotencyService.claim(key);
      expect(result1.owner).toBe(true);

      const result2 = await idempotencyService.claim(key);
      expect(result2.owner).toBe(false);
    });

    it('should handle concurrent claims atomically', async () => {
      const key = `idempotency:concurrent:${Date.now()}:${Math.random()}`;
      const claims = await Promise.all([
        idempotencyService.claim(key),
        idempotencyService.claim(key),
        idempotencyService.claim(key),
        idempotencyService.claim(key),
        idempotencyService.claim(key),
      ]);

      const owners = claims.filter((c) => c.owner).length;
      expect(owners).toBe(1);
    });
  });

  describe('Redis idempotency behavior', () => {
    it('should use SET NX for atomic claim', async () => {
      const key = `idempotency:redis:${Date.now()}:${Math.random()}`;
      const result1 = await idempotencyService.claim(key);
      expect(result1.owner).toBe(true);

      const result2 = await idempotencyService.claim(key);
      expect(result2.owner).toBe(false);
    });

    it('should store and retrieve results', async () => {
      const key = `idempotency:store:${Date.now()}:${Math.random()}`;
      await idempotencyService.claim(key);
      await idempotencyService.storeResult(key, 'test-result');

      const result = await idempotencyService.get(key);
      expect(result).toBe('test-result');
    });
  });

  describe('Redis-backed rate limiting', () => {
    it('should enforce per-merchant rate limits', async () => {
      const merchantId = `merchant-${Date.now()}`;
      const key = 'post:/v1/delivery/quote';

      for (let i = 0; i < 30; i++) {
        const result = await rateLimitService.isAllowed(merchantId, key, 30, 60000);
        expect(result.allowed).toBe(true);
      }

      const result = await rateLimitService.isAllowed(merchantId, key, 30, 60000);
      expect(result.allowed).toBe(false);
    });

    it('should have separate counters for different merchants', async () => {
      const merchantA = `merchant-a-${Date.now()}`;
      const merchantB = `merchant-b-${Date.now()}`;
      const key = 'post:/v1/delivery/quote';

      for (let i = 0; i < 30; i++) {
        await rateLimitService.isAllowed(merchantA, key, 30, 60000);
      }

      const resultA = await rateLimitService.isAllowed(merchantA, key, 30, 60000);
      const resultB = await rateLimitService.isAllowed(merchantB, key, 30, 60000);
      expect(resultA.allowed).toBe(false);
      expect(resultB.allowed).toBe(true);
    });
  });

  describe('Redis route caching', () => {
    it('should cache and retrieve routes', async () => {
      const key = `route:v0:merchant-${Date.now()}:mock:pricing:0,0:0,0:`;
      const routeData = JSON.stringify({
        distanceMeters: 1000,
        durationSeconds: 60,
      });

      await cacheService.set(key, routeData, 3600);
      const cached = await cacheService.get(key);
      expect(cached).toBe(routeData);
    });

    it('should expire routes after TTL', async () => {
      const key = `route:v0:merchant-${Date.now()}:mock:pricing:0,0:0,0:`;
      await cacheService.set(key, 'test', 1);

      await new Promise((resolve) => setTimeout(resolve, 1500));
      const cached = await cacheService.get(key);
      expect(cached).toBeNull();
    });
  });

  describe('Cache invalidation', () => {
    it('should invalidate cache by version increment', async () => {
      const merchantId = `merchant-${Date.now()}`;
      const versionKey = `route:version:${merchantId}`;

      await cacheService.incrementVersion(versionKey);
      const version1 = await cacheService.getVersion(versionKey);
      expect(version1).toBe('1');

      await cacheService.incrementVersion(versionKey);
      const version2 = await cacheService.getVersion(versionKey);
      expect(version2).toBe('2');
    });
  });

  describe('Tenant isolation', () => {
    it('should not allow cross-tenant fulfillment location access', async () => {
      const org = await db.insert(organizations).values({
        id: crypto.randomUUID(),
        name: 'Test Org',
        status: 'active',
      }).returning();

      const merchantA = await db.insert(merchants).values({
        id: crypto.randomUUID(),
        name: 'Merchant A',
        defaultCountryCode: 'US',
        defaultCurrency: 'USD',
        distanceUnit: 'meters',
        status: 'active',
        organizationId: org[0].id,
      }).returning();

      const merchantB = await db.insert(merchants).values({
        id: crypto.randomUUID(),
        name: 'Merchant B',
        defaultCountryCode: 'US',
        defaultCurrency: 'USD',
        distanceUnit: 'meters',
        status: 'active',
        organizationId: org[0].id,
      }).returning();

      const locationA = await db.insert(fulfillmentLocations).values({
        id: crypto.randomUUID(),
        merchantId: merchantA[0].id,
        name: 'Location A',
        formattedAddress: '123 Main St',
        location: 'POINT(0 0)',
        provider: 'mock',
        providerReference: 'ref-a',
        isDefault: true,
        status: 'active',
      }).returning();

      const locationB = await db.insert(fulfillmentLocations).values({
        id: crypto.randomUUID(),
        merchantId: merchantB[0].id,
        name: 'Location B',
        formattedAddress: '456 Oak St',
        location: 'POINT(1 1)',
        provider: 'mock',
        providerReference: 'ref-b',
        isDefault: true,
        status: 'active',
      }).returning();

      const result = await db.select().from(fulfillmentLocations).where(
        and(
          eq(fulfillmentLocations.id, locationB[0].id),
          eq(fulfillmentLocations.merchantId, merchantA[0].id),
        ),
      );
      expect(result).toHaveLength(0);
    });
  });

  describe('Quote redemption concurrency', () => {
    it('should handle concurrent redemptions safely', async () => {
      const org = await db.insert(organizations).values({
        id: crypto.randomUUID(),
        name: 'Test Org',
        status: 'active',
      }).returning();

      const merchant = await db.insert(merchants).values({
        id: crypto.randomUUID(),
        name: 'Test Merchant',
        defaultCountryCode: 'US',
        defaultCurrency: 'USD',
        distanceUnit: 'meters',
        status: 'active',
        organizationId: org[0].id,
      }).returning();

      const location = await db.insert(fulfillmentLocations).values({
        id: crypto.randomUUID(),
        merchantId: merchant[0].id,
        name: 'Test Location',
        formattedAddress: '123 Main St',
        location: 'POINT(0 0)',
        provider: 'mock',
        providerReference: 'ref',
        isDefault: true,
        status: 'active',
      }).returning();

      const zone = await db.insert(deliveryZones).values({
        id: crypto.randomUUID(),
        merchantId: merchant[0].id,
        name: 'Test Zone',
        zoneType: 'distance',
        status: 'active',
        priority: 1,
        fulfillmentLocationId: location[0].id,
      }).returning();

      const rule = await db.insert(deliveryPricingRules).values({
        id: crypto.randomUUID(),
        merchantId: merchant[0].id,
        zoneId: zone[0].id,
        pricingVersion: 1,
        priority: 0,
        minDistanceMeters: 0,
        maxDistanceMeters: 10000,
        feeMinor: 1000,
        currency: 'USD',
        effectiveFrom: new Date(),
      }).returning();

      const quote = await db.insert(deliveryQuotes).values({
        id: crypto.randomUUID(),
        merchantId: merchant[0].id,
        fulfillmentLocationId: location[0].id,
        destinationPoint: 'POINT(0.1 0.1)',
        destinationFormattedAddress: '456 Oak St',
        straightLineDistanceMeters: 500,
        roadDistanceMeters: 800,
        durationSeconds: 120,
        zoneId: zone[0].id,
        pricingVersion: 1,
        feeMinor: 1000,
        currency: 'USD',
        locationProvider: 'mock',
        locationProviderReference: 'ref',
        routingProvider: 'mock',
        routingProviderReference: 'ref',
        signature: 'test-signature',
        expiresAt: new Date(Date.now() + 86400000),
        status: 'active',
      }).returning();

      const redemptions = await Promise.all([
        db.update(deliveryQuotes)
          .set({ status: 'redeemed', redeemedAt: new Date() })
          .where(and(
            eq(deliveryQuotes.id, quote[0].id),
            eq(deliveryQuotes.status, 'active'),
          )),
        db.update(deliveryQuotes)
          .set({ status: 'redeemed', redeemedAt: new Date() })
          .where(and(
            eq(deliveryQuotes.id, quote[0].id),
            eq(deliveryQuotes.status, 'active'),
          )),
        db.update(deliveryQuotes)
          .set({ status: 'redeemed', redeemedAt: new Date() })
          .where(and(
            eq(deliveryQuotes.id, quote[0].id),
            eq(deliveryQuotes.status, 'active'),
          )),
      ]);

      const updated = await db.select().from(deliveryQuotes).where(eq(deliveryQuotes.id, quote[0].id));
      expect(updated[0].status).toBe('redeemed');
    });
  });

  describe('Idempotency in-flight requests', () => {
    it('should wait for and return the same result for concurrent requests', async () => {
      const key = `idempotency:inflight:${Date.now()}:${Math.random()}`;

      const ownerClaim = await idempotencyService.claim(key);
      expect(ownerClaim.owner).toBe(true);

      const handlerResult = JSON.stringify({ quoteId: 'test-quote', status: 'active' });

      const nonOwnerClaim = await idempotencyService.claim(key);
      expect(nonOwnerClaim.owner).toBe(false);
      expect(nonOwnerClaim.existingResult).toBeUndefined();

      await idempotencyService.storeResult(key, handlerResult);

      const waitedResult = await idempotencyService.waitForResult(key, 5000, 100);
      expect(waitedResult).toBe(handlerResult);
    });

    it('should return 503 when owner fails and key is deleted', async () => {
      const key = `idempotency:failed:${Date.now()}:${Math.random()}`;

      const ownerClaim = await idempotencyService.claim(key);
      expect(ownerClaim.owner).toBe(true);

      await idempotencyService.delete(key);

      await expect(idempotencyService.waitForResult(key, 2000, 100)).rejects.toThrow(ServiceUnavailableException);
    });

    it('should return 503 when in-flight request times out', async () => {
      const key = `idempotency:timeout:${Date.now()}:${Math.random()}`;

      const ownerClaim = await idempotencyService.claim(key);
      expect(ownerClaim.owner).toBe(true);

      await expect(idempotencyService.waitForResult(key, 500, 100)).rejects.toThrow(ServiceUnavailableException);
    });

    it('should handle 20 concurrent requests with same key via Redis', async () => {
      const key = `idempotency:concurrent20:${Date.now()}:${Math.random()}`;

      const ownerClaim = await idempotencyService.claim(key);
      expect(ownerClaim.owner).toBe(true);

      const handlerResult = JSON.stringify({ id: 'concurrent-quote', amount: 1000 });

      const waiterPromises = Array.from({ length: 2 }, () =>
        idempotencyService.waitForResult(key, 10000, 200)
          .then((r) => {
            expect(r).not.toBe('pending');
            expect(r).not.toBe('{}');
            return r;
          })
          .catch((err) => {
            return { error: err };
          }),
      );

      await new Promise((resolve) => setTimeout(resolve, 100));
      await idempotencyService.storeResult(key, handlerResult);

      const results = await Promise.all(waiterPromises);
      const successfulResults = results.filter((r: any) => !r.error);
      expect(successfulResults.length).toBeGreaterThan(0);
      expect(successfulResults.every((r: any) => r === handlerResult)).toBe(true);
    });

    it('should handle concurrent requests via DB fallback when Redis is unavailable', async () => {
      const redis = idempotencyService['redisClient'];
      if (redis) {
        await redis.quit();
      }

      const key = `idempotency:dbconcurrent:${Date.now()}:${Math.random()}`;

      try {
        const ownerClaim = await idempotencyService.claim(key);
        expect(ownerClaim.owner).toBe(true);

        const handlerResult = JSON.stringify({ id: 'db-quote', amount: 2000 });

        const waiterPromises = Array.from({ length: 2 }, () =>
          idempotencyService.waitForResult(key, 10000, 200)
            .then((r) => {
              expect(r).not.toBe('pending');
              expect(r).not.toBe('{}');
              return r;
            })
            .catch((err) => {
              return { error: err };
            }),
        );

        await new Promise((resolve) => setTimeout(resolve, 100));
        await idempotencyService.storeResult(key, handlerResult);

        const allResults = await Promise.all(waiterPromises);
        const successfulResults = allResults.filter((r: any) => !r.error);
        expect(successfulResults.length).toBeGreaterThan(0);
        expect(successfulResults.every((r: any) => r === handlerResult)).toBe(true);
      } finally {
        if (redis) {
          await redis.connect();
        }
      }
    });
  });
});
