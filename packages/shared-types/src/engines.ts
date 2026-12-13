import type {
  FileOutputMetadata,
  ImageCompressRequest,
  ImageResizeRequest,
} from './index.js';

export interface ProcessingProgress {
  stage: 'validating' | 'preparing' | 'processing' | 'optimizing' | 'finalizing' | 'done';
  percent: number | null; // null = indeterminate when not measurable
  message: string;
}

export interface ProcessingResult<TData = Uint8Array> {
  data: TData;
  metadata: FileOutputMetadata;
}

export interface ProcessingOptions {
  signal?: AbortSignal;
  onProgress?: (progress: ProcessingProgress) => void;
}

export interface ImageProcessingEngine {
  readonly location: 'browser' | 'server';
  resize(
    input: Uint8Array,
    fileName: string,
    mimeType: string,
    options: ImageResizeRequest,
    ctx?: ProcessingOptions,
  ): Promise<ProcessingResult>;
  compress(
    input: Uint8Array,
    fileName: string,
    mimeType: string,
    options: ImageCompressRequest,
    ctx?: ProcessingOptions,
  ): Promise<ProcessingResult>;
}

export interface AdvancedPdfEngine {
  readonly name: string;
  readonly available: boolean;
  compressAdvanced?(input: Uint8Array, level: 'low' | 'medium' | 'high'): Promise<Uint8Array>;
  encrypt?(input: Uint8Array, userPassword: string, ownerPassword?: string): Promise<Uint8Array>;
  convertOfficeToPdf?(input: Uint8Array, sourceExtension: string): Promise<Uint8Array>;
}
