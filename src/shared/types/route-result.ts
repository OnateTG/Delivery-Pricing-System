import type { Coordinates } from './coordinates';

export type RouteResult = {
  distanceMeters: number;
  straightLineDistanceMeters: number;
  durationSeconds?: number;
  origin: Coordinates;
  destination: Coordinates;
  provider: string;
  providerReference: string;
  status: 'ok' | 'failed';
  failureReason?: string;
  routingProfile: 'pricing' | 'eta';
  trafficModel?: string;
  fallbackUsed?: boolean;
};