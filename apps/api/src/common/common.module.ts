import { Global, Module } from '@nestjs/common';
import { ProcessingConcurrencyService } from './concurrency/processing-concurrency.service.js';
import { FileValidationService } from './validation/file-validation.service.js';
import { TempStorageService } from '../modules/storage/temp-storage.service.js';

@Global()
@Module({
  providers: [FileValidationService, ProcessingConcurrencyService, TempStorageService],
  exports: [FileValidationService, ProcessingConcurrencyService, TempStorageService],
})
export class CommonModule {}
