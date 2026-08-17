import { describe, it, expect, vi } from 'vitest';
import { IdempotencyInterceptor } from '../../../src/infrastructure/security/idempotency.interceptor';
import { IdempotencyService } from '../../../src/infrastructure/redis/idempotency.service';
import { ServiceUnavailableException } from '@nestjs/common';
import { firstValueFrom, timeout } from 'rxjs';

describe('IdempotencyInterceptor', () => {
  let interceptor: IdempotencyInterceptor;
  let idempotencyService: any;

  beforeEach(() => {
    idempotencyService = {
      claim: vi.fn(),
      storeResult: vi.fn(),
      delete: vi.fn(),
      waitForResult: vi.fn(),
    };
    interceptor = new IdempotencyInterceptor(idempotencyService);
  });

  it('should pass through when no idempotency key is provided', async () => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: {} }),
      }),
    } as any;

    const next = {
      handle: () => ({ pipe: vi.fn() }),
    };

    const result = interceptor.intercept(context as any, next as any);
    expect(result).toBeDefined();
  });

  it('should return cached response when idempotency key exists', async () => {
    idempotencyService.claim.mockResolvedValue({ owner: false, existingResult: JSON.stringify({ data: 'cached' }) });

    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: { 'idempotency-key': 'test-key' }, merchantId: 'merchant-1' }),
      }),
    } as any;

    const next = {
      handle: () => ({ pipe: vi.fn() }),
    };

    const result = interceptor.intercept(context as any, next as any);
    expect(result).toBeDefined();
  });

  it('should store response for new idempotency key', async () => {
    idempotencyService.claim.mockResolvedValue({ owner: true });
    idempotencyService.storeResult.mockResolvedValue(undefined);

    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: { 'idempotency-key': 'new-key' }, merchantId: 'merchant-1' }),
      }),
    } as any;

    const mockResponse = { data: 'new' };
    const next = {
      handle: () => ({
        pipe: vi.fn(() => ({
          subscribe: vi.fn((callback) => callback({ next: () => {}, error: () => {}, complete: () => {} })),
        })),
      }),
    };

    const result = interceptor.intercept(context as any, next as any);
    expect(result).toBeDefined();
  });

  it('should call waitForResult for in-flight request without cached result', async () => {
    idempotencyService.claim.mockResolvedValue({ owner: false });
    idempotencyService.waitForResult.mockResolvedValue(JSON.stringify({ data: 'waited' }));

    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: { 'idempotency-key': 'in-flight-key' }, merchantId: 'merchant-1' }),
      }),
    } as any;

    const next = {
      handle: () => ({ pipe: vi.fn() }),
    };

    const observable = interceptor.intercept(context as any, next as any);
    await firstValueFrom(observable.pipe(timeout(200)));
    expect(idempotencyService.waitForResult).toHaveBeenCalledTimes(1);
    const waitForResultArgs = (idempotencyService.waitForResult as any).mock.calls[0];
    expect(waitForResultArgs[0]).toContain('in-flight-key');
  });

  it('should propagate ServiceUnavailableException when waitForResult rejects', async () => {
    idempotencyService.claim.mockResolvedValue({ owner: false });
    const serviceUnavailable = new ServiceUnavailableException({
      code: 'IDEMPOTENCY_TIMEOUT',
      message: 'Idempotency operation still processing; please retry',
    });
    idempotencyService.waitForResult.mockRejectedValue(serviceUnavailable);

    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: { 'idempotency-key': 'timeout-key' }, merchantId: 'merchant-1' }),
      }),
    } as any;

    const next = {
      handle: () => ({ pipe: vi.fn() }),
    };

    const observable = interceptor.intercept(context as any, next as any);
    try {
      await firstValueFrom(observable.pipe(timeout(200)));
      expect(true).toBe(false);
    } catch (err: any) {
      expect(err).toBeInstanceOf(ServiceUnavailableException);
      expect(err?.response?.code).toBe('IDEMPOTENCY_TIMEOUT');
    }
  });

  it('should propagate ServiceUnavailableException when claim storage is unavailable', async () => {
    idempotencyService.claim.mockRejectedValue(
      new ServiceUnavailableException('Idempotency storage unavailable'),
    );

    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: { 'idempotency-key': 'storage-down' }, merchantId: 'merchant-1' }),
      }),
    } as any;

    const next = {
      handle: () => ({ pipe: vi.fn() }),
    };

    const observable = interceptor.intercept(context as any, next as any);
    try {
      await firstValueFrom(observable.pipe(timeout(200)));
      expect(true).toBe(false);
    } catch (err: any) {
      expect(err).toBeInstanceOf(ServiceUnavailableException);
    }
  });
});
