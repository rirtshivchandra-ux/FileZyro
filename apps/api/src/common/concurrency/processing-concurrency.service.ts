import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { loadAppConfig } from '../../config/app.config.js';

@Injectable()
export class ProcessingConcurrencyService {
  private activeJobs = 0;
  private admittedRequests = 0;
  private readonly maxConcurrent = loadAppConfig().maxConcurrentJobs;

  tryAdmitRequest(): boolean {
    if (this.admittedRequests >= this.maxConcurrent) {
      return false;
    }
    this.admittedRequests++;
    return true;
  }

  releaseAdmittedRequest(): void {
    this.admittedRequests = Math.max(0, this.admittedRequests - 1);
  }

  async runWithLimit<T>(fn: () => Promise<T>): Promise<T> {
    if (this.activeJobs >= this.maxConcurrent) {
      throw new ServiceUnavailableException({
        message: 'Server processing capacity is currently busy. Please retry in a moment.',
        errorCode: 'CONCURRENCY_LIMIT_REACHED',
      });
    }
    this.activeJobs++;
    try {
      return await fn();
    } finally {
      this.activeJobs = Math.max(0, this.activeJobs - 1);
    }
  }

  getActiveCount(): number {
    return this.activeJobs;
  }
}
