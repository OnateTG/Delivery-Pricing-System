import { Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class CacheService {
  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  private get client(): any {
    return (this.config as any).get?.('REDIS_CLIENT');
  }

  async get(key: string): Promise<string | null> {
    const c = this.client;
    if (!c) return null;
    return c.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const c = this.client;
    if (!c) return;
    if (ttlSeconds) {
      await c.set(key, value, { EX: ttlSeconds });
    } else {
      await c.set(key, value);
    }
  }

  async del(key: string): Promise<void> {
    const c = this.client;
    if (!c) return;
    await c.del(key);
  }

  async getVersion(versionKey: string): Promise<string> {
    const c = this.client;
    if (!c) return '0';
    const version = await c.get(versionKey);
    return version || '0';
  }

  async incrementVersion(versionKey: string): Promise<string> {
    const c = this.client;
    if (!c) return '0';
    const version = await c.incr(versionKey);
    return String(version);
  }
}
