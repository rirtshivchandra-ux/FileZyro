import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { HealthStatusResponse } from '@filesetu/shared-types';
import sharp from 'sharp';
import { loadAppConfig } from '../../config/app.config.js';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  private readonly config = loadAppConfig();

  @Get()
  @ApiOperation({ summary: 'Check API health and processing engine versions' })
  check(): HealthStatusResponse {
    return {
      status: 'ok',
      service: this.config.brandName,
      version: '1.0.0',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      engines: {
        sharp: sharp.versions.sharp ?? 'unknown',
        pdfLib: '1.17.1',
      },
    };
  }
}
