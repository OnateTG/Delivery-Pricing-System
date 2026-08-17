import { sign, verify, generateIdempotencyKey } from '../../../src/shared/utils/hmac';

describe('hmac', () => {
  const secret = 'test-secret';
  const payload = 'quote-payload';

  it('sign should produce a deterministic hex string', () => {
    const sig1 = sign(payload, secret);
    const sig2 = sign(payload, secret);
    expect(sig1).toBe(sig2);
    expect(sig1).toMatch(/^[0-9a-f]{64}$/);
  });

  it('verify should return true for valid signature', () => {
    const sig = sign(payload, secret);
    expect(verify(payload, sig, secret)).toBe(true);
  });

  it('verify should return false for invalid signature', () => {
    expect(verify(payload, 'invalid-signature', secret)).toBe(false);
  });

  it('generateIdempotencyKey should return a 32-char hex string', () => {
    const key = generateIdempotencyKey();
    expect(key).toMatch(/^[0-9a-f]{32}$/);
  });
});