import { AppError, type AppErrorCode } from './app-error';

export class ProviderUnavailableError extends AppError {
  constructor(cause?: Error) {
    super('PROVIDER_UNAVAILABLE', 503, 'Location service temporarily unavailable.', cause);
  }
}

export class ProviderQuotaExceededError extends AppError {
  constructor(cause?: Error) {
    super('PROVIDER_QUOTA_EXCEEDED', 503, 'Location service temporarily unavailable.', cause);
  }
}

export class NoResultsError extends AppError {
  constructor() {
    super('NO_RESULTS', 404, "We couldn't find that location.");
  }
}

export class AmbiguousLocationError extends AppError {
  constructor() {
    super('AMBIGUOUS_LOCATION', 409, 'Please confirm your location on the map.');
  }
}

export class InvalidCoordinatesError extends AppError {
  constructor() {
    super('INVALID_COORDINATES', 422, 'Invalid location provided.');
  }
}

export class RoutingFailedError extends AppError {
  constructor(cause?: Error) {
    super('ROUTING_FAILED', 503, "We couldn't calculate delivery right now.", cause);
  }
}

export class OutsideServiceAreaError extends AppError {
  constructor() {
    super('OUTSIDE_SERVICE_AREA', 422, 'We currently don\'t deliver to this location.');
  }
}

export type ProviderErrorCode = Extract<AppErrorCode, 'PROVIDER_UNAVAILABLE' | 'PROVIDER_QUOTA_EXCEEDED' | 'NO_RESULTS' | 'AMBIGUOUS_LOCATION' | 'INVALID_COORDINATES' | 'ROUTING_FAILED' | 'OUTSIDE_SERVICE_AREA'>;