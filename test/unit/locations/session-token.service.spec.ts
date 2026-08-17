import { SessionTokenService } from '../../../src/modules/locations/infrastructure/providers/google/session-token.service';
import { vi } from 'vitest';

describe('SessionTokenService', () => {
  let service: SessionTokenService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = new SessionTokenService();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should create a new session token', () => {
    const token = service.createOrReuseSession('test query', undefined);
    expect(token).toBeDefined();
    expect(token.startsWith('session_')).toBe(true);
  });

  it('should reuse session token for identical query and bias', () => {
    const bias = {
      circle: { center: { latitude: 4.8, longitude: 7.0 }, radiusMeters: 5000 },
      countryCodes: ['NG'],
    };
    const token1 = service.createOrReuseSession('test', bias);
    const token2 = service.createOrReuseSession('test', bias);
    expect(token1).toBe(token2);
  });

  it('should create different tokens for different queries', () => {
    const token1 = service.createOrReuseSession('query1', undefined);
    const token2 = service.createOrReuseSession('query2', undefined);
    expect(token1).not.toBe(token2);
  });

  it('should end session', () => {
    const token = service.createOrReuseSession('test', undefined);
    service.endSession(token);
    const newToken = service.createOrReuseSession('test', undefined);
    expect(newToken).not.toBe(token);
  });

  it('should expire old sessions', () => {
    const token = service.createOrReuseSession('test', undefined);
    vi.advanceTimersByTime(130_000);
    const newToken = service.createOrReuseSession('test', undefined);
    expect(newToken).not.toBe(token);
  });
});