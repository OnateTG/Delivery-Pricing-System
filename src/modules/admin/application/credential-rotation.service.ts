import { Injectable, Inject } from '@nestjs/common';
import { eq, and, sql } from 'drizzle-orm';
import { ConfigService } from '@nestjs/config';
import argon2 from 'argon2';
import { merchantCredentials } from '../../../infrastructure/database/schema/merchant-credentials';

export type RotateCredentialInput = {
  merchantId: string;
  role?: 'consumer' | 'admin';
};

@Injectable()
export class CredentialRotationService {
  constructor(
    @Inject('DATABASE_CONNECTION') private readonly db: any,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  async rotate(input: RotateCredentialInput): Promise<{ keyPrefix: string; apiKey: string }> {
    const apiKey = this.generateApiKey();
    const keyHash = await argon2.hash(apiKey);
    const keyPrefix = apiKey.slice(0, 8);
    const now = new Date();

    const maxVersionResult = await this.db
      .select({ maxVersion: sql`MAX(${merchantCredentials.version})` })
      .from(merchantCredentials)
      .where(eq(merchantCredentials.merchantId, input.merchantId));

    const nextVersion = (maxVersionResult[0]?.maxVersion ?? 0) + 1;

    await this.db.transaction(async (tx: any) => {
      await tx.update(merchantCredentials)
        .set({ status: 'pending_revocation', revokedAt: new Date(now.getTime() + 24 * 60 * 60 * 1000) })
        .where(and(eq(merchantCredentials.merchantId, input.merchantId), eq(merchantCredentials.status, 'active')));

      await tx.insert(merchantCredentials).values({
        merchantId: input.merchantId,
        keyHash,
        keyPrefix,
        role: input.role ?? 'consumer',
        status: 'active',
        version: nextVersion,
      });
    });

    return { keyPrefix, apiKey };
  }

  private generateApiKey(): string {
    const env = this.config.get<string>('NODE_ENV', 'development');
    const prefix = env === 'production' ? 'gp_live_' : 'gp_test_';
    const random = Array.from({ length: 32 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
    return `${prefix}${random}`;
  }
}
