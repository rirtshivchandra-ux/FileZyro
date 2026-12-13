import { BadRequestException, Injectable, PayloadTooLargeException } from '@nestjs/common';
import { fileTypeFromBuffer } from 'file-type';
import path from 'node:path';
import { loadAppConfig } from '../../config/app.config.js';

export interface ValidatedFile {
  buffer: Uint8Array;
  originalName: string;
  sanitizedName: string;
  detectedMime: string;
  detectedExt: string;
}

const IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/tiff',
  'image/gif',
]);

const PDF_MIMES = new Set(['application/pdf']);

@Injectable()
export class FileValidationService {
  private readonly config = loadAppConfig();

  sanitizeFileName(rawName: string): string {
    const base = path.basename(rawName || 'file');
    const cleaned = base
      .replace(/\.\./g, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/^_+/, '');
    return cleaned.slice(0, 120) || 'processed-file';
  }

  private assertNotMaliciousSvg(buffer: Uint8Array, rawName: string, clientMime?: string): void {
    const head = Buffer.from(buffer.subarray(0, Math.min(buffer.length, 4096)))
      .toString('utf8')
      .trim()
      .toLowerCase();
    const looksSvg =
      clientMime === 'image/svg+xml' ||
      rawName.toLowerCase().endsWith('.svg') ||
      head.startsWith('<svg') ||
      (head.startsWith('<?xml') && head.includes('<svg'));

    if (!looksSvg) return;

    const fullText = Buffer.from(buffer).toString('utf8').toLowerCase();
    const dangerousPatterns = [
      /<script[\s>]/i,
      /\bon[a-z]+\s*=/i,
      /javascript:/i,
      /<foreignobject/i,
      /<!entity/i,
      /<iframe/i,
    ];
    for (const pattern of dangerousPatterns) {
      if (pattern.test(fullText)) {
        throw new BadRequestException({
          message: 'Potentially unsafe SVG content was rejected.',
          errorCode: 'UNSAFE_SVG_REJECTED',
        });
      }
    }
    throw new BadRequestException({
      message: 'SVG rasterization is disabled for security; upload PNG, JPEG, WebP, AVIF, or TIFF.',
      errorCode: 'SVG_NOT_SUPPORTED',
    });
  }

  async validateImageFile(file: Express.Multer.File | undefined): Promise<ValidatedFile> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException({
        message: 'A valid non-empty image file is required.',
        errorCode: 'EMPTY_FILE',
      });
    }
    if (file.buffer.length > this.config.maxFileSizeBytes) {
      throw new PayloadTooLargeException({
        message: `File exceeds maximum allowed limit of ${Math.round(this.config.maxFileSizeBytes / (1024 * 1024))} MB.`,
        errorCode: 'FILE_TOO_LARGE',
      });
    }

    this.assertNotMaliciousSvg(file.buffer, file.originalname, file.mimetype);

    const detected = await fileTypeFromBuffer(file.buffer);
    if (!detected || !IMAGE_MIMES.has(detected.mime)) {
      throw new BadRequestException({
        message: 'Unsupported or invalid image signature. Supported formats: JPEG, PNG, WebP, AVIF, TIFF, GIF.',
        errorCode: 'INVALID_IMAGE_SIGNATURE',
      });
    }

    return {
      buffer: file.buffer,
      originalName: file.originalname,
      sanitizedName: this.sanitizeFileName(file.originalname),
      detectedMime: detected.mime,
      detectedExt: detected.ext,
    };
  }

  async validatePdfFile(file: Express.Multer.File | undefined): Promise<ValidatedFile> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException({
        message: 'A valid non-empty PDF file is required.',
        errorCode: 'EMPTY_FILE',
      });
    }
    if (file.buffer.length > this.config.maxFileSizeBytes) {
      throw new PayloadTooLargeException({
        message: `PDF exceeds maximum allowed limit of ${Math.round(this.config.maxFileSizeBytes / (1024 * 1024))} MB.`,
        errorCode: 'FILE_TOO_LARGE',
      });
    }

    const detected = await fileTypeFromBuffer(file.buffer);
    if (!detected || !PDF_MIMES.has(detected.mime)) {
      throw new BadRequestException({
        message: 'Invalid PDF file signature.',
        errorCode: 'INVALID_PDF_SIGNATURE',
      });
    }

    return {
      buffer: file.buffer,
      originalName: file.originalname,
      sanitizedName: this.sanitizeFileName(file.originalname),
      detectedMime: detected.mime,
      detectedExt: detected.ext,
    };
  }
}
