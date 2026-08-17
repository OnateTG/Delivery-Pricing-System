import { AppError } from './app-error';

export class ValidationError extends AppError {
  constructor(message: string) {
    super('INVALID_COORDINATES', 422, message);
  }
}

export class RateLimitedError extends AppError {
  constructor() {
    super('RATE_LIMITED', 429, 'Too many requests.');
  }
}

export class UnauthorizedError extends AppError {
  constructor() {
    super('UNAUTHORIZED', 401, 'Unauthorized.');
  }
}