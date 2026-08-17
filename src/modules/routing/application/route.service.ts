import { Injectable } from '@nestjs/common';
import type { RouteRequest } from '../infrastructure/providers/routing-provider.interface';
import type { RouteResult } from '../../../shared/types/route-result';
import { RoutingProviderRegistry } from '../infrastructure/providers/routing-provider-registry';
import { RoutingFailedError } from '../../../shared/errors/provider.errors';
import { roundCoordinates } from '../../../shared/utils/geo';
import { MetricsService } from '../../../infrastructure/observability/metrics.service';
import { CacheService } from '../../../infrastructure/redis/cache.service';
import { CircuitBreakerService } from '../../../infrastructure/redis/circuit-breaker.service';

const ROUTE_CACHE_TTL_PRICING = 24 * 60 * 60;
const ROUTE_CACHE_TTL_ETA = 15 * 60;
const ROUTE_CACHE_FAILURE_TTL = 10;

@Injectable()
export class RouteService {
  private inflight = new Map<string, Promise<RouteResult>>();

  constructor(
    private readonly providerRegistry: RoutingProviderRegistry,
    private readonly metrics: MetricsService,
    private readonly cache: CacheService,
    private readonly circuitBreaker: CircuitBreakerService,
  ) {}

  async calculateRoute(req: RouteRequest, merchantId: string, routingOptionsHash?: string): Promise<RouteResult> {
    const providers = this.getProviders();
    const cacheKey = await this.buildCacheKey(merchantId, req, routingOptionsHash);
    const ttl = req.routingProfile === 'eta' ? ROUTE_CACHE_TTL_ETA : ROUTE_CACHE_TTL_PRICING;

    const cached = await this.cache.get(cacheKey);
    if (cached) {
      this.metrics.recordRouteCacheHit();
      return JSON.parse(cached) as RouteResult;
    }

    if (this.inflight.has(cacheKey)) {
      return this.inflight.get(cacheKey)!;
    }

    this.metrics.recordRouteRequested();
    const promise = this.computeRoute(req, providers, cacheKey, ttl);
    this.inflight.set(cacheKey, promise);

    try {
      const result = await promise;
      this.metrics.recordRouteSuccess();
      return result;
    } catch (error) {
      this.metrics.recordRouteFailure(error instanceof Error ? error.message : undefined);
      throw new RoutingFailedError(error instanceof Error ? error : undefined);
    } finally {
      this.inflight.delete(cacheKey);
    }
  }

  async invalidateCache(merchantId: string): Promise<void> {
    const versionKey = `route:version:${merchantId}`;
    await this.cache.incrementVersion(versionKey);
  }

  private async buildCacheKey(merchantId: string, req: RouteRequest, routingOptionsHash?: string): Promise<string> {
    const roundedOrigin = roundCoordinates(req.origin, 5);
    const roundedDest = roundCoordinates(req.destination, 5);
    const provider = this.getProviders()[0]?.name ?? 'unknown';
    const versionKey = `route:version:${merchantId}`;
    const version = await this.cache.getVersion(versionKey);
    const parts = [
      'route',
      `v${version}`,
      merchantId,
      provider,
      req.routingProfile ?? 'pricing',
      `${roundedOrigin.latitude},${roundedOrigin.longitude}`,
      `${roundedDest.latitude},${roundedDest.longitude}`,
      routingOptionsHash ?? '',
    ];
    return parts.join(':');
  }

  private getProviders(): any[] {
    const providerName = process.env.ROUTING_PROVIDER;
    if (providerName && this.providerRegistry.has(providerName)) {
      const primary = this.providerRegistry.get(providerName);
      const fallbacks = this.providerRegistry.list().filter((p) => p.name !== providerName);
      return [primary, ...fallbacks];
    }
    return this.providerRegistry.list();
  }

  private async computeRoute(req: RouteRequest, providers: any[], cacheKey: string, ttl: number): Promise<RouteResult> {
    const errors: string[] = [];
    for (const provider of providers) {
      let start = Date.now();
      try {
        const state = await this.circuitBreaker.getState(provider.name, 'routing');
        if (state?.state === 'open') {
          this.metrics.recordRouteFallback('circuit_open');
          continue;
        }

        const result = await provider.calculateRoute(req);
        const latencyMs = Date.now() - start;
        this.metrics.recordProviderCall(provider.name, 'routing', 'success', latencyMs);
        await this.circuitBreaker.resetFailures(provider.name, 'routing');

        await this.cache.set(cacheKey, JSON.stringify(result), ttl);
        return result;
      } catch (error) {
        const latencyMs = Date.now() - start;
        this.metrics.recordProviderCall(provider.name, 'routing', 'failure', latencyMs);
        const failureCount = await this.circuitBreaker.incrementFailure(provider.name, 'routing');
        if (failureCount >= 5) {
          await this.circuitBreaker.setState(provider.name, 'routing', {
            state: 'open',
            failureCount,
            lastFailure: Date.now(),
          });
        }
        errors.push(error instanceof Error ? error.message : 'unknown');
      }
    }

    await this.cache.set(cacheKey, JSON.stringify({ status: 'failed', errors } as any), ROUTE_CACHE_FAILURE_TTL);
    throw new RoutingFailedError(errors[0] ? new Error(errors[0]) : undefined);
  }
}
