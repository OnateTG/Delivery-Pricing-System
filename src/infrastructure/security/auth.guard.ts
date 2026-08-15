import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers['x-delivery-api-key'];

    if (!apiKey) {
      throw new UnauthorizedException('Missing API key');
    }

    const hashSecret = this.config.get<string>('API_KEY_HASH_SECRET') ?? '';
    // In production: verify argon2 hash against stored merchant credential
    // For Phase 0: placeholder — domain logic enforced in Phase 7+
    const isValid = this.verifyApiKey(apiKey, hashSecret);

    if (!isValid) {
      throw new UnauthorizedException('Invalid API key');
    }

    request.merchantId = this.extractMerchantId(apiKey);
    return true;
  }

  private verifyApiKey(apiKey: string, secret: string): boolean {
    // Placeholder: replace with argon2 verification in production
    return apiKey.length > 0 && secret.length > 0;
  }

  private extractMerchantId(apiKey: string): string {
    // Placeholder: merchant scope derived from credential
    return 'merchant_dev';
  }
}