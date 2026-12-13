import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { ApiErrorResponse } from '@filesetu/shared-types';
import type { Request, Response } from 'express';

@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalHttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'An unexpected error occurred during file processing.';
    let errorCode = 'INTERNAL_ERROR';
    let details: string[] | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const resBody = exception.getResponse();
      if (typeof resBody === 'string') {
        message = resBody;
      } else if (typeof resBody === 'object' && resBody !== null) {
        const obj = resBody as Record<string, unknown>;
        if (Array.isArray(obj['message'])) {
          details = obj['message'].map(String);
          message = 'Validation failed for request parameters.';
          errorCode = 'VALIDATION_ERROR';
        } else if (typeof obj['message'] === 'string') {
          message = obj['message'];
        }
        if (typeof obj['errorCode'] === 'string') {
          errorCode = obj['errorCode'];
        } else if (statusCode === HttpStatus.BAD_REQUEST) {
          errorCode = 'BAD_REQUEST';
        } else if (statusCode === HttpStatus.PAYLOAD_TOO_LARGE) {
          errorCode = 'FILE_TOO_LARGE';
        } else if (statusCode === HttpStatus.TOO_MANY_REQUESTS) {
          errorCode = 'RATE_LIMIT_EXCEEDED';
        }
      }
    } else if (exception instanceof Error) {
      // Do not log uploaded file contents or PII; log error message safely
      this.logger.error(`Unhandled error on ${request.method} ${request.url}: ${exception.message}`);
      if (exception.message.toLowerCase().includes('input buffer contains unsupported image format')) {
        statusCode = HttpStatus.BAD_REQUEST;
        errorCode = 'UNSUPPORTED_OR_CORRUPTED_IMAGE';
        message = 'The uploaded file is corrupted or uses an unsupported image format.';
      }
    }

    const payload: ApiErrorResponse = {
      statusCode,
      errorCode,
      message,
      details,
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    response.status(statusCode).json(payload);
  }
}
