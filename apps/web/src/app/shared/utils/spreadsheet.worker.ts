/// <reference lib="webworker" />
import { readWorkbook, writeWorkbook, type WorkerRequest, type WorkerResponse } from './spreadsheet-engine';


addEventListener('message', async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  const progress = (message: string, percent?: number): void => postMessage({ type: 'progress', message, percent } satisfies WorkerResponse);
  try {
    if (req.op === 'read') {
      const result = await readWorkbook(req.buffer, req.fileName, progress);
      postMessage({ type: 'done', result } satisfies WorkerResponse);
    } else {
      const bytes = await writeWorkbook(req.sheets, progress);
      postMessage({ type: 'done', result: bytes } satisfies WorkerResponse, [bytes.buffer as ArrayBuffer]);
    }
  } catch (e) {
    postMessage({ type: 'error', message: e instanceof Error ? e.message : 'Conversion failed.' } satisfies WorkerResponse);
  }
});
