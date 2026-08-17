import { Injectable } from '@nestjs/common';
import type {
  LocationSearchInput,
  LocationSearchResult,
  LocationSelectionInput,
  GeocodeInput,
  Coordinates,
  NormalizedLocation,
  LocationValidationResult,
  LocationProvider,
} from '../infrastructure/providers/location-provider.interface';
import { ProviderRegistry } from '../infrastructure/providers/provider-registry';
import { SessionTokenService } from '../infrastructure/providers/google/session-token.service';
import { ProviderUnavailableError, NoResultsError, AmbiguousLocationError } from '../../../shared/errors/provider.errors';
import { MetricsService } from '../../../infrastructure/observability/metrics.service';
import { CircuitBreakerService } from '../../../infrastructure/redis/circuit-breaker.service';

@Injectable()
export class LocationService {
  constructor(
    private readonly providerRegistry: ProviderRegistry,
    private readonly sessionTokenService: SessionTokenService,
    private readonly metrics: MetricsService,
    private readonly circuitBreaker: CircuitBreakerService,
  ) {}

  async search(input: LocationSearchInput): Promise<LocationSearchResult> {
    this.metrics.recordLocationFunnel('search_started');
    const providers = this.getProviders('autocomplete');
    const errors: string[] = [];
    for (const provider of providers) {
      let start = Date.now();
      try {
        const state = await this.circuitBreaker.getState(provider.name, 'search');
        if (state?.state === 'open') {
          this.metrics.recordProviderFallback(provider.name, 'search', 'circuit_open');
          continue;
        }

        const result = await provider.search(input);
        const latencyMs = Date.now() - start;
        this.metrics.recordProviderCall(provider.name, 'search', 'success', latencyMs);
        this.metrics.recordLocationFunnel('search_completed');
        await this.circuitBreaker.resetFailures(provider.name, 'search');
        return result;
      } catch (error) {
        const latencyMs = Date.now() - start;
        this.metrics.recordProviderCall(provider.name, 'search', 'failure', latencyMs);
        const failureCount = await this.circuitBreaker.incrementFailure(provider.name, 'search');
        if (failureCount >= 5) {
          await this.circuitBreaker.setState(provider.name, 'search', {
            state: 'open',
            failureCount,
            lastFailure: Date.now(),
          });
        }
        errors.push(error instanceof Error ? error.message : 'unknown');
      }
    }
    this.metrics.recordLocationFunnel('rejection');
    throw new ProviderUnavailableError(errors[0] ? new Error(errors[0]) : undefined);
  }

  async resolveSelection(input: LocationSelectionInput): Promise<NormalizedLocation> {
    this.metrics.recordLocationFunnel('selection');
    const providers = this.getProviders('geocoding');
    const errors: string[] = [];
    for (const provider of providers) {
      let start = Date.now();
      try {
        const state = await this.circuitBreaker.getState(provider.name, 'resolveSelection');
        if (state?.state === 'open') {
          this.metrics.recordProviderFallback(provider.name, 'resolveSelection', 'circuit_open');
          continue;
        }

        const result = await provider.resolveSelection(input);
        const latencyMs = Date.now() - start;
        this.metrics.recordProviderCall(provider.name, 'resolveSelection', 'success', latencyMs);
        await this.circuitBreaker.resetFailures(provider.name, 'resolveSelection');
        return result;
      } catch (error) {
        const latencyMs = Date.now() - start;
        this.metrics.recordProviderCall(provider.name, 'resolveSelection', 'failure', latencyMs);
        const failureCount = await this.circuitBreaker.incrementFailure(provider.name, 'resolveSelection');
        if (failureCount >= 5) {
          await this.circuitBreaker.setState(provider.name, 'resolveSelection', {
            state: 'open',
            failureCount,
            lastFailure: Date.now(),
          });
        }
        errors.push(error instanceof Error ? error.message : 'unknown');
      }
    }
    this.metrics.recordLocationFunnel('rejection');
    throw new ProviderUnavailableError(errors[0] ? new Error(errors[0]) : undefined);
  }

  async geocode(input: GeocodeInput): Promise<NormalizedLocation> {
    this.metrics.recordLocationFunnel('manual_pin');
    const providers = this.getProviders('geocoding');
    const errors: string[] = [];
    for (const provider of providers) {
      let start = Date.now();
      try {
        const state = await this.circuitBreaker.getState(provider.name, 'geocode');
        if (state?.state === 'open') {
          this.metrics.recordProviderFallback(provider.name, 'geocode', 'circuit_open');
          continue;
        }

        const result = await provider.geocode(input);
        const latencyMs = Date.now() - start;
        this.metrics.recordProviderCall(provider.name, 'geocode', 'success', latencyMs);
        await this.circuitBreaker.resetFailures(provider.name, 'geocode');
        return result;
      } catch (error) {
        const latencyMs = Date.now() - start;
        this.metrics.recordProviderCall(provider.name, 'geocode', 'failure', latencyMs);
        const failureCount = await this.circuitBreaker.incrementFailure(provider.name, 'geocode');
        if (failureCount >= 5) {
          await this.circuitBreaker.setState(provider.name, 'geocode', {
            state: 'open',
            failureCount,
            lastFailure: Date.now(),
          });
        }
        errors.push(error instanceof Error ? error.message : 'unknown');
      }
    }
    this.metrics.recordLocationFunnel('rejection');
    throw new ProviderUnavailableError(errors[0] ? new Error(errors[0]) : undefined);
  }

  async reverseGeocode(coords: Coordinates): Promise<NormalizedLocation> {
    this.metrics.recordLocationFunnel('confirmation');
    const providers = this.getProviders('reverseGeocoding');
    const errors: string[] = [];
    for (const provider of providers) {
      let start = Date.now();
      try {
        const state = await this.circuitBreaker.getState(provider.name, 'reverseGeocode');
        if (state?.state === 'open') {
          this.metrics.recordProviderFallback(provider.name, 'reverseGeocode', 'circuit_open');
          continue;
        }

        const result = await provider.reverseGeocode(coords);
        const latencyMs = Date.now() - start;
        this.metrics.recordProviderCall(provider.name, 'reverseGeocode', 'success', latencyMs);
        await this.circuitBreaker.resetFailures(provider.name, 'reverseGeocode');
        return result;
      } catch (error) {
        const latencyMs = Date.now() - start;
        this.metrics.recordProviderCall(provider.name, 'reverseGeocode', 'failure', latencyMs);
        const failureCount = await this.circuitBreaker.incrementFailure(provider.name, 'reverseGeocode');
        if (failureCount >= 5) {
          await this.circuitBreaker.setState(provider.name, 'reverseGeocode', {
            state: 'open',
            failureCount,
            lastFailure: Date.now(),
          });
        }
        errors.push(error instanceof Error ? error.message : 'unknown');
      }
    }
    this.metrics.recordLocationFunnel('rejection');
    throw new ProviderUnavailableError(errors[0] ? new Error(errors[0]) : undefined);
  }

  async validate(location: NormalizedLocation): Promise<LocationValidationResult> {
    const providers = this.getProviders('addressValidation');
    const errors: string[] = [];
    for (const provider of providers) {
      if (!provider.validate) continue;
      let start = Date.now();
      try {
        const state = await this.circuitBreaker.getState(provider.name, 'validate');
        if (state?.state === 'open') {
          continue;
        }

        const result = await provider.validate(location);
        const latencyMs = Date.now() - start;
        this.metrics.recordProviderCall(provider.name, 'validate', 'success', latencyMs);
        await this.circuitBreaker.resetFailures(provider.name, 'validate');
        return result;
      } catch (error) {
        const latencyMs = Date.now() - start;
        this.metrics.recordProviderCall(provider.name, 'validate', 'failure', latencyMs);
        const failureCount = await this.circuitBreaker.incrementFailure(provider.name, 'validate');
        if (failureCount >= 5) {
          await this.circuitBreaker.setState(provider.name, 'validate', {
            state: 'open',
            failureCount,
            lastFailure: Date.now(),
          });
        }
        errors.push(error instanceof Error ? error.message : 'unknown');
      }
    }
    return { valid: true, confidence: 'high', reason: undefined };
  }

  private getProviders(capability: keyof LocationProvider['capabilities']): LocationProvider[] {
    const providerName = process.env.LOCATION_PROVIDER;
    if (providerName && this.providerRegistry.has(providerName)) {
      const primary = this.providerRegistry.get(providerName);
      const fallbacks = this.providerRegistry.list().filter((p) => p.name !== providerName);
      const result = [primary, ...fallbacks];
      return result.filter((p) => p.capabilities[capability]);
    }
    return this.providerRegistry.list().filter((p) => p.capabilities[capability]);
  }
}
