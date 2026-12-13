import type { MeasurementUnit, PdfPageSizeName } from '@filesetu/shared-types';

const CM_PER_INCH = 2.54;
const MM_PER_INCH = 25.4;

export function convertToPixels(
  value: number,
  unit: MeasurementUnit,
  dpi = 300,
  originalPixels?: number,
): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Invalid dimension value: ${value}`);
  }
  const safeDpi = dpi > 0 ? dpi : 300;
  switch (unit) {
    case 'px':
      return Math.round(value);
    case 'percent':
      if (!originalPixels || originalPixels <= 0) {
        throw new Error('Original pixel dimension is required for percentage conversion.');
      }
      return Math.max(1, Math.round((originalPixels * value) / 100));
    case 'in':
      return Math.max(1, Math.round(value * safeDpi));
    case 'cm':
      return Math.max(1, Math.round((value / CM_PER_INCH) * safeDpi));
    case 'mm':
      return Math.max(1, Math.round((value / MM_PER_INCH) * safeDpi));
  }
}

export function pixelsToUnit(
  pixels: number,
  unit: Exclude<MeasurementUnit, 'percent'>,
  dpi = 300,
): number {
  const safeDpi = dpi > 0 ? dpi : 300;
  switch (unit) {
    case 'px':
      return pixels;
    case 'in':
      return Number((pixels / safeDpi).toFixed(2));
    case 'cm':
      return Number(((pixels / safeDpi) * CM_PER_INCH).toFixed(2));
    case 'mm':
      return Number(((pixels / safeDpi) * MM_PER_INCH).toFixed(2));
  }
}

export const PDF_PAGE_SIZES_PT: Record<
  Exclude<PdfPageSizeName, 'Custom'>,
  { width: number; height: number }
> = {
  A3: { width: 841.89, height: 1190.55 },
  A4: { width: 595.28, height: 841.89 },
  A5: { width: 419.53, height: 595.28 },
  Letter: { width: 612, height: 792 },
  Legal: { width: 612, height: 1008 },
};

export function resolvePdfPageSize(
  pageSize: PdfPageSizeName,
  customWidthPt?: number,
  customHeightPt?: number,
  orientation: 'portrait' | 'landscape' = 'portrait',
): { width: number; height: number } {
  const base =
    pageSize === 'Custom'
      ? {
          width: customWidthPt && customWidthPt > 0 ? customWidthPt : 595.28,
          height: customHeightPt && customHeightPt > 0 ? customHeightPt : 841.89,
        }
      : PDF_PAGE_SIZES_PT[pageSize];

  if (orientation === 'landscape' && base.width < base.height) {
    return { width: base.height, height: base.width };
  }
  if (orientation === 'portrait' && base.width > base.height) {
    return { width: base.height, height: base.width };
  }
  return base;
}

export function parsePageRanges(rangeStr: string, totalPages: number): number[] {
  if (!rangeStr.trim()) {
    throw new Error('Page range string cannot be empty.');
  }
  const selected = new Set<number>();
  const parts = rangeStr.split(',').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [startRaw, endRaw] = part.split('-').map((n) => Number(n.trim()));
      if (
        !Number.isInteger(startRaw) ||
        !Number.isInteger(endRaw) ||
        startRaw < 1 ||
        endRaw < startRaw ||
        endRaw > totalPages
      ) {
        throw new Error(`Invalid page range "${part}" for ${totalPages}-page PDF.`);
      }
      for (let i = startRaw; i <= endRaw; i++) {
        selected.add(i - 1);
      }
    } else {
      const pageNum = Number(part);
      if (!Number.isInteger(pageNum) || pageNum < 1 || pageNum > totalPages) {
        throw new Error(`Invalid page number "${part}" for ${totalPages}-page PDF.`);
      }
      selected.add(pageNum - 1);
    }
  }
  return Array.from(selected).sort((a, b) => a - b);
}

export function computeCompressionRatioPercent(originalBytes: number, outputBytes: number): number {
  if (originalBytes <= 0) return 0;
  return Number((((originalBytes - outputBytes) / originalBytes) * 100).toFixed(1));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}
