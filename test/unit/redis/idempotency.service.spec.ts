import { describe, it, expect, vi } from 'vitest';
import { IdempotencyService } from '../../../src/infrastructure/redis/idempotency.service';
import { ServiceUnavailableException } from '@nestjs/common';

describe('IdempotencyService', () => {
  let service: IdempotencyService;
  let mockDb: any;
  let mockRedis: any;

  beforeEach(() => {
    mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([]),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockReturnThis(),
      onConflictDoNothing: vi.fn().mockReturnThis(),
      returning: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
    };

    mockRedis = {
      set: vi.fn(),
      get: vi.fn(),
      del: vi.fn(),
      connect: vi.fn(),
      quit: vi.fn(),
    };

    const config = {
      get: (key: string) => {
        if (key === 'REDIS_CLIENT') return mockRedis;
        return undefined;
      },
    } as any;

    service = new IdempotencyService(config, mockDb);
  });

  describe('waitForResult', () => {
    it('should return result when it appears', async () => {
      const key = 'idempotency:test:wait';
      mockRedis.get
        .mockResolvedValueOnce('pending')
        .mockResolvedValueOnce('pending')
        .mockResolvedValueOnce(JSON.stringify({ data: 'result' }));

      const result = await service.waitForResult(key, 5000, 10);
      expect(result).toBe(JSON.stringify({ data: 'result' }));
    });

    it('should throw ServiceUnavailableException when key disappears', async () => {
      const key = 'idempotency:test:disappear';
      mockRedis.get.mockResolvedValue(null);

      await expect(service.waitForResult(key, 5000, 10)).rejects.toThrow(ServiceUnavailableException);
    });

    it('should throw ServiceUnavailableException with IDEMPOTENCY_TIMEOUT on timeout', async () => {
      const key = 'idempotency:test:timeout';
      mockRedis.get.mockResolvedValue('pending');

      try {
        await service.waitForResult(key, 100, 10);
        expect(true).toBe(false);
      } catch (err: any) {
        expect(err).toBeInstanceOf(ServiceUnavailableException);
        expect(err?.response?.code).toBe('IDEMPOTENCY_TIMEOUT');
      }
    });

    it('should poll with jitter', async () => {
      const key = 'idempotency:test:jitter';
      const startTime = Date.now();
      mockRedis.get
        .mockResolvedValueOnce('pending')
        .mockResolvedValueOnce(JSON.stringify({ data: 'result' }));

      await service.waitForResult(key, 5000, 100);
      const elapsed = Date.now() - startTime;
      expect(elapsed).toBeGreaterThanOrEqual(80);
      expect(elapsed).toBeLessThan(500);
    });

    it('should fall back to DB when Redis returns null', async () => {
      const key = 'idempotency:test:db';
      mockRedis.get.mockResolvedValue(null);
      mockDb.select.mockReturnThis();
      mockDb.from.mockReturnThis();
      mockDb.where.mockReturnThis();
      mockDb.limit.mockResolvedValue([{ responseHash: JSON.stringify({ data: 'db-result' }) }]);

      const result = await service.waitForResult(key, 5000, 10);
      expect(result).toBe(JSON.stringify({ data: 'db-result' }));
    });

    it('should throw IDEMPOTENCY_FAILED when DB returns null', async () => {
      const key = 'idempotency:test:db-fail';
      mockRedis.get.mockResolvedValue(null);
      mockDb.select.mockReturnThis();
      mockDb.from.mockReturnThis();
      mockDb.where.mockReturnThis();
      mockDb.limit.mockResolvedValue([]);

      try {
        await service.waitForResult(key, 5000, 10);
        expect(true).toBe(false);
      } catch (err: any) {
        expect(err).toBeInstanceOf(ServiceUnavailableException);
        expect(err?.response?.code).toBe('IDEMPOTENCY_FAILED');
      }
    });
  });
});
