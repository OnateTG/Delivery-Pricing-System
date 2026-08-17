import { Injectable, NestInterceptor, ExecutionContext, CallHandler, ServiceUnavailableException } from '@nestjs/common';
import { Observable, defer, of, throwError } from 'rxjs';
import { switchMap, map, catchError } from 'rxjs/operators';
import { IdempotencyService } from '../redis/idempotency.service';

const extractCode = (err: any): string => {
  if (!err) return 'IDEMPOTENCY_UNAVAILABLE';
  if (err.response?.code) return err.response.code;
  if (err.code) return err.code;
  return 'IDEMPOTENCY_UNAVAILABLE';
};

const extractMessage = (err: any): string => {
  if (!err) return 'Idempotency storage unavailable';
  if (err.response?.message) return err.response.message;
  if (err.message) return err.message;
  return 'Idempotency storage unavailable';
};

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly idempotencyService: IdempotencyService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const idempotencyKey = request.headers['idempotency-key'];

    if (!idempotencyKey) {
      return next.handle();
    }

    const tenantId = request.merchantId || 'anonymous';
    const redisKey = `idempotency:${tenantId}:${idempotencyKey}`;

    return defer(() => this.idempotencyService.claim(redisKey)).pipe(
      switchMap(({ owner, existingResult }) => {
        if (!owner) {
          if (existingResult && existingResult !== 'pending') {
            try {
              return of(JSON.parse(existingResult));
            } catch {
              return of(existingResult);
            }
          }

          return defer(() => this.idempotencyService.waitForResult(redisKey)).pipe(
            map((result) => {
              try {
                return JSON.parse(result);
              } catch {
                return result;
              }
            }),
            catchError((err) => {
              return throwError(() => new ServiceUnavailableException({
                code: extractCode(err),
                message: extractMessage(err),
              }));
            }),
          );
        }

        return next.handle().pipe(
          map((data) => {
            const payload = JSON.stringify(data);
            this.idempotencyService.storeResult(redisKey, payload).catch(() => {});
            return data;
          }),
          catchError((err) => {
            this.idempotencyService.delete(redisKey).catch(() => {});
            return throwError(() => err);
          }),
        );
      }),
      catchError((err) => {
        return throwError(() => new ServiceUnavailableException({
          code: extractCode(err),
          message: extractMessage(err),
        }));
      }),
    );
  }
}
