import { Global, Module } from '@nestjs/common';
import { ProcessingConcurrencyService } from './concurrency/processing-concurrency.service.js';
import { UploadAdmissionGuard } from './concurrency/upload-admission.guard.js';
import { FileValidationService } from './validation/file-validation.service.js';
import { TempStorageService } from '../modules/storage/temp-storage.service.js';

@Global()
@Module({
  providers: [
    FileValidationService,
    ProcessingConcurrencyService,
    UploadAdmissionGuard,
    TempStorageService,
  ],
  exports: [
    FileValidationService,
    ProcessingConcurrencyService,
    UploadAdmissionGuard,
    TempStorageService,
  ],
})
export class CommonModule {}
