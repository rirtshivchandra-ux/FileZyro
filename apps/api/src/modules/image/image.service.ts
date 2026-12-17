import { BadRequestException, Injectable } from '@nestjs/common';
import {
  computeCompressionRatioPercent,
  convertToPixels,
} from '@filesetu/processing-core';
import type {
  FileOutputMetadata,
  ImageCompressDiagnostics,
  ImageOutputFormat,
} from '@filesetu/shared-types';
import path from 'node:path';
import sharp, { type Metadata, type OutputInfo, type Sharp } from 'sharp';
import { loadAppConfig } from '../../config/app.config.js';
import type { ValidatedFile } from '../../common/validation/file-validation.service.js';
import {
  ImageAdjustDto,
  ImageCompressDto,
  ImageConvertDto,
  ImageCropDto,
  ImageResizeDto,
  ImageRotateDto,
  ImageWatermarkDto,
} from './dto/image.dto.js';

export interface ImageProcessOutput {
  buffer: Buffer;
  metadata: FileOutputMetadata;
  diagnostics?: ImageCompressDiagnostics;
}

const FORMAT_TO_MIME: Record<ImageOutputFormat, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  tiff: 'image/tiff',
};

@Injectable()
export class ImageService {
  private readonly config = loadAppConfig();

  private createSharpInstance(buffer: Uint8Array): Sharp {
    return sharp(buffer, {
      limitInputPixels: this.config.maxImagePixels,
      failOn: 'error',
    });
  }

  private resolveOutputFormat(
    requested?: ImageOutputFormat,
    detectedMime?: string,
  ): ImageOutputFormat {
    if (requested) return requested;
    if (detectedMime === 'image/png') return 'png';
    if (detectedMime === 'image/webp') return 'webp';
    if (detectedMime === 'image/avif') return 'avif';
    if (detectedMime === 'image/tiff') return 'tiff';
    return 'jpeg';
  }

  private buildOutputFileName(originalSanitized: string, format: ImageOutputFormat, suffix: string): string {
    const parsed = path.parse(originalSanitized);
    const ext = format === 'jpeg' ? 'jpg' : format;
    return `${parsed.name}-${suffix}.${ext}`;
  }

  private applyFormatEncoding(
    pipeline: Sharp,
    format: ImageOutputFormat,
    quality: number,
  ): Sharp {
    const clampedQuality = Math.min(100, Math.max(1, Math.round(quality)));
    switch (format) {
      case 'jpeg':
        return pipeline.flatten({ background: '#ffffff' }).jpeg({
          quality: clampedQuality,
          mozjpeg: true,
          chromaSubsampling: clampedQuality >= 80 ? '4:4:4' : '4:2:0',
        });
      case 'png':
        return pipeline.png({
          compressionLevel: 9,
          palette: clampedQuality < 95,
          quality: clampedQuality,
          effort: 8,
        });
      case 'webp':
        return pipeline.webp({ quality: clampedQuality, effort: 5 });
      case 'avif':
        return pipeline.avif({ quality: clampedQuality, effort: 4 });
      case 'tiff':
        return pipeline.tiff({ quality: clampedQuality, compression: 'lzw' });
    }
  }

  private async readSafeMetadata(buffer: Uint8Array): Promise<Metadata> {
    try {
      return await this.createSharpInstance(buffer).metadata();
    } catch {
      throw new BadRequestException({
        message: 'Unable to decode image. The file may be corrupted or exceed pixel safety limits.',
        errorCode: 'CORRUPTED_OR_OVERSIZED_IMAGE',
      });
    }
  }

  async inspectMetadata(file: ValidatedFile) {
    const meta = await this.readSafeMetadata(file.buffer);
    return {
      fileName: file.sanitizedName,
      mimeType: file.detectedMime,
      format: meta.format ?? file.detectedExt,
      width: meta.width ?? 0,
      height: meta.height ?? 0,
      dpi: meta.density,
      sizeBytes: file.buffer.length,
      hasAlpha: Boolean(meta.hasAlpha),
      pages: meta.pages ?? 1,
    };
  }

  async resize(file: ValidatedFile, dto: ImageResizeDto): Promise<ImageProcessOutput> {
    const start = performance.now();
    const origMeta = await this.readSafeMetadata(file.buffer);
    const origW = origMeta.width ?? 0;
    const origH = origMeta.height ?? 0;
    if (!origW || !origH) {
      throw new BadRequestException({
        message: 'Could not determine source image dimensions.',
        errorCode: 'MISSING_DIMENSIONS',
      });
    }

    const dpi = dto.dpi ?? origMeta.density ?? 300;
    let targetW: number | undefined;
    let targetH: number | undefined;

    if (dto.unit === 'percent' || dto.percentage !== undefined) {
      const pct = dto.percentage ?? dto.width ?? 100;
      targetW = convertToPixels(pct, 'percent', dpi, origW);
      targetH = convertToPixels(pct, 'percent', dpi, origH);
    } else {
      if (dto.width) targetW = convertToPixels(dto.width, dto.unit, dpi, origW);
      if (dto.height) targetH = convertToPixels(dto.height, dto.unit, dpi, origH);
    }

    if (!targetW && !targetH) {
      throw new BadRequestException({
        message: 'Provide at least width, height, or percentage to resize.',
        errorCode: 'INVALID_RESIZE_PARAMETERS',
      });
    }

    const format = this.resolveOutputFormat(dto.format, file.detectedMime);
    const quality = dto.quality ?? 88;

    let pipeline = this.createSharpInstance(file.buffer)
      .rotate() // auto-orient from EXIF before stripping
      .resize({
        width: targetW,
        height: targetH,
        fit: dto.maintainAspectRatio ? dto.fit : 'fill',
        withoutEnlargement: false,
      });

    if (dto.dpi) {
      pipeline = pipeline.withMetadata({ density: dto.dpi });
    }

    const { data, info } = await this.applyFormatEncoding(pipeline, format, quality).toBuffer({
      resolveWithObject: true,
    });

    return {
      buffer: data,
      metadata: {
        fileName: this.buildOutputFileName(file.sanitizedName, format, 'resized'),
        mimeType: FORMAT_TO_MIME[format],
        format,
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: data.length,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, data.length),
        originalDimensions: { width: origW, height: origH, dpi: origMeta.density },
        outputDimensions: { width: info.width, height: info.height, dpi: dto.dpi ?? origMeta.density },
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }

  async compress(file: ValidatedFile, dto: ImageCompressDto): Promise<ImageProcessOutput> {
    const start = performance.now();
    const origMeta = await this.readSafeMetadata(file.buffer);
    const origW = origMeta.width ?? 0;
    const origH = origMeta.height ?? 0;
    if (!origW || !origH) {
      throw new BadRequestException({
        message: 'Could not determine source image dimensions.',
        errorCode: 'MISSING_DIMENSIONS',
      });
    }

    const format = this.resolveOutputFormat(dto.format, file.detectedMime);
    const dpi = dto.dpi ?? origMeta.density ?? 300;
    const maxBytes = dto.maxSizeBytes ?? dto.targetSizeBytes;
    const minBytes = dto.minSizeBytes;

    if (minBytes && maxBytes && minBytes > maxBytes) {
      throw new BadRequestException({
        message: 'Minimum file size cannot exceed maximum file size.',
        errorCode: 'INVALID_SIZE_BOUNDS',
      });
    }

    let reqW = dto.width ? convertToPixels(dto.width, dto.unit, dpi, origW) : undefined;
    let reqH = dto.height ? convertToPixels(dto.height, dto.unit, dpi, origH) : undefined;

    const renderCandidate = async (
      quality: number,
      scaleFactor = 1,
    ): Promise<{ data: Buffer; info: OutputInfo }> => {
      let pipe = this.createSharpInstance(file.buffer).rotate();
      const targetW = reqW
        ? Math.max(1, Math.round(reqW * scaleFactor))
        : scaleFactor < 1
          ? Math.max(1, Math.round(origW * scaleFactor))
          : undefined;
      const targetH = reqH
        ? Math.max(1, Math.round(reqH * scaleFactor))
        : scaleFactor < 1
          ? Math.max(1, Math.round(origH * scaleFactor))
          : undefined;

      if (targetW || targetH) {
        pipe = pipe.resize({
          width: targetW,
          height: targetH,
          fit: dto.maintainAspectRatio ? 'inside' : 'fill',
        });
      }
      if (!dto.stripMetadata || dto.dpi) {
        pipe = pipe.withMetadata(dto.dpi ? { density: dto.dpi } : {});
      }
      return this.applyFormatEncoding(pipe, format, quality).toBuffer({ resolveWithObject: true });
    };

    // Simple quality-based compression if no target/max byte limit specified
    if (!maxBytes && !minBytes) {
      const q = dto.quality ?? 80;
      const { data, info } = await renderCandidate(q, 1);
      return {
        buffer: data,
        metadata: {
          fileName: this.buildOutputFileName(file.sanitizedName, format, 'compressed'),
          mimeType: FORMAT_TO_MIME[format],
          format,
          originalSizeBytes: file.buffer.length,
          outputSizeBytes: data.length,
          compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, data.length),
          originalDimensions: { width: origW, height: origH, dpi: origMeta.density },
          outputDimensions: { width: info.width, height: info.height, dpi: dto.dpi },
          processingLocation: 'server',
          processingTimeMs: Math.round(performance.now() - start),
        },
        diagnostics: {
          targetAchieved: true,
          achievedBytes: data.length,
          chosenQuality: q,
          iterations: 1,
          dimensionsReduced: false,
        },
      };
    }

    // Iterative binary search for highest quality <= maxBytes (and >= minBytes if specified)
    const upperLimit = maxBytes ?? Number.MAX_SAFE_INTEGER;
    let low = 5;
    let high = 98;
    let bestUnderMax: { data: Buffer; info: OutputInfo; quality: number } | null = null;
    let smallestCandidate: { data: Buffer; info: OutputInfo; quality: number } | null = null;
    let iterations = 0;

    while (low <= high) {
      iterations++;
      const mid = Math.floor((low + high) / 2);
      const res = await renderCandidate(mid, 1);
      if (!bestUnderMax && (!smallestCandidate || res.data.length < smallestCandidate.data.length)) {
        smallestCandidate = { ...res, quality: mid };
      }

      if (res.data.length <= upperLimit) {
        bestUnderMax = { ...res, quality: mid };
        smallestCandidate = null;
        low = mid + 1; // push higher for maximum practical quality
      } else {
        high = mid - 1;
      }
    }

    let dimensionsReduced = false;
    let chosen = bestUnderMax;

    // Only reduce dimensions if user explicitly allowed it AND quality=5 still exceeded maxBytes
    if (!chosen && dto.allowDimensionReduction && maxBytes) {
      const scales = [0.85, 0.72, 0.6, 0.5, 0.4, 0.3];
      for (const scale of scales) {
        iterations++;
        let sLow = 20;
        let sHigh = 85;
        let scaleBest: { data: Buffer; info: OutputInfo; quality: number } | null = null;
        while (sLow <= sHigh) {
          iterations++;
          const mid = Math.floor((sLow + sHigh) / 2);
          const res = await renderCandidate(mid, scale);
          if (res.data.length <= maxBytes) {
            scaleBest = { ...res, quality: mid };
            sLow = mid + 1;
          } else {
            sHigh = mid - 1;
          }
        }
        if (scaleBest) {
          chosen = scaleBest;
          dimensionsReduced = true;
          break;
        }
      }
    }

    const finalResult = chosen ?? smallestCandidate!;
    const warnings: string[] = [];
    let targetAchieved = true;
    let explanation: string | undefined;

    if (maxBytes && finalResult.data.length > maxBytes) {
      targetAchieved = false;
      explanation = dto.allowDimensionReduction
        ? `Even at minimum practical quality and dimension scaling, the smallest achievable size was ${Math.round(finalResult.data.length / 1024)} KB (requested max ${Math.round(maxBytes / 1024)} KB).`
        : `Could not reach ${Math.round(maxBytes / 1024)} KB at the required dimensions without reducing pixel size. Enable "Allow dimension reduction" or switch to JPEG/WebP for smaller sizes.`;
      warnings.push(explanation);
    } else if (minBytes && finalResult.data.length < minBytes) {
      // Try bumping quality to 100 if below minBytes
      const maxQRes = await renderCandidate(100, 1);
      if (maxQRes.data.length <= upperLimit && maxQRes.data.length >= minBytes) {
        finalResult.data = maxQRes.data;
        finalResult.info = maxQRes.info;
        finalResult.quality = 100;
      } else {
        targetAchieved = false;
        explanation = `Achieved ${Math.round(finalResult.data.length / 1024)} KB, which is below the requested minimum of ${Math.round(minBytes / 1024)} KB for this image's pixel dimensions.`;
        warnings.push(explanation);
      }
    }

    return {
      buffer: finalResult.data,
      metadata: {
        fileName: this.buildOutputFileName(file.sanitizedName, format, 'compressed'),
        mimeType: FORMAT_TO_MIME[format],
        format,
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: finalResult.data.length,
        compressionRatioPercent: computeCompressionRatioPercent(
          file.buffer.length,
          finalResult.data.length,
        ),
        originalDimensions: { width: origW, height: origH, dpi: origMeta.density },
        outputDimensions: {
          width: finalResult.info.width,
          height: finalResult.info.height,
          dpi: dto.dpi ?? origMeta.density,
        },
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
        warnings: warnings.length > 0 ? warnings : undefined,
      },
      diagnostics: {
        targetAchieved,
        requestedMaxBytes: maxBytes,
        requestedMinBytes: minBytes,
        achievedBytes: finalResult.data.length,
        chosenQuality: finalResult.quality,
        iterations,
        dimensionsReduced,
        explanation,
      },
    };
  }

  async convert(file: ValidatedFile, dto: ImageConvertDto): Promise<ImageProcessOutput> {
    const start = performance.now();
    const origMeta = await this.readSafeMetadata(file.buffer);
    let pipe = this.createSharpInstance(file.buffer).rotate();
    if (!dto.stripMetadata || dto.dpi) {
      pipe = pipe.withMetadata(dto.dpi ? { density: dto.dpi } : {});
    }
    const { data, info } = await this.applyFormatEncoding(pipe, dto.format, dto.quality ?? 88).toBuffer({
      resolveWithObject: true,
    });
    return {
      buffer: data,
      metadata: {
        fileName: this.buildOutputFileName(file.sanitizedName, dto.format, 'converted'),
        mimeType: FORMAT_TO_MIME[dto.format],
        format: dto.format,
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: data.length,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, data.length),
        originalDimensions: { width: origMeta.width ?? 0, height: origMeta.height ?? 0, dpi: origMeta.density },
        outputDimensions: { width: info.width, height: info.height, dpi: dto.dpi ?? origMeta.density },
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }

  async crop(file: ValidatedFile, dto: ImageCropDto): Promise<ImageProcessOutput> {
    const start = performance.now();
    const origMeta = await this.readSafeMetadata(file.buffer);
    const origW = origMeta.width ?? 0;
    const origH = origMeta.height ?? 0;
    if (dto.left + dto.width > origW || dto.top + dto.height > origH) {
      throw new BadRequestException({
        message: `Crop region (${dto.left}+${dto.width} x ${dto.top}+${dto.height}) exceeds image dimensions (${origW}x${origH}).`,
        errorCode: 'CROP_OUT_OF_BOUNDS',
      });
    }
    const format = this.resolveOutputFormat(dto.format, file.detectedMime);
    const pipe = this.createSharpInstance(file.buffer)
      .rotate()
      .extract({ left: dto.left, top: dto.top, width: dto.width, height: dto.height });
    const { data, info } = await this.applyFormatEncoding(pipe, format, dto.quality ?? 90).toBuffer({
      resolveWithObject: true,
    });
    return {
      buffer: data,
      metadata: {
        fileName: this.buildOutputFileName(file.sanitizedName, format, 'cropped'),
        mimeType: FORMAT_TO_MIME[format],
        format,
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: data.length,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, data.length),
        originalDimensions: { width: origW, height: origH },
        outputDimensions: { width: info.width, height: info.height },
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }

  async rotate(file: ValidatedFile, dto: ImageRotateDto): Promise<ImageProcessOutput> {
    const start = performance.now();
    const origMeta = await this.readSafeMetadata(file.buffer);
    const format = this.resolveOutputFormat(dto.format, file.detectedMime);
    let pipe = this.createSharpInstance(file.buffer);
    if (dto.angle !== undefined && dto.angle !== 0) {
      pipe = pipe.rotate(dto.angle, { background: dto.background ?? '#ffffff' });
    } else {
      pipe = pipe.rotate();
    }
    if (dto.flipVertical) pipe = pipe.flip();
    if (dto.flipHorizontal) pipe = pipe.flop();

    const { data, info } = await this.applyFormatEncoding(pipe, format, dto.quality ?? 90).toBuffer({
      resolveWithObject: true,
    });
    return {
      buffer: data,
      metadata: {
        fileName: this.buildOutputFileName(file.sanitizedName, format, 'rotated'),
        mimeType: FORMAT_TO_MIME[format],
        format,
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: data.length,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, data.length),
        originalDimensions: { width: origMeta.width ?? 0, height: origMeta.height ?? 0 },
        outputDimensions: { width: info.width, height: info.height },
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }

  async adjust(file: ValidatedFile, dto: ImageAdjustDto): Promise<ImageProcessOutput> {
    const start = performance.now();
    const origMeta = await this.readSafeMetadata(file.buffer);
    const format = this.resolveOutputFormat(dto.format, file.detectedMime);
    let pipe = this.createSharpInstance(file.buffer).rotate();

    if (dto.brightness !== undefined || dto.saturation !== undefined) {
      pipe = pipe.modulate({
        brightness: dto.brightness ?? 1,
        saturation: dto.saturation ?? 1,
      });
    }
    if (dto.contrast !== undefined && dto.contrast !== 1) {
      const a = dto.contrast;
      const b = 128 * (1 - a);
      pipe = pipe.linear(a, b);
    }
    if (dto.sharpen !== undefined && dto.sharpen > 0) {
      pipe = pipe.sharpen({ sigma: Math.min(10, Math.max(0.3, dto.sharpen)) });
    }
    if (!dto.stripMetadata || dto.dpi) {
      pipe = pipe.withMetadata(dto.dpi ? { density: dto.dpi } : {});
    }

    const { data, info } = await this.applyFormatEncoding(pipe, format, dto.quality ?? 90).toBuffer({
      resolveWithObject: true,
    });
    return {
      buffer: data,
      metadata: {
        fileName: this.buildOutputFileName(file.sanitizedName, format, 'adjusted'),
        mimeType: FORMAT_TO_MIME[format],
        format,
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: data.length,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, data.length),
        originalDimensions: { width: origMeta.width ?? 0, height: origMeta.height ?? 0 },
        outputDimensions: { width: info.width, height: info.height, dpi: dto.dpi ?? origMeta.density },
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }

  async watermark(file: ValidatedFile, dto: ImageWatermarkDto): Promise<ImageProcessOutput> {
    const start = performance.now();
    const origMeta = await this.readSafeMetadata(file.buffer);
    const width = origMeta.width ?? 800;
    const height = origMeta.height ?? 600;
    const format = this.resolveOutputFormat(dto.format, file.detectedMime);

    const safeText = dto.text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .slice(0, 80);

    const fontSize = Math.min(dto.fontSize, Math.max(14, Math.floor(width / 10)));
    const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(dto.color) ? dto.color : '#ffffff';

    let x = '50%';
    let y = '50%';
    let anchor = 'middle';
    if (dto.position === 'top-left') {
      x = '24';
      y = `${fontSize + 20}`;
      anchor = 'start';
    } else if (dto.position === 'top-right') {
      x = `${width - 24}`;
      y = `${fontSize + 20}`;
      anchor = 'end';
    } else if (dto.position === 'bottom-left') {
      x = '24';
      y = `${Math.max(fontSize + 10, height - 24)}`;
      anchor = 'start';
    } else if (dto.position === 'bottom-right') {
      x = `${width - 24}`;
      y = `${Math.max(fontSize + 10, height - 24)}`;
      anchor = 'end';
    }

    const svgOverlay =
      dto.position === 'tile'
        ? `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
             <defs>
               <pattern id="wm" width="260" height="160" patternUnits="userSpaceOnUse" patternTransform="rotate(-25)">
                 <text x="20" y="90" font-family="sans-serif" font-size="${fontSize}" font-weight="700" fill="${safeColor}" fill-opacity="${dto.opacity}">${safeText}</text>
               </pattern>
             </defs>
             <rect width="100%" height="100%" fill="url(#wm)" />
           </svg>`
        : `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
             <text x="${x}" y="${y}" text-anchor="${anchor}" font-family="sans-serif" font-size="${fontSize}" font-weight="700" fill="${safeColor}" fill-opacity="${dto.opacity}">${safeText}</text>
           </svg>`;

    const pipe = this.createSharpInstance(file.buffer)
      .rotate()
      .composite([{ input: Buffer.from(svgOverlay), top: 0, left: 0 }]);

    const { data, info } = await this.applyFormatEncoding(pipe, format, dto.quality ?? 90).toBuffer({
      resolveWithObject: true,
    });

    return {
      buffer: data,
      metadata: {
        fileName: this.buildOutputFileName(file.sanitizedName, format, 'watermarked'),
        mimeType: FORMAT_TO_MIME[format],
        format,
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: data.length,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, data.length),
        originalDimensions: { width, height },
        outputDimensions: { width: info.width, height: info.height },
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }
}
