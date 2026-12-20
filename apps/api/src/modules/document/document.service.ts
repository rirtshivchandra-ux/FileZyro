import { BadRequestException, Injectable } from '@nestjs/common';
import {
  GOVERNMENT_DOCUMENT_PRESETS,
  PDF_PAGE_SIZES_PT,
  computeCompressionRatioPercent,
  convertToPixels,
} from '@filesetu/processing-core';
import type { FileOutputMetadata, ImageCompressDiagnostics } from '@filesetu/shared-types';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import sharp, { type OverlayOptions, type Sharp } from 'sharp';
import { loadAppConfig } from '../../config/app.config.js';
import type { ValidatedFile } from '../../common/validation/file-validation.service.js';
import { PassportPhotoDto, SignatureResizeDto } from './dto/document.dto.js';

@Injectable()
export class DocumentService {
  private readonly config = loadAppConfig();

  getPresets() {
    return GOVERNMENT_DOCUMENT_PRESETS;
  }

  private async encodeWithSizeBounds(
    pipelineFactory: (quality: number) => Sharp,
    minBytes?: number,
    maxBytes?: number,
  ): Promise<{ buffer: Buffer; diagnostics: ImageCompressDiagnostics }> {
    if (!maxBytes) {
      const buffer = await pipelineFactory(92).toBuffer();
      return {
        buffer,
        diagnostics: {
          targetAchieved: true,
          achievedBytes: buffer.length,
          chosenQuality: 92,
          iterations: 1,
          dimensionsReduced: false,
        },
      };
    }

    let low = 8;
    let high = 98;
    let best: { buffer: Buffer; quality: number } | null = null;
    let smallest: { buffer: Buffer; quality: number } | null = null;
    let iterations = 0;

    while (low <= high) {
      iterations++;
      const mid = Math.floor((low + high) / 2);
      const buf = await pipelineFactory(mid).toBuffer();
      if (!best && (!smallest || buf.length < smallest.buffer.length)) {
        smallest = { buffer: buf, quality: mid };
      }
      if (buf.length <= maxBytes) {
        best = { buffer: buf, quality: mid };
        smallest = null;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    const chosen = best ?? smallest!;
    let targetAchieved = chosen.buffer.length <= maxBytes;
    let explanation: string | undefined;

    if (!targetAchieved) {
      explanation = `Closest achievable JPEG size at exact required dimensions is ${Math.round(chosen.buffer.length / 1024)} KB (limit: ${Math.round(maxBytes / 1024)} KB).`;
    } else if (minBytes && chosen.buffer.length < minBytes) {
      const maxQ = await pipelineFactory(100).toBuffer();
      if (maxQ.length <= maxBytes && maxQ.length >= minBytes) {
        return {
          buffer: maxQ,
          diagnostics: {
            targetAchieved: true,
            requestedMinBytes: minBytes,
            requestedMaxBytes: maxBytes,
            achievedBytes: maxQ.length,
            chosenQuality: 100,
            iterations: iterations + 1,
            dimensionsReduced: false,
          },
        };
      }
      targetAchieved = false;
      explanation = `Output is ${Math.round(chosen.buffer.length / 1024)} KB, below minimum ${Math.round(minBytes / 1024)} KB for these dimensions.`;
    }

    return {
      buffer: chosen.buffer,
      diagnostics: {
        targetAchieved,
        requestedMinBytes: minBytes,
        requestedMaxBytes: maxBytes,
        achievedBytes: chosen.buffer.length,
        chosenQuality: chosen.quality,
        iterations,
        dimensionsReduced: false,
        explanation,
      },
    };
  }

  async createPassportPhoto(
    file: ValidatedFile,
    dto: PassportPhotoDto,
  ): Promise<{
    buffer: Buffer;
    metadata: FileOutputMetadata;
    diagnostics?: ImageCompressDiagnostics;
  }> {
    const start = performance.now();
    const preset = dto.presetId
      ? GOVERNMENT_DOCUMENT_PRESETS.find((p) => p.id === dto.presetId)
      : undefined;

    if (dto.presetId && !preset) {
      throw new BadRequestException({
        message: `Unknown government preset "${dto.presetId}".`,
        errorCode: 'UNKNOWN_PRESET',
      });
    }

    const width = dto.width ?? preset?.width ?? 3.5;
    const height = dto.height ?? preset?.height ?? 4.5;
    const unit = dto.unit ?? preset?.unit ?? 'cm';
    const dpi = dto.dpi ?? preset?.dpi ?? 300;
    const minBytes = (dto.minSizeKb ?? preset?.minSizeKb) ? (dto.minSizeKb ?? preset!.minSizeKb!) * 1024 : undefined;
    const maxBytes = (dto.maxSizeKb ?? preset?.maxSizeKb) ? (dto.maxSizeKb ?? preset!.maxSizeKb!) * 1024 : undefined;
    const bg = /^#[0-9a-fA-F]{6}$/.test(dto.backgroundColor ?? '') ? dto.backgroundColor : '#ffffff';

    const targetW = convertToPixels(width, unit, dpi);
    const targetH = convertToPixels(height, unit, dpi);

    const buildSinglePhoto = (quality: number) =>
      sharp(file.buffer, { limitInputPixels: this.config.maxImagePixels, failOn: 'error' })
        .rotate()
        .resize(targetW, targetH, {
          fit: dto.fit ?? 'cover',
          position: 'centre',
          background: bg,
        })
        .flatten({ background: bg })
        .withMetadata({ density: dpi })
        .jpeg({ quality, mozjpeg: true });

    if (dto.a4Sheet) {
      // Printable A4 sheet (2480 x 3508 px @ 300 DPI)
      const sheetW = Math.round(8.27 * dpi);
      const sheetH = Math.round(11.69 * dpi);
      const margin = Math.round(dpi * 0.2);
      if (targetW > sheetW - margin * 2 || targetH > sheetH - margin * 2) {
        throw new BadRequestException({
          message: 'This photo size is too large to place on an A4 sheet. Use a smaller size or turn off the A4 sheet option.',
          errorCode: 'SHEET_PHOTO_TOO_LARGE',
        });
      }
      const singleBuf = await buildSinglePhoto(95).toBuffer();
      const gap = Math.round(dpi * 0.16);
      const cols = Math.max(1, Math.floor((sheetW - margin * 2) / (targetW + gap)));
      const rows = Math.max(1, Math.floor((sheetH - margin * 2) / (targetH + gap)));
      const copies = Math.min(dto.sheetCopies ?? 8, cols * rows);

      const composites: OverlayOptions[] = [];
      const startX = Math.max(margin / 2, Math.floor((sheetW - (cols * targetW + (cols - 1) * gap)) / 2));
      const startY = margin;

      for (let i = 0; i < copies; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        composites.push({
          input: singleBuf,
          left: startX + col * (targetW + gap),
          top: startY + row * (targetH + gap),
        });
      }

      const sheetBuffer = await sharp({
        create: {
          width: sheetW,
          height: sheetH,
          channels: 3,
          background: '#ffffff',
        },
      })
        .composite(composites)
        .withMetadata({ density: dpi })
        .jpeg({ quality: 92, mozjpeg: true })
        .toBuffer();

      const stem = path.parse(file.sanitizedName).name;
      return {
        buffer: sheetBuffer,
        metadata: {
          fileName: `${stem}-a4-passport-sheet.jpg`,
          mimeType: 'image/jpeg',
          format: 'jpeg',
          originalSizeBytes: file.buffer.length,
          outputSizeBytes: sheetBuffer.length,
          compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, sheetBuffer.length),
          outputDimensions: { width: sheetW, height: sheetH, dpi: 300 },
          processingLocation: 'server',
          processingTimeMs: Math.round(performance.now() - start),
        },
      };
    }

    const { buffer, diagnostics } = await this.encodeWithSizeBounds(
      buildSinglePhoto,
      minBytes,
      maxBytes,
    );

    const stem = path.parse(file.sanitizedName).name;
    return {
      buffer,
      diagnostics,
      metadata: {
        fileName: `${stem}-passport-photo.jpg`,
        mimeType: 'image/jpeg',
        format: 'jpeg',
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: buffer.length,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, buffer.length),
        outputDimensions: { width: targetW, height: targetH, dpi },
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
        warnings: diagnostics.explanation ? [diagnostics.explanation] : undefined,
      },
    };
  }

  async resizeSignature(
    file: ValidatedFile,
    dto: SignatureResizeDto,
  ): Promise<{
    buffer: Buffer;
    metadata: FileOutputMetadata;
    diagnostics: ImageCompressDiagnostics;
  }> {
    const start = performance.now();
    const preset = dto.presetId
      ? GOVERNMENT_DOCUMENT_PRESETS.find((p) => p.id === dto.presetId)
      : undefined;

    if (dto.presetId && !preset) {
      throw new BadRequestException({
        message: `Unknown signature preset "${dto.presetId}".`,
        errorCode: 'UNKNOWN_PRESET',
      });
    }

    const width = dto.width ?? preset?.width ?? 140;
    const height = dto.height ?? preset?.height ?? 60;
    const unit = dto.unit ?? preset?.unit ?? 'px';
    const dpi = dto.dpi ?? preset?.dpi ?? 200;
    const minBytes = (dto.minSizeKb ?? preset?.minSizeKb) ? (dto.minSizeKb ?? preset!.minSizeKb!) * 1024 : undefined;
    const maxBytes = (dto.maxSizeKb ?? preset?.maxSizeKb) ? (dto.maxSizeKb ?? preset!.maxSizeKb!) * 1024 : undefined;

    const targetW = convertToPixels(width, unit, dpi);
    const targetH = convertToPixels(height, unit, dpi);

    // Preserve authentic signature strokes on a clean white canvas without altering ink pattern
    const buildSignature = (quality: number) =>
      sharp(file.buffer, { limitInputPixels: this.config.maxImagePixels, failOn: 'error' })
        .rotate()
        .resize(targetW, targetH, {
          fit: 'contain',
          background: '#ffffff',
        })
        .flatten({ background: '#ffffff' })
        .withMetadata({ density: dpi })
        .jpeg({ quality, mozjpeg: true });

    const { buffer, diagnostics } = await this.encodeWithSizeBounds(
      buildSignature,
      minBytes,
      maxBytes,
    );

    const stem = path.parse(file.sanitizedName).name;
    return {
      buffer,
      diagnostics,
      metadata: {
        fileName: `${stem}-signature.jpg`,
        mimeType: 'image/jpeg',
        format: 'jpeg',
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: buffer.length,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, buffer.length),
        outputDimensions: { width: targetW, height: targetH, dpi },
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
        warnings: diagnostics.explanation ? [diagnostics.explanation] : undefined,
      },
    };
  }

  async frontBackOnSinglePdfPage(
    front: ValidatedFile,
    back: ValidatedFile,
  ): Promise<{ buffer: Buffer; metadata: FileOutputMetadata }> {
    const start = performance.now();
    const doc = await PDFDocument.create();
    const a4 = PDF_PAGE_SIZES_PT.A4;
    const page = doc.addPage([a4.width, a4.height]);

    const margin = 42;
    const gap = 24;
    const maxSlotW = a4.width - margin * 2;
    const maxSlotH = (a4.height - margin * 2 - gap) / 2;

    const embedSide = async (file: ValidatedFile) => {
      const jpgBuf = await sharp(file.buffer, {
        limitInputPixels: this.config.maxImagePixels,
        failOn: 'error',
      })
        .rotate()
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 90, mozjpeg: true })
        .toBuffer();
      return doc.embedJpg(jpgBuf);
    };

    const frontImg = await embedSide(front);
    const backImg = await embedSide(back);

    const drawCentered = (
      img: Awaited<ReturnType<typeof doc.embedJpg>>,
      slotBottomY: number,
    ) => {
      const scale = Math.min(maxSlotW / img.width, maxSlotH / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      page.drawImage(img, {
        x: (a4.width - w) / 2,
        y: slotBottomY + (maxSlotH - h) / 2,
        width: w,
        height: h,
      });
    };

    drawCentered(frontImg, margin + maxSlotH + gap);
    drawCentered(backImg, margin);

    const buffer = Buffer.from(await doc.save({ useObjectStreams: true }));
    const origBytes = front.buffer.length + back.buffer.length;

    return {
      buffer,
      metadata: {
        fileName: 'filezyro-front-back-document.pdf',
        mimeType: 'application/pdf',
        format: 'pdf',
        originalSizeBytes: origBytes,
        outputSizeBytes: buffer.length,
        compressionRatioPercent: computeCompressionRatioPercent(origBytes, buffer.length),
        pageCount: 1,
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }
}
