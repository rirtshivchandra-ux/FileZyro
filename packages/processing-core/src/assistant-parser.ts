import type {
  ImageOutputFormat,
  MeasurementUnit,
  SmartAssistantExtractedSettings,
} from '@filesetu/shared-types';

export interface NaturalLanguageInstructionParser {
  readonly id: string;
  parse(instruction: string): Promise<SmartAssistantExtractedSettings>;
}

const FORMAT_ALIASES: Record<string, ImageOutputFormat> = {
  jpg: 'jpeg',
  jpeg: 'jpeg',
  png: 'png',
  webp: 'webp',
  avif: 'avif',
  tiff: 'tiff',
  tif: 'tiff',
};

const UNIT_ALIASES: Record<string, MeasurementUnit> = {
  px: 'px',
  pixel: 'px',
  pixels: 'px',
  cm: 'cm',
  centimeter: 'cm',
  centimeters: 'cm',
  mm: 'mm',
  millimeter: 'mm',
  millimeters: 'mm',
  in: 'in',
  inch: 'in',
  inches: 'in',
  '%': 'percent',
  percent: 'percent',
};

export function parseNaturalLanguageInstruction(
  rawInput: string,
): SmartAssistantExtractedSettings {
  const input = rawInput.trim();
  const lower = input.toLowerCase();
  const unrecognizedParts: string[] = [];

  if (!input) {
    return {
      operation: 'unknown',
      confidence: 0,
      summary: 'No instruction provided.',
      unrecognizedParts: [],
    };
  }

  let width: number | undefined;
  let height: number | undefined;
  let unit: MeasurementUnit | undefined;

  // Match patterns like "3.5 cm by 4.5 cm", "800x600 px", "3.5 x 4.5 inches", "50%"
  const dimRegex =
    /(\d+(?:\.\d+)?)\s*(px|pixels?|cm|centimeters?|mm|millimeters?|in|inch|inches)?\s*(?:x|×|by|\*)\s*(\d+(?:\.\d+)?)\s*(px|pixels?|cm|centimeters?|mm|millimeters?|in|inch|inches)?/i;
  const dimMatch = input.match(dimRegex);

  if (dimMatch) {
    width = Number(dimMatch[1]);
    height = Number(dimMatch[3]);
    const unitToken = (dimMatch[4] ?? dimMatch[2] ?? 'px').toLowerCase();
    unit = UNIT_ALIASES[unitToken] ?? 'px';
  } else {
    const percentMatch = lower.match(/(\d+(?:\.\d+)?)\s*(%|percent)/);
    if (percentMatch) {
      width = Number(percentMatch[1]);
      unit = 'percent';
    }
  }

  // DPI extraction e.g. "300 dpi"
  let dpi: number | undefined;
  const dpiMatch = lower.match(/(\d{2,4})\s*dpi/);
  if (dpiMatch) {
    dpi = Number(dpiMatch[1]);
  }

  // File size limits e.g. "maximum 100 kb", "under 50kb", "between 20 kb and 50 kb", "1 mb"
  let targetMaxSizeKb: number | undefined;
  let targetMinSizeKb: number | undefined;

  const rangeMatch = lower.match(
    /(?:between|from)\s*(\d+(?:\.\d+)?)\s*(kb|mb)\s*(?:and|to|-)\s*(\d+(?:\.\d+)?)\s*(kb|mb)/,
  );
  if (rangeMatch) {
    targetMinSizeKb =
      rangeMatch[2] === 'mb' ? Number(rangeMatch[1]) * 1024 : Number(rangeMatch[1]);
    targetMaxSizeKb =
      rangeMatch[4] === 'mb' ? Number(rangeMatch[3]) * 1024 : Number(rangeMatch[3]);
  } else {
    const maxMatch = lower.match(
      /(?:max(?:imum)?|under|below|less than|<=?|to|target|around|size)?\s*(\d+(?:\.\d+)?)\s*(kb|mb)/,
    );
    if (maxMatch) {
      const val = Number(maxMatch[1]);
      targetMaxSizeKb = maxMatch[2] === 'mb' ? Math.round(val * 1024) : val;
    }
    const minMatch = lower.match(/(?:min(?:imum)?|at least|above|>=?)\s*(\d+(?:\.\d+)?)\s*(kb|mb)/);
    if (minMatch) {
      const val = Number(minMatch[1]);
      targetMinSizeKb = minMatch[2] === 'mb' ? Math.round(val * 1024) : val;
    }
  }

  // Format extraction
  let format: ImageOutputFormat | undefined;
  for (const [alias, normalized] of Object.entries(FORMAT_ALIASES)) {
    const regex = new RegExp(`\\b${alias}\\b`, 'i');
    if (regex.test(lower)) {
      format = normalized;
      break;
    }
  }

  // Rotation extraction
  let angle: number | undefined;
  const rotateMatch = lower.match(/rotate\s*(?:by)?\s*(-?\d+)\s*(?:deg|degree|degrees)?/);
  if (rotateMatch) {
    angle = Number(rotateMatch[1]);
  }

  const stripMetadata =
    /\b(strip|remove|clear)\s*(exif|metadata)\b/i.test(lower) || undefined;

  // Determine operation type
  let operation: SmartAssistantExtractedSettings['operation'] = 'unknown';
  if (/\bpassport\b/i.test(lower)) {
    operation = 'passport-photo';
  } else if (/\bsignature\b/i.test(lower)) {
    operation = 'signature-resize';
  } else if (/\brotate\b/i.test(lower) && angle !== undefined) {
    operation = 'rotate';
  } else if (/\bcrop\b/i.test(lower)) {
    operation = 'crop';
  } else if (width !== undefined || height !== undefined || /\bresize\b/i.test(lower)) {
    operation = 'resize';
  } else if (targetMaxSizeKb !== undefined || /\bcompress\b|\breduce size\b/i.test(lower)) {
    operation = 'compress';
  } else if (format !== undefined || /\bconvert\b/i.test(lower)) {
    operation = 'convert';
  }

  const summaryParts: string[] = [];
  if (operation !== 'unknown') {
    summaryParts.push(`Action: ${operation}`);
  }
  if (width !== undefined && height !== undefined && unit) {
    summaryParts.push(`Dimensions: ${width} × ${height} ${unit}`);
  } else if (width !== undefined && unit === 'percent') {
    summaryParts.push(`Scale: ${width}%`);
  }
  if (dpi) {
    summaryParts.push(`DPI: ${dpi}`);
  }
  if (format) {
    summaryParts.push(`Format: ${format.toUpperCase()}`);
  }
  if (targetMinSizeKb !== undefined && targetMaxSizeKb !== undefined) {
    summaryParts.push(`File size: ${targetMinSizeKb}–${targetMaxSizeKb} KB`);
  } else if (targetMaxSizeKb !== undefined) {
    summaryParts.push(`Max file size: ${targetMaxSizeKb} KB`);
  }
  if (angle !== undefined) {
    summaryParts.push(`Rotate: ${angle}°`);
  }
  if (stripMetadata) {
    summaryParts.push('Remove EXIF metadata');
  }

  let confidence = 0;
  if (operation !== 'unknown') confidence += 0.4;
  if (width !== undefined || targetMaxSizeKb !== undefined || format !== undefined) {
    confidence += 0.35;
  }
  if (dpi !== undefined || (width !== undefined && height !== undefined)) {
    confidence += 0.25;
  }
  confidence = Math.min(1, Number(confidence.toFixed(2)));

  if (operation === 'unknown') {
    unrecognizedParts.push(input);
  }

  return {
    operation,
    width,
    height,
    unit,
    dpi,
    targetMaxSizeKb,
    targetMinSizeKb,
    format,
    angle,
    stripMetadata,
    confidence,
    summary:
      summaryParts.length > 0
        ? summaryParts.join(' · ')
        : 'Could not extract structured settings from the instruction.',
    unrecognizedParts,
  };
}

export class RuleBasedInstructionParser implements NaturalLanguageInstructionParser {
  readonly id = 'rule-based-v1';

  async parse(instruction: string): Promise<SmartAssistantExtractedSettings> {
    return parseNaturalLanguageInstruction(instruction);
  }
}
