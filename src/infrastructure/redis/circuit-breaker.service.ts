import { Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class CircuitBreakerService {
  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  private get client(): any {
    return (this.config as any).get?.('REDIS_CLIENT');
  }

  private key(provider: string, capability: string): string {
    return `cb:${provider}:${capability}`;
  }

  async getState(provider: string, capability: string): Promise<{ state: string; failureCount: number; lastFailure: number | null } | null> {
    const c = this.client;
    if (!c) return null;
    const raw = await c.get(this.key(provider, capability));
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  async setState(provider: string, capability: string, state: { state: string; failureCount: number; lastFailure: number | null }): Promise<void> {
    const c = this.client;
    if (!c) return;
    await c.set(this.key(provider, capability), JSON.stringify(state));
  }

  async incrementFailure(provider: string, capability: string): Promise<number> {
    const c = this.client;
    if (!c) return 0;
    const count = await c.incr(`${this.key(provider, capability)}:failures`);
    await c.expire(`${this.key(provider, capability)}:failures`, 60);
    return count;
  }

  async resetFailures(provider: string, capability: string): Promise<void> {
    const c = this.client;
    if (!c) return;
    await c.del(`${this.key(provider, capability)}:failures`);
  }

  async acquireLock(provider: string, capability: string, ttlSeconds = 5): Promise<boolean> {
    const c = this.client;
    if (!c) return false;
    const result = await c.set(`${this.key(provider, capability)}:lock`, '1', { NX: true, EX: ttlSeconds });
    return result === 'OK';
  }

  async releaseLock(provider: string, capability: string): Promise<void> {
    const c = this.client;
    if (!c) return;
    await c.del(`${this.key(provider, capability)}:lock`);
  }
}
