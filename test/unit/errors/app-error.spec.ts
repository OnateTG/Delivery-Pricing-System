import { AppError } from '../../../src/shared/errors/app-error';
import { ProviderUnavailableError } from '../../../src/shared/errors/provider.errors';
import { QuoteExpiredError, QuoteAlreadyRedeemedError } from '../../../src/shared/errors/quote.errors';
import { ValidationError } from '../../../src/shared/errors/validation.errors';

describe('AppError', () => {
  it('should create an AppError with code, statusCode, and message', () => {
    const error = new AppError('PROVIDER_UNAVAILABLE', 503, 'Location service temporarily unavailable.');
    expect(error.code).toBe('PROVIDER_UNAVAILABLE');
    expect(error.statusCode).toBe(503);
    expect(error.message).toBe('Location service temporarily unavailable.');
    expect(error).toBeInstanceOf(Error);
  });

  it('should preserve cause', () => {
    const cause = new Error('network failure');
    const error = new AppError('ROUTING_FAILED', 503, "We couldn't calculate delivery right now.", cause);
    expect(error.cause).toBe(cause);
  });
});

describe('ProviderErrors', () => {
  it('ProviderUnavailableError should have correct code and status', () => {
    const error = new ProviderUnavailableError();
    expect(error.code).toBe('PROVIDER_UNAVAILABLE');
    expect(error.statusCode).toBe(503);
  });

  it('NoResultsError should have correct code and status', async () => {
    const { NoResultsError } = await import('../../../src/shared/errors/provider.errors');
    const error = new NoResultsError();
    expect(error.code).toBe('NO_RESULTS');
    expect(error.statusCode).toBe(404);
  });

  it('OutsideServiceAreaError should have correct code and status', async () => {
    const { OutsideServiceAreaError } = await import('../../../src/shared/errors/provider.errors');
    const error = new OutsideServiceAreaError();
    expect(error.code).toBe('OUTSIDE_SERVICE_AREA');
    expect(error.statusCode).toBe(422);
  });
});

describe('QuoteErrors', () => {
  it('QuoteExpiredError should have correct code and status', () => {
    const error = new QuoteExpiredError();
    expect(error.code).toBe('QUOTE_EXPIRED');
    expect(error.statusCode).toBe(410);
  });

  it('QuoteAlreadyRedeemedError should have correct code and status', () => {
    const error = new QuoteAlreadyRedeemedError();
    expect(error.code).toBe('QUOTE_ALREADY_REDEEMED');
    expect(error.statusCode).toBe(409);
  });
});

describe('ValidationErrors', () => {
  it('ValidationError should default to INVALID_COORDINATES', () => {
    const error = new ValidationError('Custom validation message');
    expect(error.code).toBe('INVALID_COORDINATES');
    expect(error.statusCode).toBe(422);
    expect(error.message).toBe('Custom validation message');
  });
});