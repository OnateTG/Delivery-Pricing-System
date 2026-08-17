import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => (target: any, key: string, descriptor: PropertyDescriptor) => {
  Reflect.defineMetadata(ROLES_KEY, roles, target, key);
  return descriptor;
};

@Injectable()
export class RolesGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const handler = context.getHandler();
    const cls = context.getClass();
    const requiredRoles = Reflect.getMetadata(ROLES_KEY, handler) || Reflect.getMetadata(ROLES_KEY, cls);
    if (!requiredRoles || requiredRoles.length === 0) return true;
    const request = context.switchToHttp().getRequest();
    const userRole = request.merchantRole;
    if (!userRole || !(requiredRoles as string[]).includes(userRole)) {
      throw new ForbiddenException('Insufficient permissions');
    }
    return true;
  }
}
