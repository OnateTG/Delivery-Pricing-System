import { Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq, and, gt } from 'drizzle-orm';
import { idempotencyKeys } from '../database/schema/idempotency-keys';
import { ServiceUnavailableException } from '@nestjs/common';

const DEFAULT_TTL = 86400;
const DEFAULT_WAIT_TIMEOUT = 30_000;
const DEFAULT_POLL_INTERVAL = 200;

@Injectable()
export class IdempotencyService {
  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject('DATABASE_CONNECTION') private readonly db: any,
  ) {}

  private get redisClient(): any {
    return (this.config as any).get?.('REDIS_CLIENT');
  }

  async get(key: string): Promise<string | null> {
    const redis = this.redisClient;
    if (redis) {
      try {
        const value = await redis.get(key);
        if (value && value !== 'pending') {
          return value;
        }
        if (value === 'pending') {
          return 'pending';
        }
      } catch {
        // Redis unavailable, fall through to DB
      }
    }

    return this.getFromDb(key);
  }

  async claim(key: string, ttlSeconds = DEFAULT_TTL): Promise<{ owner: boolean; existingResult?: string }> {
    const redis = this.redisClient;
    if (redis) {
      try {
        const result = await redis.set(key, 'pending', { NX: true, EX: ttlSeconds });
        if (result === 'OK') {
          return { owner: true };
        }
        const existing = await redis.get(key);
        if (existing && existing !== 'pending') {
          return { owner: false, existingResult: existing };
        }
        return { owner: false };
      } catch {
        // Redis unavailable, fall through to DB
      }
    }

    return this.claimInDb(key, ttlSeconds);
  }

  async storeResult(key: string, value: string): Promise<void> {
    const redis = this.redisClient;
    if (redis) {
      try {
        await redis.set(key, value, { EX: DEFAULT_TTL });
        return;
      } catch {
        // Fall through to DB
      }
    }

    await this.db.update(idempotencyKeys).set({ responseHash: value }).where(eq(idempotencyKeys.key, key));
  }

  async delete(key: string): Promise<void> {
    const redis = this.redisClient;
    if (redis) {
      try {
        await redis.del(key);
        return;
      } catch {
        // Fall through to DB
      }
    }

    await this.db.delete(idempotencyKeys).where(eq(idempotencyKeys.key, key));
  }

  async waitForResult(key: string, timeoutMs = DEFAULT_WAIT_TIMEOUT, pollIntervalMs = DEFAULT_POLL_INTERVAL): Promise<string> {
    const startTime = Date.now();
    const maxJitter = pollIntervalMs * 0.5;

    while (Date.now() - startTime < timeoutMs) {
      const value = await this.get(key);

      if (value === null) {
        throw new ServiceUnavailableException({
          code: 'IDEMPOTENCY_FAILED',
          message: 'Previous idempotency attempt failed; please retry',
        });
      }

      if (value !== 'pending') {
        return value;
      }

      const jitter = Math.random() * maxJitter;
      await new Promise(resolve => setTimeout(resolve, pollIntervalMs + jitter));
    }

    throw new ServiceUnavailableException({
      code: 'IDEMPOTENCY_TIMEOUT',
      message: 'Idempotency operation still processing; please retry',
    });
  }

  private async getFromDb(key: string): Promise<string | null> {
    try {
      const result = await this.db.select().from(idempotencyKeys).where(and(
        eq(idempotencyKeys.key, key),
        gt(idempotencyKeys.expiresAt, new Date()),
      )).limit(1);
      return result[0]?.responseHash ?? null;
    } catch {
      return null;
    }
  }

  private async claimInDb(key: string, ttlSeconds: number): Promise<{ owner: boolean; existingResult?: string }> {
    const tenantId = key.split(':')[1] || 'unknown';
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

    try {
      const result = await this.db.insert(idempotencyKeys).values({
        key,
        tenantId,
        responseHash: 'pending',
        expiresAt,
      }).onConflictDoNothing().returning();

      if (result.length > 0) {
        return { owner: true };
      }

      const existing = await this.getFromDb(key);
      return { owner: false, existingResult: existing ?? undefined };
    } catch {
      throw new ServiceUnavailableException('Idempotency storage unavailable');
    }
  }
}
