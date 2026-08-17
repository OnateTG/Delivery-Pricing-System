import type { Coordinates } from '../../../../shared/types/coordinates';
import type { RouteResult } from '../../../../shared/types/route-result';
import type { ProviderCapabilities } from '../../../locations/infrastructure/providers/provider-capabilities';

export type RouteRequest = {
  origin: Coordinates;
  destination: Coordinates;
  routingProfile?: 'pricing' | 'eta';
  departAt?: string;
  alternatives?: boolean;
};

export type RouteMatrixRequest = {
  origins: Coordinates[];
  destinations: Coordinates[];
  routingProfile?: 'pricing' | 'eta';
  departAt?: string;
};

export type RouteMatrixResult = {
  results: Array<{
    origin: Coordinates;
    destination: Coordinates;
    route: RouteResult;
  }>;
};

export interface RoutingProvider {
  readonly name: string;
  readonly capabilities: ProviderCapabilities;

  calculateRoute(req: RouteRequest): Promise<RouteResult>;
  calculateMatrix?(req: RouteMatrixRequest): Promise<RouteMatrixResult>;
}