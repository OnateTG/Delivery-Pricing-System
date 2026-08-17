import { Injectable, CanActivate, ExecutionContext, UnauthorizedException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Inject } from '@nestjs/common';
import argon2 from 'argon2';
import { eq, and, or, gt } from 'drizzle-orm';
import { merchantCredentials } from '../database/schema/merchant-credentials';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService,
    @Inject('DATABASE_CONNECTION') private readonly db: any,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers['x-delivery-api-key'];

    if (!apiKey || typeof apiKey !== 'string') {
      throw new UnauthorizedException('Missing API key');
    }

    const keyPrefix = apiKey.slice(0, 8);
    const results = await this.db.select().from(merchantCredentials).where(and(
      eq(merchantCredentials.keyPrefix, keyPrefix),
      or(eq(merchantCredentials.status, 'active'), and(eq(merchantCredentials.status, 'revoked'), gt(merchantCredentials.revokedAt, new Date()))),
    )).limit(1);

    const credential = results[0];
    if (!credential) {
      throw new UnauthorizedException('Invalid API key');
    }

    try {
      const valid = await argon2.verify(credential.keyHash, apiKey);
      if (!valid) {
        throw new UnauthorizedException('Invalid API key');
      }
    } catch {
      throw new UnauthorizedException('Invalid API key');
    }

    await this.db.update(merchantCredentials).set({ lastUsedAt: new Date() }).where(eq(merchantCredentials.id, credential.id));

    request.merchantId = credential.merchantId;
    request.merchantRole = credential.role;
    return true;
  }
}
