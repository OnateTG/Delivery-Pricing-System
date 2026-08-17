import { Injectable, Inject } from '@nestjs/common';
import type { RoutingProvider, RouteRequest } from '@app/modules/routing/infrastructure/providers/routing-provider.interface';
import type { ProviderCapabilities } from '@app/modules/locations/infrastructure/providers/provider-capabilities';
import type { RouteResult } from '@app/shared/types/route-result';
import { ProviderHttpClient } from '@app/infrastructure/http/provider-http.client';

@Injectable()
export class OSRMRoutingProvider implements RoutingProvider {
  readonly name = 'osrm';
  readonly capabilities = {
    autocomplete: false,
    geocoding: false,
    reverseGeocoding: false,
    addressValidation: false,
    routing: true,
    routeMatrix: true,
  };

  constructor(private readonly httpClient: ProviderHttpClient) {}

  private get baseUrl(): string {
    return 'https://router.project-osrm.org';
  }

  async calculateRoute(req: RouteRequest): Promise<RouteResult> {
    const { origin, destination, routingProfile = 'pricing' } = req;
    const profile = routingProfile === 'eta' ? 'car' : 'car';

    try {
      const data = await this.httpClient.request(
        {
          method: 'GET',
          url: `${this.baseUrl}/route/v1/${profile}/${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`,
          params: {
            overview: 'full',
            geometries: 'geojson',
            steps: 'false',
          },
        },
        {
          provider: this.name,
          capability: 'routing',
          timeoutMs: 10000,
          maxRetries: 3,
          initialDelayMs: 500,
          maxDelayMs: 5000,
        },
      );

      const route = (data as any).routes?.[0];
      if (!route) {
        throw new Error('No route found');
      }

      const distanceMeters = Math.round(route.distance || 0);
      const durationSeconds = Math.round(route.duration || 0);

      return {
        provider: this.name,
        providerReference: route.geometry?.coordinates?.map((c: number[]) => `${c[0]},${c[1]}`).join(';') || '',
        distanceMeters,
        straightLineDistanceMeters: Math.round(distanceMeters * 0.85),
        durationSeconds,
        status: 'ok',
        origin,
        destination,
        routingProfile: req.routingProfile ?? 'pricing',
      } satisfies RouteResult;
    } catch (error) {
      throw new Error(`OSRM routing failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }
}
