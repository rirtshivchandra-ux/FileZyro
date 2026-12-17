import { CanActivate, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ProcessingConcurrencyService } from './processing-concurrency.service.js';

@Injectable()
export class UploadAdmissionGuard implements CanActivate {
  constructor(private readonly concurrency: ProcessingConcurrencyService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (request.method !== 'POST') {
      return true;
    }

    if (!this.concurrency.tryAdmitRequest()) {
      throw new ServiceUnavailableException({
        message: 'Server processing capacity is currently busy. Please retry in a moment.',
        errorCode: 'CONCURRENCY_LIMIT_REACHED',
      });
    }

    const response = context.switchToHttp().getResponse<Response>();
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      this.concurrency.releaseAdmittedRequest();
    };

    response.once('finish', release);
    response.once('close', release);
    return true;
  }
}
