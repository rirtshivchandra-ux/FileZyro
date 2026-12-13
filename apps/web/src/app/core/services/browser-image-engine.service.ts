import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { computeCompressionRatioPercent, convertToPixels } from '@filesetu/processing-core';
import type {
  FileOutputMetadata,
  ImageOutputFormat,
  ImageResizeRequest,
  ProcessingOptions,
  ProcessingResult,
} from '@filesetu/shared-types';
import type { WorkerImageJob, WorkerImageResult } from '../../workers/image-processor.worker';

const FORMAT_MIME: Record<ImageOutputFormat, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  tiff: 'image/tiff',
};

@Injectable({ providedIn: 'root' })
export class BrowserImageEngineService {
  private readonly platformId = inject(PLATFORM_ID);

  canHandleLocally(format?: ImageOutputFormat, requiresExactSizeBytes?: boolean): boolean {
    if (!isPlatformBrowser(this.platformId)) return false;
    if (requiresExactSizeBytes) return false; // iterative Sharp engine handles exact KB/MB targets
    if (format === 'avif' || format === 'tiff') return false; // browser canvas encoding varies; use Sharp
    return true;
  }

  async inspectImageDimensions(file: File): Promise<{ width: number; height: number }> {
    if (!isPlatformBrowser(this.platformId)) return { width: 0, height: 0 };
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Unable to read image dimensions.'));
        el.src = url;
      });
      return { width: img.naturalWidth, height: img.naturalHeight };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  private runWorkerJob(job: WorkerImageJob, signal?: AbortSignal): Promise<WorkerImageResult> {
    if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
      return new Promise<WorkerImageResult>((resolve, reject) => {
        const worker = new Worker(
          new URL('../../workers/image-processor.worker', import.meta.url),
          { type: 'module' },
        );

        const onAbort = () => {
          worker.terminate();
          reject(new DOMException('Processing cancelled by user.', 'AbortError'));
        };

        if (signal?.aborted) {
          onAbort();
          return;
        }
        signal?.addEventListener('abort', onAbort, { once: true });

        worker.onmessage = ({ data }: MessageEvent<WorkerImageResult>) => {
          signal?.removeEventListener('abort', onAbort);
          worker.terminate();
          if (data.ok) {
            resolve(data);
          } else {
            reject(new Error(data.error || 'Worker processing error'));
          }
        };

        worker.onerror = (err) => {
          signal?.removeEventListener('abort', onAbort);
          worker.terminate();
          reject(new Error(err.message || 'Image worker crashed'));
        };

        worker.postMessage(job, [job.buffer]);
      });
    }

    return this.runMainThreadFallback(job);
  }

  private async runMainThreadFallback(job: WorkerImageJob): Promise<WorkerImageResult> {
    const blob = new Blob([job.buffer], { type: job.mimeType });
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Failed to decode image in browser.'));
        el.src = url;
      });

      const w = job.targetWidth ?? img.naturalWidth;
      const h = job.targetHeight ?? img.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable.');
      const outMime = job.outputMime ?? job.mimeType;
      if (outMime === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);

      const outBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to encode image.'))),
          outMime,
          (job.quality ?? 88) / 100,
        );
      });
      return {
        id: job.id,
        ok: true,
        buffer: await outBlob.arrayBuffer(),
        width: w,
        height: h,
        originalWidth: img.naturalWidth,
        originalHeight: img.naturalHeight,
        mimeType: outMime,
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async resize(
    file: File,
    options: ImageResizeRequest,
    ctx?: ProcessingOptions,
  ): Promise<ProcessingResult> {
    const start = performance.now();
    ctx?.onProgress?.({ stage: 'preparing', percent: 15, message: 'Reading image dimensions...' });
    const dims = await this.inspectImageDimensions(file);
    const dpi = options.dpi ?? 300;

    let targetW: number | undefined;
    let targetH: number | undefined;
    if (options.unit === 'percent' || options.percentage !== undefined) {
      const pct = options.percentage ?? options.width ?? 100;
      targetW = convertToPixels(pct, 'percent', dpi, dims.width);
      targetH = convertToPixels(pct, 'percent', dpi, dims.height);
    } else {
      if (options.width) targetW = convertToPixels(options.width, options.unit, dpi, dims.width);
      if (options.height) targetH = convertToPixels(options.height, options.unit, dpi, dims.height);
    }

    const outFormat: ImageOutputFormat =
      options.format ??
      (file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpeg');

    ctx?.onProgress?.({ stage: 'processing', percent: 55, message: 'Resizing locally in Web Worker...' });
    const buf = await file.arrayBuffer();
    const res = await this.runWorkerJob(
      {
        id: crypto.randomUUID(),
        operation: 'resize',
        buffer: buf,
        mimeType: file.type || 'image/jpeg',
        targetWidth: targetW,
        targetHeight: targetH,
        maintainAspectRatio: options.maintainAspectRatio,
        outputMime: FORMAT_MIME[outFormat],
        quality: options.quality ?? 88,
      },
      ctx?.signal,
    );

    const outBytes = new Uint8Array(res.buffer!);
    const ext = outFormat === 'jpeg' ? 'jpg' : outFormat;
    const stem = file.name.replace(/\.[^.]+$/, '');
    const metadata: FileOutputMetadata = {
      fileName: `${stem}-resized.${ext}`,
      mimeType: res.mimeType ?? FORMAT_MIME[outFormat],
      format: outFormat,
      originalSizeBytes: file.size,
      outputSizeBytes: outBytes.length,
      compressionRatioPercent: computeCompressionRatioPercent(file.size, outBytes.length),
      originalDimensions: { width: dims.width, height: dims.height },
      outputDimensions: { width: res.width!, height: res.height! },
      processingLocation: 'browser',
      processingTimeMs: Math.round(performance.now() - start),
    };

    ctx?.onProgress?.({ stage: 'done', percent: 100, message: 'Completed locally in browser.' });
    return { data: outBytes, metadata };
  }

  async processTransform(
    file: File,
    params: {
      operation: 'crop' | 'rotate' | 'convert' | 'adjust' | 'compress';
      crop?: { left: number; top: number; width: number; height: number };
      angle?: number;
      flipHorizontal?: boolean;
      flipVertical?: boolean;
      brightness?: number;
      contrast?: number;
      saturation?: number;
      format?: ImageOutputFormat;
      quality?: number;
    },
    ctx?: ProcessingOptions,
  ): Promise<ProcessingResult> {
    const start = performance.now();
    ctx?.onProgress?.({ stage: 'processing', percent: 50, message: 'Processing locally in browser...' });

    const outFormat: ImageOutputFormat =
      params.format ??
      (file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpeg');

    const buf = await file.arrayBuffer();
    const res = await this.runWorkerJob(
      {
        id: crypto.randomUUID(),
        operation: params.operation,
        buffer: buf,
        mimeType: file.type || 'image/jpeg',
        crop: params.crop,
        angle: params.angle,
        flipHorizontal: params.flipHorizontal,
        flipVertical: params.flipVertical,
        brightness: params.brightness,
        contrast: params.contrast,
        saturation: params.saturation,
        outputMime: FORMAT_MIME[outFormat],
        quality: params.quality ?? 85,
      },
      ctx?.signal,
    );

    const outBytes = new Uint8Array(res.buffer!);
    const ext = outFormat === 'jpeg' ? 'jpg' : outFormat;
    const stem = file.name.replace(/\.[^.]+$/, '');
    const metadata: FileOutputMetadata = {
      fileName: `${stem}-${params.operation}.${ext}`,
      mimeType: res.mimeType ?? FORMAT_MIME[outFormat],
      format: outFormat,
      originalSizeBytes: file.size,
      outputSizeBytes: outBytes.length,
      compressionRatioPercent: computeCompressionRatioPercent(file.size, outBytes.length),
      originalDimensions: { width: res.originalWidth!, height: res.originalHeight! },
      outputDimensions: { width: res.width!, height: res.height! },
      processingLocation: 'browser',
      processingTimeMs: Math.round(performance.now() - start),
    };

    ctx?.onProgress?.({ stage: 'done', percent: 100, message: 'Completed locally in browser.' });
    return { data: outBytes, metadata };
  }
}
