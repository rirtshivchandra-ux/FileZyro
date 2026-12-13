import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import {
  computeCompressionRatioPercent,
  parsePageRanges,
  resolvePdfPageSize,
} from '@filesetu/processing-core';
import type {
  FileOutputMetadata,
  PdfOrganizeRequest,
  PdfPageSizeName,
  ProcessingOptions,
  ProcessingResult,
} from '@filesetu/shared-types';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';

export interface RenderedPdfPageThumb {
  pageIndex: number;
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
  rotation: number;
}

@Injectable({ providedIn: 'root' })
export class BrowserPdfEngineService {
  private readonly platformId = inject(PLATFORM_ID);
  private pdfJsReady = false;

  private async getPdfJs() {
    if (!isPlatformBrowser(this.platformId)) {
      throw new Error('PDF.js rendering runs only in the browser.');
    }
    const pdfjs = await import('pdfjs-dist');
    if (!this.pdfJsReady) {
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      this.pdfJsReady = true;
    }
    return pdfjs;
  }

  async renderThumbnails(
    file: File,
    scale = 0.45,
    onPageRendered?: (done: number, total: number) => void,
  ): Promise<RenderedPdfPageThumb[]> {
    const pdfjs = await this.getPdfJs();
    const bytes = await file.arrayBuffer();
    const doc = await pdfjs.getDocument({ data: bytes }).promise;
    const thumbs: RenderedPdfPageThumb[] = [];

    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      }
      thumbs.push({
        pageIndex: pageNum - 1,
        pageNumber: pageNum,
        dataUrl: canvas.toDataURL('image/jpeg', 0.8),
        width: canvas.width,
        height: canvas.height,
        rotation: 0,
      });
      onPageRendered?.(pageNum, doc.numPages);
    }
    return thumbs;
  }

  async pdfToImages(
    file: File,
    format: 'jpeg' | 'png',
    scale = 2.0,
    ctx?: ProcessingOptions,
  ): Promise<Array<{ fileName: string; data: Uint8Array; width: number; height: number; mimeType: string }>> {
    const pdfjs = await this.getPdfJs();
    const bytes = await file.arrayBuffer();
    const doc = await pdfjs.getDocument({ data: bytes }).promise;
    const stem = file.name.replace(/\.[^.]+$/, '');
    const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
    const ext = format === 'png' ? 'png' : 'jpg';
    const results: Array<{ fileName: string; data: Uint8Array; width: number; height: number; mimeType: string }> = [];

    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      if (ctx?.signal?.aborted) {
        throw new DOMException('Cancelled by user.', 'AbortError');
      }
      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const c2d = canvas.getContext('2d');
      if (!c2d) throw new Error('Canvas unavailable.');
      if (format === 'jpeg') {
        c2d.fillStyle = '#ffffff';
        c2d.fillRect(0, 0, canvas.width, canvas.height);
      }
      await page.render({ canvasContext: c2d, viewport, canvas }).promise;

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Image conversion failed.'))),
          mimeType,
          0.92,
        );
      });
      results.push({
        fileName: `${stem}-page-${pageNum}.${ext}`,
        data: new Uint8Array(await blob.arrayBuffer()),
        width: canvas.width,
        height: canvas.height,
        mimeType,
      });

      ctx?.onProgress?.({
        stage: 'processing',
        percent: Math.round((pageNum / doc.numPages) * 100),
        message: `Rendering page ${pageNum} of ${doc.numPages}...`,
      });
    }
    return results;
  }

  async mergePdfs(files: File[], ctx?: ProcessingOptions): Promise<ProcessingResult> {
    const start = performance.now();
    const merged = await PDFDocument.create();
    let totalInputBytes = 0;

    for (let i = 0; i < files.length; i++) {
      if (ctx?.signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      const f = files[i];
      totalInputBytes += f.size;
      const src = await PDFDocument.load(await f.arrayBuffer());
      const copied = await merged.copyPages(src, src.getPageIndices());
      for (const p of copied) merged.addPage(p);
      ctx?.onProgress?.({
        stage: 'processing',
        percent: Math.round(((i + 1) / files.length) * 90),
        message: `Merged ${i + 1} of ${files.length} PDFs locally...`,
      });
    }

    const bytes = await merged.save({ useObjectStreams: true });
    const metadata: FileOutputMetadata = {
      fileName: 'filezyro-merged.pdf',
      mimeType: 'application/pdf',
      format: 'pdf',
      originalSizeBytes: totalInputBytes,
      outputSizeBytes: bytes.length,
      compressionRatioPercent: computeCompressionRatioPercent(totalInputBytes, bytes.length),
      pageCount: merged.getPageCount(),
      processingLocation: 'browser',
      processingTimeMs: Math.round(performance.now() - start),
    };
    ctx?.onProgress?.({ stage: 'done', percent: 100, message: 'Merged locally in browser.' });
    return { data: bytes, metadata };
  }

  async extractOrOrganizePdf(
    file: File,
    request: PdfOrganizeRequest,
    resizeTo?: { pageSize: PdfPageSizeName; orientation?: 'portrait' | 'landscape'; customW?: number; customH?: number },
    ctx?: ProcessingOptions,
  ): Promise<ProcessingResult> {
    const start = performance.now();
    ctx?.onProgress?.({ stage: 'processing', percent: 45, message: 'Applying page operations locally...' });
    const src = await PDFDocument.load(await file.arrayBuffer());
    const out = await PDFDocument.create();
    const font = await out.embedFont(StandardFonts.Helvetica);

    for (let i = 0; i < request.pages.length; i++) {
      const op = request.pages[i];
      const [copied] = await out.copyPages(src, [op.sourcePageIndex]);
      if (op.rotation) {
        const cur = copied.getRotation().angle;
        copied.setRotation(degrees((cur + op.rotation) % 360));
      }

      let added = out.addPage(copied);
      if (resizeTo) {
        const target = resolvePdfPageSize(
          resizeTo.pageSize,
          resizeTo.customW,
          resizeTo.customH,
          resizeTo.orientation ?? 'portrait',
        );
        const embedded = await out.embedPage(added);
        out.removePage(out.getPageCount() - 1);
        added = out.addPage([target.width, target.height]);
        const scale = Math.min(target.width / embedded.width, target.height / embedded.height);
        const w = embedded.width * scale;
        const h = embedded.height * scale;
        added.drawPage(embedded, {
          x: (target.width - w) / 2,
          y: (target.height - h) / 2,
          width: w,
          height: h,
        });
      }

      const { width, height } = added.getSize();
      if (request.addPageNumbers) {
        const label = `${i + 1} / ${request.pages.length}`;
        const pos = request.pageNumberPosition ?? 'bottom-center';
        const x =
          pos === 'bottom-center'
            ? width / 2 - font.widthOfTextAtSize(label, 10) / 2
            : width - 48;
        const y = pos === 'top-right' ? height - 28 : 20;
        added.drawText(label, { x, y, size: 10, font, color: rgb(0.25, 0.25, 0.3) });
      }

      if (request.watermarkText?.trim()) {
        const wm = request.watermarkText.trim().slice(0, 60);
        const wmSize = Math.min(42, Math.max(18, width / 14));
        const textWidth = font.widthOfTextAtSize(wm, wmSize);
        added.drawText(wm, {
          x: Math.max(24, (width - textWidth * 0.7) / 2),
          y: height / 2,
          size: wmSize,
          font,
          rotate: degrees(35),
          opacity: request.watermarkOpacity ?? 0.22,
          color: rgb(0.4, 0.42, 0.55),
        });
      }
    }

    const bytes = await out.save({ useObjectStreams: true });
    const stem = file.name.replace(/\.[^.]+$/, '');
    const metadata: FileOutputMetadata = {
      fileName: `${stem}-organized.pdf`,
      mimeType: 'application/pdf',
      format: 'pdf',
      originalSizeBytes: file.size,
      outputSizeBytes: bytes.length,
      compressionRatioPercent: computeCompressionRatioPercent(file.size, bytes.length),
      pageCount: out.getPageCount(),
      processingLocation: 'browser',
      processingTimeMs: Math.round(performance.now() - start),
    };
    ctx?.onProgress?.({ stage: 'done', percent: 100, message: 'Completed locally in browser.' });
    return { data: bytes, metadata };
  }

  async splitByRanges(
    file: File,
    rangesInput: string,
    mode: 'ranges' | 'every-n-pages' | 'single-pages',
    everyN = 1,
  ): Promise<Array<{ fileName: string; data: Uint8Array; pageCount: number }>> {
    const src = await PDFDocument.load(await file.arrayBuffer());
    const total = src.getPageCount();
    const groups: number[][] = [];

    if (mode === 'ranges') {
      const segments = rangesInput.split(';').map((s) => s.trim()).filter(Boolean);
      for (const seg of segments) {
        groups.push(parsePageRanges(seg, total));
      }
    } else if (mode === 'every-n-pages') {
      const step = Math.max(1, everyN);
      for (let i = 0; i < total; i += step) {
        const slice: number[] = [];
        for (let j = i; j < Math.min(i + step, total); j++) slice.push(j);
        groups.push(slice);
      }
    } else {
      for (let i = 0; i < total; i++) groups.push([i]);
    }

    const stem = file.name.replace(/\.[^.]+$/, '');
    const outputs: Array<{ fileName: string; data: Uint8Array; pageCount: number }> = [];
    for (let i = 0; i < groups.length; i++) {
      const doc = await PDFDocument.create();
      const copied = await doc.copyPages(src, groups[i]);
      for (const p of copied) doc.addPage(p);
      outputs.push({
        fileName: `${stem}-part-${i + 1}.pdf`,
        data: await doc.save({ useObjectStreams: true }),
        pageCount: doc.getPageCount(),
      });
    }
    return outputs;
  }

  async imagesToPdf(
    files: File[],
    options: {
      pageSize: PdfPageSizeName;
      orientation: 'portrait' | 'landscape';
      marginPt: number;
      customWidthPt?: number;
      customHeightPt?: number;
    },
    ctx?: ProcessingOptions,
  ): Promise<ProcessingResult> {
    const start = performance.now();
    const doc = await PDFDocument.create();
    const pageDims = resolvePdfPageSize(
      options.pageSize,
      options.customWidthPt,
      options.customHeightPt,
      options.orientation,
    );
    const margin = Math.min(options.marginPt, Math.min(pageDims.width, pageDims.height) / 3);
    let totalInputBytes = 0;

    for (let i = 0; i < files.length; i++) {
      if (ctx?.signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      const file = files[i];
      totalInputBytes += file.size;

      // Normalize WebP/other browser-readable images via canvas to JPEG/PNG if needed
      let embedded;
      if (file.type === 'image/png') {
        embedded = await doc.embedPng(await file.arrayBuffer());
      } else if (file.type === 'image/jpeg') {
        embedded = await doc.embedJpg(await file.arrayBuffer());
      } else {
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const c2d = canvas.getContext('2d')!;
        c2d.fillStyle = '#ffffff';
        c2d.fillRect(0, 0, canvas.width, canvas.height);
        c2d.drawImage(bitmap, 0, 0);
        bitmap.close();
        const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', 0.92));
        embedded = await doc.embedJpg(await blob.arrayBuffer());
      }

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

      ctx?.onProgress?.({
        stage: 'processing',
        percent: Math.round(((i + 1) / files.length) * 90),
        message: `Added image ${i + 1} of ${files.length}...`,
      });
    }

    const bytes = await doc.save({ useObjectStreams: true });
    const metadata: FileOutputMetadata = {
      fileName: 'filezyro-images.pdf',
      mimeType: 'application/pdf',
      format: 'pdf',
      originalSizeBytes: totalInputBytes,
      outputSizeBytes: bytes.length,
      compressionRatioPercent: computeCompressionRatioPercent(totalInputBytes, bytes.length),
      pageCount: doc.getPageCount(),
      processingLocation: 'browser',
      processingTimeMs: Math.round(performance.now() - start),
    };
    ctx?.onProgress?.({ stage: 'done', percent: 100, message: 'PDF generated locally in browser.' });
    return { data: bytes, metadata };
  }
}
