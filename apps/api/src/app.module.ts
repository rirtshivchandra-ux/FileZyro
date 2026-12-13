import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { MulterModule } from '@nestjs/platform-express';
import multer from 'multer';
import { LoggerModule } from 'nestjs-pino';
import { CommonModule } from './common/common.module.js';
import { RateLimitGuard } from './common/guards/rate-limit.guard.js';
import { loadAppConfig } from './config/app.config.js';
import { ConverterModule } from './modules/converter/converter.module.js';
import { DocumentModule } from './modules/document/document.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { ImageModule } from './modules/image/image.module.js';
import { PdfModule } from './modules/pdf/pdf.module.js';

const config = loadAppConfig();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: config.logLevel,
        redact: ['req.headers.authorization', 'req.headers.cookie', 'req.body'],
        serializers: {
          req: (req: { method?: string; url?: string }) => ({
            method: req.method,
            url: req.url,
          }),
        },
      },
    }),
    MulterModule.register({
      storage: multer.memoryStorage(),
      limits: {
        fileSize: config.maxFileSizeBytes,
        files: config.maxFilesPerRequest,
      },
    }),
    CommonModule,
    HealthModule,
    ImageModule,
    PdfModule,
    ConverterModule,
    DocumentModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
  ],
})
export class AppModule {}
