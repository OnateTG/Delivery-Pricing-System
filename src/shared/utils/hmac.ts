import { createHmac, randomBytes } from 'crypto';

export function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

export function verify(payload: string, signature: string, secret: string): boolean {
  const expected = sign(payload, secret);
  return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

export function generateIdempotencyKey(): string {
  return randomBytes(16).toString('hex');
}

function timingSafeEqual(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a[i] ^ b[i];
  }
  return result === 0;
}