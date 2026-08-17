export type AppErrorCode =
  | 'PROVIDER_UNAVAILABLE'
  | 'PROVIDER_QUOTA_EXCEEDED'
  | 'NO_RESULTS'
  | 'AMBIGUOUS_LOCATION'
  | 'INVALID_COORDINATES'
  | 'ROUTING_FAILED'
  | 'OUTSIDE_SERVICE_AREA'
  | 'QUOTE_EXPIRED'
  | 'QUOTE_ALREADY_REDEEMED'
  | 'QUOTE_SIGNATURE_INVALID'
  | 'RATE_LIMITED'
  | 'UNAUTHORIZED';

export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    public readonly statusCode: number,
    message: string,
    public readonly cause?: Error,
  ) {
    super(message);
    this.name = 'AppError';
  }
}