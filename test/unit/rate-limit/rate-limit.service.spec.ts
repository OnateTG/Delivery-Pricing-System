import { describe, it, expect } from 'vitest';
import { RateLimitService } from '../../../src/infrastructure/redis/rate-limit.service';

describe('RateLimitService', () => {
  it('should allow request within limit', async () => {
    const service = new RateLimitService({ get: () => undefined } as any);
    const result = await service.isAllowed('merchant-1', 'default', 60, 60 * 1000);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBeGreaterThan(0);
  });

  it('should return same state when Redis is unavailable', async () => {
    const service = new RateLimitService({ get: () => undefined } as any);
    const result = await service.isAllowed('merchant-1', 'default', 60, 60 * 1000);
    expect(result.allowed).toBe(true);
  });
});
