import { describe, it, expect } from 'vitest';
import { RateLimitGuard } from '../../../src/infrastructure/rate-limit/rate-limit.guard';
import { ForbiddenException } from '@nestjs/common';

const mockConfig = {
  get: (key: string, defaultValue?: number) => {
    const defaults: Record<string, number> = {
      RATE_LIMIT_QUOTE_LIMIT: 30,
      RATE_LIMIT_QUOTE_WINDOW_MS: 60000,
      RATE_LIMIT_REDEEM_LIMIT: 30,
      RATE_LIMIT_REDEEM_WINDOW_MS: 60000,
      RATE_LIMIT_DEFAULT_LIMIT: 60,
      RATE_LIMIT_DEFAULT_WINDOW_MS: 60000,
    };
    return defaults[key] ?? defaultValue;
  },
};

describe('RateLimitGuard', () => {
  it('should allow request when merchantId is missing', async () => {
    const guard = new RateLimitGuard({
      isAllowed: async () => ({ allowed: true, remaining: 60, resetAt: Date.now() }),
    } as any, mockConfig as any);

    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ route: { path: '/v1/delivery/quote' } }),
      }),
    } as any;

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('should allow request within rate limit', async () => {
    const guard = new RateLimitGuard({
      isAllowed: async () => ({ allowed: true, remaining: 59, resetAt: Date.now() + 60000 }),
    } as any, mockConfig as any);

    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ merchantId: 'merchant-1', route: { path: '/v1/delivery/quote' }, method: 'POST' }),
      }),
    } as any;

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('should block request when rate limit exceeded', async () => {
    const guard = new RateLimitGuard({
      isAllowed: async () => ({ allowed: false, remaining: 0, resetAt: Date.now() + 60000 }),
    } as any, mockConfig as any);

    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ merchantId: 'merchant-1', route: { path: '/v1/delivery/quote' }, method: 'POST' }),
      }),
    } as any;

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });
});
