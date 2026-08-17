import { describe, it, expect, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { ApiKeyGuard } from '../../../src/infrastructure/security/auth.guard';
import { RolesGuard, Roles, ROLES_KEY } from '../../../src/infrastructure/security/roles.guard';
import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { merchantCredentials } from '../../../src/infrastructure/database/schema/merchant-credentials';
import argon2 from 'argon2';

describe('Security guards', () => {
  let apiKeyGuard: ApiKeyGuard;
  let mockDb: any;

  beforeEach(async () => {
    mockDb = {
      select: () => mockDb,
      from: () => mockDb,
      where: () => mockDb,
      limit: () => Promise.resolve([]),
      update: () => ({
        set: () => ({
          where: () => Promise.resolve([]),
        }),
      }),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ApiKeyGuard,
        { provide: 'DATABASE_CONNECTION', useValue: mockDb },
        { provide: 'CONFIG_SERVICE', useValue: {} },
      ],
    }).compile();

    apiKeyGuard = moduleRef.get(ApiKeyGuard);
  });

  describe('ApiKeyGuard', () => {
    it('should throw UnauthorizedException when API key is missing', async () => {
      const context = { switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }) } as any;
      await expect(apiKeyGuard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when API key is invalid', async () => {
      const context = {
        switchToHttp: () => ({
          getRequest: () => ({ headers: { 'x-delivery-api-key': 'gp_live_invalid' } }),
        }),
      } as any;

      await expect(apiKeyGuard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when API key is revoked', async () => {
      mockDb.limit = () => Promise.resolve([{ keyHash: 'hash', status: 'revoked', merchantId: 'm1', role: 'consumer' }]);

      const context = {
        switchToHttp: () => ({
          getRequest: () => ({ headers: { 'x-delivery-api-key': 'gp_live_validkey1234567890123456789012' } }),
        }),
      } as any;

      await expect(apiKeyGuard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });

    it('should set merchantId and merchantRole for valid API key', async () => {
      const hash = 'hash';
      const apiKey = 'gp_live_validkey1234567890123456789012';
      vi.spyOn(argon2, 'verify').mockResolvedValue(true as any);

      mockDb.limit = () => Promise.resolve([{ id: 'c1', keyHash: hash, merchantId: 'm1', role: 'admin', status: 'active' }]);

      const req: any = { headers: { 'x-delivery-api-key': apiKey } };
      const context = { switchToHttp: () => ({ getRequest: () => req }) } as any;

      await expect(apiKeyGuard.canActivate(context)).resolves.toBe(true);
      expect(req.merchantId).toBe('m1');
      expect(req.merchantRole).toBe('admin');
    });
  });

  describe('RolesGuard', () => {
    it('should allow admin to access admin endpoint', async () => {
      const guard = new RolesGuard();
      const handler = function adminEndpoint() {};
      Reflect.defineMetadata(ROLES_KEY, ['admin'], handler);
      const context = {
        getHandler: () => handler,
        getClass: () => handler,
        switchToHttp: () => ({
          getRequest: () => ({ merchantRole: 'admin' }),
        }),
      } as any;

      expect(guard.canActivate(context)).toBe(true);
    });

    it('should block consumer from accessing admin endpoint', async () => {
      const guard = new RolesGuard();
      const handler = function adminEndpoint() {};
      Reflect.defineMetadata(ROLES_KEY, ['admin'], handler);
      const context = {
        getHandler: () => handler,
        getClass: () => handler,
        switchToHttp: () => ({
          getRequest: () => ({ merchantRole: 'consumer' }),
        }),
      } as any;

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });
});
