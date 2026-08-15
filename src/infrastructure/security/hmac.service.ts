import { Injectable } from '@nestjs/common';
import { createHmac, randomBytes } from 'crypto';

@Injectable()
export class HmacService {
  private readonly algorithm = 'sha256';

  sign(payload: string, secret: string): string {
    return createHmac(this.algorithm, secret).update(payload).digest('hex');
  }

  verify(payload: string, signature: string, secret: string): boolean {
    const expected = this.sign(payload, secret);
    return this.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  }

  generateIdempotencyKey(): string {
    return randomBytes(16).toString('hex');
  }

  private timingSafeEqual(a: Buffer, b: Buffer): boolean {
    if (a.length !== b.length) return false;
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    return result === 0;
  }
}