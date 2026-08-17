import type { RoutingProvider, RouteRequest, RouteMatrixRequest, RouteMatrixResult } from '../../../src/modules/routing/infrastructure/providers/routing-provider.interface';
import type { RouteResult } from '../../../src/shared/types/route-result';
import type { Coordinates } from '../../../src/shared/types/coordinates';

export class MockOSRMProvider implements RoutingProvider {
  readonly name = 'osrm';
  readonly capabilities = {
    autocomplete: false,
    geocoding: false,
    reverseGeocoding: false,
    addressValidation: false,
    routing: true,
    routeMatrix: true,
  };

  async calculateRoute(_req: RouteRequest): Promise<RouteResult> {
    return {
      distanceMeters: 8500,
      straightLineDistanceMeters: 7200,
      durationSeconds: 1200,
      origin: _req.origin,
      destination: _req.destination,
      provider: this.name,
      providerReference: 'osrm-route-ref',
      status: 'ok',
      routingProfile: _req.routingProfile ?? 'pricing',
    };
  }

  async calculateMatrix(_req: RouteMatrixRequest): Promise<RouteMatrixResult> {
    return {
      results: _req.origins.flatMap((origin) =>
        _req.destinations.map((destination) => ({
          origin,
          destination,
          route: {
            distanceMeters: 8500,
            straightLineDistanceMeters: 7200,
            durationSeconds: 1200,
            origin,
            destination,
            provider: this.name,
            providerReference: 'osrm-matrix-ref',
            status: 'ok',
            routingProfile: _req.routingProfile ?? 'pricing',
          },
        })),
      ),
    };
  }
}