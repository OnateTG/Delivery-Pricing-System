import { Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class RateLimitService {
  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  private get client(): any {
    return (this.config as any).get?.('REDIS_CLIENT');
  }

  async isAllowed(merchantId: string, throttlerName: string, limit: number, windowMs: number): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
    const c = this.client;
    if (!c) {
      return { allowed: true, remaining: limit, resetAt: Date.now() + windowMs };
    }
    const now = Date.now();
    const windowKey = Math.floor(now / windowMs);
    const key = `ratelimit:${merchantId}:${throttlerName}:${windowKey}`;
    const count = await c.incr(key);
    if (count === 1) {
      await c.expire(key, Math.ceil(windowMs / 1000) + 1);
    }
    const remaining = Math.max(0, limit - count);
    const ttl = await c.ttl(key);
    const resetAt = now + (ttl > 0 ? ttl * 1000 : windowMs);
    return { allowed: count <= limit, remaining, resetAt };
  }
}
