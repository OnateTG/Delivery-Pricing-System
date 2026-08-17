import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const request = req as any;
    request.requestId = (req.headers['x-request-id'] as string) || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    res.setHeader('X-Request-ID', request.requestId);
    next();
  }
}
