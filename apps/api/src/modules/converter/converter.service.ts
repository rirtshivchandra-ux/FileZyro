import { BadRequestException, Injectable } from '@nestjs/common';
import { computeCompressionRatioPercent, resolvePdfPageSize } from '@filesetu/processing-core';
import type { FileOutputMetadata } from '@filesetu/shared-types';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import { loadAppConfig } from '../../config/app.config.js';
import type { ValidatedFile } from '../../common/validation/file-validation.service.js';
import { ImageToPdfDto } from './dto/converter.dto.js';

@Injectable()
export class ConverterService {
  private readonly config = loadAppConfig();

  async imagesToPdf(
    files: ValidatedFile[],
    dto: ImageToPdfDto,
  ): Promise<{ buffer: Buffer; metadata: FileOutputMetadata }> {
    if (!files || files.length === 0) {
      throw new BadRequestException({
        message: 'Provide at least one image file.',
        errorCode: 'EMPTY_IMAGE_LIST',
      });
    }

    const start = performance.now();
    const doc = await PDFDocument.create();
    const pageDims = resolvePdfPageSize(
      dto.pageSize,
      dto.customWidthPt,
      dto.customHeightPt,
      dto.orientation,
    );
    const margin = Math.min(dto.marginPt ?? 24, Math.min(pageDims.width, pageDims.height) / 3);
    let totalInputBytes = 0;

    for (const file of files) {
      totalInputBytes += file.buffer.length;
      const sharpImg = sharp(file.buffer, {
        limitInputPixels: this.config.maxImagePixels,
        failOn: 'error',
      }).rotate();

      const embedded =
        file.detectedMime === 'image/png'
          ? await doc.embedPng(await sharpImg.png().toBuffer())
          : await doc.embedJpg(await sharpImg.flatten({ background: '#ffffff' }).jpeg({ quality: 90 }).toBuffer());

      const page = doc.addPage([pageDims.width, pageDims.height]);
      const availW = pageDims.width - margin * 2;
      const availH = pageDims.height - margin * 2;
      const scale = Math.min(availW / embedded.width, availH / embedded.height);
      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;

      page.drawImage(embedded, {
        x: (pageDims.width - drawW) / 2,
        y: (pageDims.height - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }

    const buffer = Buffer.from(await doc.save({ useObjectStreams: true }));
    return {
      buffer,
      metadata: {
        fileName: 'filezyro-images.pdf',
        mimeType: 'application/pdf',
        format: 'pdf',
        originalSizeBytes: totalInputBytes,
        outputSizeBytes: buffer.length,
        compressionRatioPercent: computeCompressionRatioPercent(totalInputBytes, buffer.length),
        pageCount: doc.getPageCount(),
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }
}
