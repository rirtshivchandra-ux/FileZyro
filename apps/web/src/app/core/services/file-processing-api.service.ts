import { HttpClient, HttpEventType, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  FileOutputMetadata,
  GovernmentDocumentPreset,
  ImageCompressDiagnostics,
  ProcessingProgress,
} from '@filesetu/shared-types';
import { Observable, Subject } from 'rxjs';
import { BrandConfigService } from './brand-config.service';

export interface ServerProcessResponse {
  blob: Blob;
  metadata: FileOutputMetadata;
  diagnostics?: ImageCompressDiagnostics;
}

@Injectable({ providedIn: 'root' })
export class FileProcessingApiService {
  private readonly http = inject(HttpClient);
  private readonly brand = inject(BrandConfigService);

  getPresets(): Observable<{ presets: GovernmentDocumentPreset[] }> {
    return this.http.get<{ presets: GovernmentDocumentPreset[] }>(
      `${this.brand.apiBaseUrl}/document/presets`,
    );
  }

  postMultipartBinary(
    endpoint: string,
    formData: FormData,
    onProgress?: (progress: ProcessingProgress) => void,
    signal?: AbortSignal,
  ): Promise<ServerProcessResponse> {
    return new Promise<ServerProcessResponse>((resolve, reject) => {
      const cancel$ = new Subject<void>();

      const onAbort = () => {
        cancel$.next();
        cancel$.complete();
        reject(new DOMException('Request cancelled by user.', 'AbortError'));
      };
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener('abort', onAbort, { once: true });

      const sub = this.http
        .post(`${this.brand.apiBaseUrl}${endpoint}`, formData, {
          observe: 'events',
          responseType: 'blob',
          reportProgress: true,
        })
        .subscribe({
          next: (event) => {
            if (event.type === HttpEventType.UploadProgress) {
              const percent = event.total
                ? Math.min(45, Math.round((event.loaded / event.total) * 45))
                : null;
              onProgress?.({
                stage: 'preparing',
                percent,
                message: 'Uploading securely to server...',
              });
            } else if (event.type === HttpEventType.Response) {
              const res = event as HttpResponse<Blob>;
              const metaRaw = res.headers.get('X-FileZyro-Metadata');
              const diagRaw = res.headers.get('X-FileZyro-Diagnostics');
              const metadata: FileOutputMetadata = metaRaw
                ? JSON.parse(metaRaw)
                : {
                    fileName: 'filezyro-output',
                    mimeType: res.body?.type || 'application/octet-stream',
                    format: 'bin',
                    originalSizeBytes: 0,
                    outputSizeBytes: res.body?.size ?? 0,
                    compressionRatioPercent: 0,
                    processingLocation: 'server',
                    processingTimeMs: 0,
                  };
              const diagnostics: ImageCompressDiagnostics | undefined = diagRaw
                ? JSON.parse(diagRaw)
                : undefined;

              onProgress?.({
                stage: 'done',
                percent: 100,
                message: 'Processed on server and ready.',
              });
              signal?.removeEventListener('abort', onAbort);
              resolve({
                blob: res.body!,
                metadata,
                diagnostics,
              });
            } else if (event.type === HttpEventType.Sent) {
              onProgress?.({
                stage: 'processing',
                percent: null,
                message: 'Optimizing on FileZyro server...',
              });
            }
          },
          error: async (err) => {
            signal?.removeEventListener('abort', onAbort);
            let message = 'Server processing failed.';
            if (err?.error instanceof Blob) {
              try {
                const txt = await err.error.text();
                const parsed = JSON.parse(txt);
                message = parsed.message || message;
              } catch {
                // fallback
              }
            } else if (err?.error?.message) {
              message = Array.isArray(err.error.message)
                ? err.error.message.join(', ')
                : err.error.message;
            }
            reject(new Error(message));
          },
        });

      cancel$.subscribe(() => sub.unsubscribe());
    });
  }
}
