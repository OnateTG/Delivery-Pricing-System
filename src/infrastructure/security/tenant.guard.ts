import { Injectable, CanActivate, ExecutionContext, ForbiddenException, NotFoundException } from '@nestjs/common';

@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const merchantId = request.merchantId;
    const paramId = request.params?.id || request.params?.merchantId;

    if (!merchantId) {
      throw new ForbiddenException('Tenant context missing');
    }

    if (paramId && paramId !== merchantId) {
      throw new NotFoundException();
    }

    return true;
  }
}
