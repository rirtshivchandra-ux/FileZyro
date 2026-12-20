import { Injectable } from '@angular/core';
import type { Table } from '@filesetu/processing-core';
import { readWorkbook, writeWorkbook, type ProgressFn, type WorkbookData, type WorkerRequest, type WorkerResponse, type WriteSheet } from '../../shared/utils/spreadsheet-engine';

/**
 * Reads and writes spreadsheets off the main thread. A fresh Web Worker is created per job and
 * terminated afterwards so its memory is released. Falls back to the main thread when workers are
 * unavailable.
 */
@Injectable({ providedIn: 'root' })
export class SpreadsheetService {
  async read(file: File, progress?: ProgressFn): Promise<WorkbookData> {
    const buffer = await file.arrayBuffer();
    return this.run<WorkbookData>({ op: 'read', buffer, fileName: file.name }, [buffer], progress, () => readWorkbook(buffer, file.name, progress));
  }

  async write(sheets: Array<{ name: string; table: Table }>, progress?: ProgressFn): Promise<Blob> {
    const payload: WriteSheet[] = sheets;
    const bytes = await this.run<Uint8Array>({ op: 'write', sheets: payload }, [], progress, () => writeWorkbook(payload, progress));
    return new Blob([bytes as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  private run<T>(req: WorkerRequest, transfer: Transferable[], progress: ProgressFn | undefined, fallback: () => Promise<T>): Promise<T> {
    if (typeof Worker === 'undefined') return fallback();
    let worker: Worker;
    try {
      worker = new Worker(new URL('../../shared/utils/spreadsheet.worker', import.meta.url), { type: 'module' });
    } catch {
      return fallback();
    }
    return new Promise<T>((resolve, reject) => {
      const finish = (): void => worker.terminate();
      worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
        const m = e.data;
        if (m.type === 'progress') progress?.(m.message, m.percent);
        else if (m.type === 'done') {
          finish();
          resolve(m.result as T);
        } else {
          finish();
          reject(new Error(m.message));
        }
      };
      worker.onerror = () => {
        finish();
        // A worker that fails to start (blocked by the browser or a strict policy): retry on the main thread.
        fallback().then(resolve, reject);
      };
      worker.postMessage(req, transfer);
    });
  }
}
