import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { loadAppConfig } from '../../config/app.config.js';

interface RateBucket {
  count: number;
  resetAt: number;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly config = loadAppConfig();
  private readonly buckets = new Map<string, RateBucket>();

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();

    let bucket = this.buckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + this.config.rateLimitTtlMs };
      this.buckets.set(key, bucket);
    }

    bucket.count++;
    const remaining = Math.max(0, this.config.rateLimitMax - bucket.count);
    res.setHeader('X-RateLimit-Limit', String(this.config.rateLimitMax));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (bucket.count > this.config.rateLimitMax) {
      throw new HttpException(
        {
          message: 'Too many requests. Please slow down and try again shortly.',
          errorCode: 'RATE_LIMIT_EXCEEDED',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Periodic pruning to avoid unbounded memory growth
    if (this.buckets.size > 5000) {
      for (const [k, v] of this.buckets.entries()) {
        if (now >= v.resetAt) this.buckets.delete(k);
      }
    }

    return true;
  }
}
