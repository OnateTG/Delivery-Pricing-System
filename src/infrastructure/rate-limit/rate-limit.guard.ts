import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RateLimitService } from '../redis/rate-limit.service';

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly rateLimit: RateLimitService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const merchantId = request.merchantId;
    if (!merchantId) {
      return true;
    }

    const route = request.route;
    const throttlerName = route?.path ?? 'default';
    const method = request.method.toLowerCase();
    const key = `${method}:${throttlerName}`;

    const limits: Record<string, { limit: number; windowMs: number }> = {
      'post:/v1/delivery/quote': {
        limit: this.config.get<number>('RATE_LIMIT_QUOTE_LIMIT', 30),
        windowMs: this.config.get<number>('RATE_LIMIT_QUOTE_WINDOW_MS', 60 * 1000),
      },
      'post:/v1/delivery/quote/:quoteId/redeem': {
        limit: this.config.get<number>('RATE_LIMIT_REDEEM_LIMIT', 30),
        windowMs: this.config.get<number>('RATE_LIMIT_REDEEM_WINDOW_MS', 60 * 1000),
      },
    };

    const limitKey = `${key}`;
    const config = limits[limitKey] ?? {
      limit: this.config.get<number>('RATE_LIMIT_DEFAULT_LIMIT', 60),
      windowMs: this.config.get<number>('RATE_LIMIT_DEFAULT_WINDOW_MS', 60 * 1000),
    };

    const result = await this.rateLimit.isAllowed(merchantId, throttlerName, config.limit, config.windowMs);
    if (!result.allowed) {
      throw new ForbiddenException({
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Rate limit exceeded',
        remaining: result.remaining,
        resetAt: new Date(result.resetAt).toISOString(),
      });
    }

    request.rateLimit = result;
    return true;
  }
}
