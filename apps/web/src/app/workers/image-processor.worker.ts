/// <reference lib="webworker" />

export interface WorkerImageJob {
  id: string;
  operation: 'resize' | 'crop' | 'rotate' | 'convert' | 'adjust' | 'compress';
  buffer: ArrayBuffer;
  mimeType: string;
  targetWidth?: number;
  targetHeight?: number;
  maintainAspectRatio?: boolean;
  crop?: { left: number; top: number; width: number; height: number };
  angle?: number;
  flipHorizontal?: boolean;
  flipVertical?: boolean;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  outputMime?: string;
  quality?: number;
}

export interface WorkerImageResult {
  id: string;
  ok: boolean;
  buffer?: ArrayBuffer;
  width?: number;
  height?: number;
  originalWidth?: number;
  originalHeight?: number;
  mimeType?: string;
  error?: string;
}

addEventListener('message', async ({ data }: MessageEvent<WorkerImageJob>) => {
  try {
    if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
      postMessage({
        id: data.id,
        ok: false,
        error: 'OffscreenCanvas not supported in this browser worker.',
      } satisfies WorkerImageResult);
      return;
    }

    const blob = new Blob([data.buffer], { type: data.mimeType });
    const bitmap = await createImageBitmap(blob);
    const origW = bitmap.width;
    const origH = bitmap.height;

    let sx = 0;
    let sy = 0;
    let sw = origW;
    let sh = origH;

    if (data.operation === 'crop' && data.crop) {
      sx = Math.max(0, Math.min(origW - 1, Math.round(data.crop.left)));
      sy = Math.max(0, Math.min(origH - 1, Math.round(data.crop.top)));
      sw = Math.max(1, Math.min(origW - sx, Math.round(data.crop.width)));
      sh = Math.max(1, Math.min(origH - sy, Math.round(data.crop.height)));
    }

    let outW = data.targetWidth ?? sw;
    let outH = data.targetHeight ?? sh;

    if (data.operation === 'resize' && (data.targetWidth || data.targetHeight)) {
      if (data.maintainAspectRatio !== false) {
        const aspect = sw / sh;
        if (data.targetWidth && data.targetHeight) {
          const scale = Math.min(data.targetWidth / sw, data.targetHeight / sh);
          outW = Math.max(1, Math.round(sw * scale));
          outH = Math.max(1, Math.round(sh * scale));
        } else if (data.targetWidth) {
          outW = Math.max(1, Math.round(data.targetWidth));
          outH = Math.max(1, Math.round(outW / aspect));
        } else if (data.targetHeight) {
          outH = Math.max(1, Math.round(data.targetHeight));
          outW = Math.max(1, Math.round(outH * aspect));
        }
      } else {
        outW = Math.max(1, Math.round(data.targetWidth ?? sw));
        outH = Math.max(1, Math.round(data.targetHeight ?? sh));
      }
    }

    const rad = ((data.angle ?? 0) * Math.PI) / 180;
    let canvasW = outW;
    let canvasH = outH;
    if (data.angle && Math.abs(data.angle % 180) === 90) {
      canvasW = outH;
      canvasH = outW;
    } else if (data.angle && data.angle % 360 !== 0) {
      const cos = Math.abs(Math.cos(rad));
      const sin = Math.abs(Math.sin(rad));
      canvasW = Math.max(1, Math.round(outW * cos + outH * sin));
      canvasH = Math.max(1, Math.round(outW * sin + outH * cos));
    }

    const canvas = new OffscreenCanvas(canvasW, canvasH);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      throw new Error('Could not initialize OffscreenCanvas 2D context.');
    }

    const outMime = data.outputMime ?? data.mimeType ?? 'image/jpeg';
    if (outMime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    const filters: string[] = [];
    if (data.brightness !== undefined && data.brightness !== 1) {
      filters.push(`brightness(${Math.round(data.brightness * 100)}%)`);
    }
    if (data.contrast !== undefined && data.contrast !== 1) {
      filters.push(`contrast(${Math.round(data.contrast * 100)}%)`);
    }
    if (data.saturation !== undefined && data.saturation !== 1) {
      filters.push(`saturate(${Math.round(data.saturation * 100)}%)`);
    }
    if (filters.length > 0 && 'filter' in ctx) {
      ctx.filter = filters.join(' ');
    }

    ctx.save();
    ctx.translate(canvasW / 2, canvasH / 2);
    if (rad !== 0) ctx.rotate(rad);
    ctx.scale(data.flipHorizontal ? -1 : 1, data.flipVertical ? -1 : 1);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, sx, sy, sw, sh, -outW / 2, -outH / 2, outW, outH);
    ctx.restore();
    bitmap.close();

    const quality = Math.min(1, Math.max(0.05, (data.quality ?? 88) / 100));
    const outBlob = await canvas.convertToBlob({ type: outMime, quality });
    const outBuf = await outBlob.arrayBuffer();

    postMessage(
      {
        id: data.id,
        ok: true,
        buffer: outBuf,
        width: canvasW,
        height: canvasH,
        originalWidth: origW,
        originalHeight: origH,
        mimeType: outMime,
      } satisfies WorkerImageResult,
      [outBuf],
    );
  } catch (err) {
    postMessage({
      id: data.id,
      ok: false,
      error: (err as Error).message || 'Worker image processing failed.',
    } satisfies WorkerImageResult);
  }
});
