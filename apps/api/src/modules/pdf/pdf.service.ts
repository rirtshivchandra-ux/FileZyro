import { BadRequestException, Injectable } from '@nestjs/common';
import {
  computeCompressionRatioPercent,
  parsePageRanges,
  resolvePdfPageSize,
} from '@filesetu/processing-core';
import type { AdvancedPdfEngine, FileOutputMetadata } from '@filesetu/shared-types';
import path from 'node:path';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { loadAppConfig } from '../../config/app.config.js';
import type { ValidatedFile } from '../../common/validation/file-validation.service.js';
import {
  PdfExtractPagesDto,
  PdfOptimizeDto,
  PdfOrganizeDto,
  PdfResizeDto,
  PdfRotateDto,
  PdfSplitDto,
} from './dto/pdf.dto.js';

export interface PdfBinaryOutput {
  buffer: Buffer;
  metadata: FileOutputMetadata;
}

export interface PdfSplitPart {
  fileName: string;
  pageCount: number;
  sizeBytes: number;
  base64: string;
}

@Injectable()
export class PdfService {
  private readonly config = loadAppConfig();
  private readonly advancedEngines: AdvancedPdfEngine[] = [];

  registerAdvancedEngine(engine: AdvancedPdfEngine): void {
    this.advancedEngines.push(engine);
  }

  getAdvancedCapabilities() {
    return this.advancedEngines.map((e) => ({ name: e.name, available: e.available }));
  }

  private async loadPdfSafe(buffer: Uint8Array): Promise<PDFDocument> {
    let doc: PDFDocument;
    try {
      doc = await PDFDocument.load(buffer, { ignoreEncryption: false });
    } catch {
      throw new BadRequestException({
        message: 'Could not open PDF. The file may be corrupted or password-encrypted.',
        errorCode: 'CORRUPTED_OR_ENCRYPTED_PDF',
      });
    }
    if (doc.getPageCount() === 0) {
      throw new BadRequestException({
        message: 'The uploaded PDF contains zero pages.',
        errorCode: 'EMPTY_PDF',
      });
    }
    if (doc.getPageCount() > this.config.maxPdfPages) {
      throw new BadRequestException({
        message: `PDF exceeds maximum limit of ${this.config.maxPdfPages} pages.`,
        errorCode: 'PDF_PAGE_LIMIT_EXCEEDED',
      });
    }
    return doc;
  }

  private baseName(sanitizedName: string, suffix: string): string {
    return `${path.parse(sanitizedName).name}-${suffix}.pdf`;
  }

  async merge(files: ValidatedFile[]): Promise<PdfBinaryOutput> {
    if (files.length < 2) {
      throw new BadRequestException({
        message: 'Provide at least two PDF files to merge.',
        errorCode: 'MIN_TWO_PDFS_REQUIRED',
      });
    }
    const start = performance.now();
    const merged = await PDFDocument.create();
    let totalInputBytes = 0;

    for (const file of files) {
      totalInputBytes += file.buffer.length;
      const src = await this.loadPdfSafe(file.buffer);
      if (merged.getPageCount() + src.getPageCount() > this.config.maxPdfPages) {
        throw new BadRequestException({
          message: `Combined PDF exceeds limit of ${this.config.maxPdfPages} pages.`,
          errorCode: 'PDF_PAGE_LIMIT_EXCEEDED',
        });
      }
      const copied = await merged.copyPages(src, src.getPageIndices());
      for (const page of copied) {
        merged.addPage(page);
      }
    }

    const bytes = await merged.save({ useObjectStreams: true });
    const buffer = Buffer.from(bytes);
    return {
      buffer,
      metadata: {
        fileName: 'filezyro-merged.pdf',
        mimeType: 'application/pdf',
        format: 'pdf',
        originalSizeBytes: totalInputBytes,
        outputSizeBytes: buffer.length,
        compressionRatioPercent: computeCompressionRatioPercent(totalInputBytes, buffer.length),
        pageCount: merged.getPageCount(),
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }

  async extractPages(file: ValidatedFile, dto: PdfExtractPagesDto): Promise<PdfBinaryOutput> {
    const start = performance.now();
    const src = await this.loadPdfSafe(file.buffer);
    const indices = parsePageRanges(dto.ranges, src.getPageCount());
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, indices);
    for (const p of copied) out.addPage(p);

    const buffer = Buffer.from(await out.save({ useObjectStreams: true }));
    return {
      buffer,
      metadata: {
        fileName: this.baseName(file.sanitizedName, 'extracted'),
        mimeType: 'application/pdf',
        format: 'pdf',
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: buffer.length,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, buffer.length),
        pageCount: out.getPageCount(),
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }

  async split(file: ValidatedFile, dto: PdfSplitDto): Promise<{
    parts: PdfSplitPart[];
    metadata: FileOutputMetadata;
  }> {
    const start = performance.now();
    const src = await this.loadPdfSafe(file.buffer);
    const total = src.getPageCount();
    const groups: number[][] = [];

    if (dto.mode === 'ranges') {
      if (!dto.ranges) {
        throw new BadRequestException({
          message: 'Page ranges are required when split mode is "ranges".',
          errorCode: 'MISSING_RANGES',
        });
      }
      const segments = dto.ranges.split(';').map((s) => s.trim()).filter(Boolean);
      for (const seg of segments) {
        groups.push(parsePageRanges(seg, total));
      }
    } else if (dto.mode === 'every-n-pages') {
      const step = dto.everyN ?? 1;
      for (let i = 0; i < total; i += step) {
        const slice: number[] = [];
        for (let j = i; j < Math.min(i + step, total); j++) slice.push(j);
        groups.push(slice);
      }
    } else {
      for (let i = 0; i < total; i++) groups.push([i]);
    }

    const parts: PdfSplitPart[] = [];
    let totalOutBytes = 0;
    const stem = path.parse(file.sanitizedName).name;

    for (let idx = 0; idx < groups.length; idx++) {
      const partDoc = await PDFDocument.create();
      const pages = await partDoc.copyPages(src, groups[idx]);
      for (const p of pages) partDoc.addPage(p);
      const bytes = Buffer.from(await partDoc.save({ useObjectStreams: true }));
      totalOutBytes += bytes.length;
      parts.push({
        fileName: `${stem}-part-${idx + 1}.pdf`,
        pageCount: partDoc.getPageCount(),
        sizeBytes: bytes.length,
        base64: bytes.toString('base64'),
      });
    }

    return {
      parts,
      metadata: {
        fileName: `${stem}-split.json`,
        mimeType: 'application/json',
        format: 'pdf',
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: totalOutBytes,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, totalOutBytes),
        pageCount: total,
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }

  async rotate(file: ValidatedFile, dto: PdfRotateDto): Promise<PdfBinaryOutput> {
    const start = performance.now();
    const doc = await this.loadPdfSafe(file.buffer);
    const total = doc.getPageCount();
    const targetIndices = dto.pages?.trim()
      ? new Set(parsePageRanges(dto.pages, total))
      : new Set(doc.getPageIndices());

    const pages = doc.getPages();
    for (const idx of targetIndices) {
      const page = pages[idx];
      const current = page.getRotation().angle;
      page.setRotation(degrees((current + dto.angle) % 360));
    }

    const buffer = Buffer.from(await doc.save({ useObjectStreams: true }));
    return {
      buffer,
      metadata: {
        fileName: this.baseName(file.sanitizedName, 'rotated'),
        mimeType: 'application/pdf',
        format: 'pdf',
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: buffer.length,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, buffer.length),
        pageCount: total,
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }

  async resize(file: ValidatedFile, dto: PdfResizeDto): Promise<PdfBinaryOutput> {
    const start = performance.now();
    const src = await this.loadPdfSafe(file.buffer);
    const targetSize = resolvePdfPageSize(
      dto.pageSize,
      dto.customWidthPt,
      dto.customHeightPt,
      dto.orientation,
    );

    const out = await PDFDocument.create();
    const embeddedPages = await out.embedPages(src.getPages());

    for (const embedded of embeddedPages) {
      const page = out.addPage([targetSize.width, targetSize.height]);
      const scale = Math.min(
        targetSize.width / embedded.width,
        targetSize.height / embedded.height,
      );
      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;
      page.drawPage(embedded, {
        x: (targetSize.width - drawW) / 2,
        y: (targetSize.height - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }

    const buffer = Buffer.from(await out.save({ useObjectStreams: true }));
    return {
      buffer,
      metadata: {
        fileName: this.baseName(file.sanitizedName, `resized-${dto.pageSize.toLowerCase()}`),
        mimeType: 'application/pdf',
        format: 'pdf',
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: buffer.length,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, buffer.length),
        pageCount: out.getPageCount(),
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }

  async organize(file: ValidatedFile, dto: PdfOrganizeDto): Promise<PdfBinaryOutput> {
    const start = performance.now();
    const src = await this.loadPdfSafe(file.buffer);
    const total = src.getPageCount();
    if (!dto.pages || dto.pages.length === 0) {
      throw new BadRequestException({
        message: 'At least one page operation is required.',
        errorCode: 'EMPTY_PAGE_LIST',
      });
    }

    for (const item of dto.pages) {
      if (item.sourcePageIndex < 0 || item.sourcePageIndex >= total) {
        throw new BadRequestException({
          message: `Page index ${item.sourcePageIndex + 1} is out of bounds for ${total}-page PDF.`,
          errorCode: 'INVALID_PAGE_INDEX',
        });
      }
    }

    const out = await PDFDocument.create();
    const font = await out.embedFont(StandardFonts.Helvetica);

    for (let i = 0; i < dto.pages.length; i++) {
      const op = dto.pages[i];
      const [copied] = await out.copyPages(src, [op.sourcePageIndex]);
      if (op.rotation) {
        const cur = copied.getRotation().angle;
        copied.setRotation(degrees((cur + op.rotation) % 360));
      }
      const added = out.addPage(copied);
      const { width, height } = added.getSize();

      if (dto.addPageNumbers) {
        const label = `${i + 1} / ${dto.pages.length}`;
        const pos = dto.pageNumberPosition ?? 'bottom-center';
        const x =
          pos === 'bottom-center'
            ? width / 2 - font.widthOfTextAtSize(label, 10) / 2
            : width - 48;
        const y = pos === 'top-right' ? height - 28 : 20;
        added.drawText(label, {
          x,
          y,
          size: 10,
          font,
          color: rgb(0.25, 0.25, 0.3),
        });
      }

      if (dto.watermarkText?.trim()) {
        const wm = dto.watermarkText.trim().slice(0, 60);
        const wmSize = Math.min(42, Math.max(18, width / 14));
        const textWidth = font.widthOfTextAtSize(wm, wmSize);
        added.drawText(wm, {
          x: Math.max(24, (width - textWidth * 0.7) / 2),
          y: height / 2,
          size: wmSize,
          font,
          rotate: degrees(35),
          opacity: dto.watermarkOpacity ?? 0.22,
          color: rgb(0.4, 0.42, 0.55),
        });
      }
    }

    const buffer = Buffer.from(await out.save({ useObjectStreams: true }));
    return {
      buffer,
      metadata: {
        fileName: this.baseName(file.sanitizedName, 'organized'),
        mimeType: 'application/pdf',
        format: 'pdf',
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: buffer.length,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, buffer.length),
        pageCount: out.getPageCount(),
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
      },
    };
  }

  async optimizeBasic(file: ValidatedFile, dto: PdfOptimizeDto): Promise<PdfBinaryOutput> {
    const start = performance.now();
    const src = await this.loadPdfSafe(file.buffer);
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, src.getPageIndices());
    for (const p of copied) out.addPage(p);

    if (!dto.stripMetadata) {
      out.setTitle(src.getTitle() ?? '');
      out.setAuthor(src.getAuthor() ?? '');
    } else {
      out.setTitle('');
      out.setAuthor('');
      out.setSubject('');
      out.setKeywords([]);
      out.setProducer('FileZyro');
      out.setCreator('FileZyro');
    }

    const buffer = Buffer.from(
      await out.save({
        useObjectStreams: dto.useObjectStreams,
        addDefaultPage: false,
      }),
    );

    const warnings: string[] = [
      'Basic pdf-lib structural optimization applied (object streams & metadata cleanup). Deep image recompression requires an external engine such as Ghostscript or qpdf in a later phase.',
    ];

    return {
      buffer,
      metadata: {
        fileName: this.baseName(file.sanitizedName, 'optimized'),
        mimeType: 'application/pdf',
        format: 'pdf',
        originalSizeBytes: file.buffer.length,
        outputSizeBytes: buffer.length,
        compressionRatioPercent: computeCompressionRatioPercent(file.buffer.length, buffer.length),
        pageCount: out.getPageCount(),
        processingLocation: 'server',
        processingTimeMs: Math.round(performance.now() - start),
        warnings,
      },
    };
  }
}
