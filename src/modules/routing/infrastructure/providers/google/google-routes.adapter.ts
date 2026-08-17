import { Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { RoutingProvider, RouteRequest } from '../routing-provider.interface';
import type { RouteResult } from '@app/shared/types/route-result';
import type { Coordinates } from '@app/shared/types/coordinates';
import { ProviderHttpClient } from '@app/infrastructure/http/provider-http.client';

@Injectable()
export class GoogleRoutesProvider implements RoutingProvider {
  readonly name = 'google';
  readonly capabilities = {
    autocomplete: false,
    geocoding: false,
    reverseGeocoding: false,
    addressValidation: false,
    routing: true,
    routeMatrix: false,
  };

  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    private readonly httpClient: ProviderHttpClient,
  ) {}

  private get apiKey(): string {
    return this.config.get<string>('GOOGLE_SERVER_KEY') ?? '';
  }

  private get baseUrl(): string {
    return 'https://routes.googleapis.com/directions/v2';
  }

  async calculateRoute(req: RouteRequest): Promise<RouteResult> {
    const routingPreference = req.routingProfile === 'eta' ? 'TRAFFIC_AWARE' : 'TRAFFIC_UNAWARE';

    try {
      const data = await this.httpClient.request(
        {
          method: 'POST',
          url: `${this.baseUrl}:computeRoutes`,
          data: {
            origin: { location: { latLng: { latitude: req.origin.latitude, longitude: req.origin.longitude } } },
            destination: { location: { latLng: { latitude: req.destination.latitude, longitude: req.destination.longitude } } },
            routingPreference,
            polylineEncoding: 'GEO_JSON_LINESTRING',
            ...(req.departAt && { departureTime: req.departAt }),
          },
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': this.apiKey,
            'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline',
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

      const straightLineDistanceMeters = this.haversineDistance(req.origin, req.destination);

      return {
        distanceMeters: route.distanceMeters ?? 0,
        straightLineDistanceMeters,
        durationSeconds: route.duration ? Number.parseInt(route.duration.replace('s', ''), 10) : undefined,
        origin: req.origin,
        destination: req.destination,
        provider: this.name,
        providerReference: route.polyline?.encodedPolyline ?? '',
        status: 'ok',
        routingProfile: req.routingProfile ?? 'pricing',
        trafficModel: routingPreference,
      };
    } catch (error) {
      throw new Error(`Google Routes calculateRoute failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  private haversineDistance(a: Coordinates, b: Coordinates): number {
    const R = 6_371_000;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(b.latitude - a.latitude);
    const dLon = toRad(b.longitude - a.longitude);
    const sinLat = Math.sin(dLat / 2);
    const sinLon = Math.sin(dLon / 2);
    const h = sinLat * sinLat + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * sinLon * sinLon;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
}
