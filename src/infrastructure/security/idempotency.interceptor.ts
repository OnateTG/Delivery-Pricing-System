import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface IdempotencyResult<T> {
  cached: boolean;
  data: T;
}

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<IdempotencyResult<unknown>> {
    const request = context.switchToHttp().getRequest();
    const idempotencyKey = request.headers['idempotency-key'];

    if (!idempotencyKey) {
      return next.handle().pipe(map((data) => ({ cached: false, data })));
    }

    const merchantId = request.merchantId;
    const cacheKey = `idempotency:${merchantId}:${idempotencyKey}`;

    // Placeholder: implement Redis-backed idempotency store in Phase 7+
    return next.handle().pipe(
      map((data) => ({
        cached: false,
        data,
      })),
    );
  }
}