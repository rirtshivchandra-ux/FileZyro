/**
 * Spreadsheet reading and writing. This module runs inside a Web Worker for real use and directly
 * on the main thread as a fallback. The SheetJS library is imported lazily, so pages that never
 * touch spreadsheets do not download it.
 */
import { MAX_COLUMNS, MAX_RECORDS, detectCsvDelimiter, parseCsv, safeSheetName, type Table } from '@filesetu/processing-core';

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_CELL_CHARS = 32767; // Excel's per-cell limit

export interface WorkbookSheet {
  name: string;
  matrix: unknown[][];
  rowCount: number;
  colCount: number;
}

export interface WorkbookData {
  kind: 'xlsx' | 'xls' | 'csv';
  sheets: WorkbookSheet[];
}

export type ProgressFn = (message: string, percent?: number) => void;

export class SpreadsheetError extends Error {}

const ZIP = [0x50, 0x4b, 0x03, 0x04];
const OLE = [0xd0, 0xcf, 0x11, 0xe0];
const startsWith = (b: Uint8Array, sig: number[]): boolean => sig.every((x, i) => b[i] === x);

function trimTrailingEmptyRows(matrix: unknown[][]): unknown[][] {
  let end = matrix.length;
  const empty = (r: unknown[]): boolean => r.every((v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === ''));
  while (end > 0 && empty(matrix[end - 1])) end--;
  return end === matrix.length ? matrix : matrix.slice(0, end);
}

export async function readWorkbook(buffer: ArrayBuffer, fileName: string, progress?: ProgressFn): Promise<WorkbookData> {
  if (buffer.byteLength === 0) throw new SpreadsheetError('The file is empty.');
  if (buffer.byteLength > MAX_FILE_BYTES) throw new SpreadsheetError('The file is larger than 25 MB. Please use a smaller file.');
  const lower = fileName.toLowerCase();
  const bytes = new Uint8Array(buffer, 0, Math.min(8, buffer.byteLength));

  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
    progress?.('Reading CSV…');
    if (startsWith(bytes, ZIP) || startsWith(bytes, OLE)) throw new SpreadsheetError('This looks like an Excel file, not CSV. Rename it to .xlsx or .xls.');
    const text = new TextDecoder('utf-8').decode(buffer).replace(/^\uFEFF/, '');
    if (text.trim() === '') throw new SpreadsheetError('The CSV file is empty.');
    if (text.includes('\u0000')) throw new SpreadsheetError('This file contains binary data and is not a valid CSV file.');
    const matrix = parseCsv(text, detectCsvDelimiter(text));
    const base = fileName.replace(/\.[^.]+$/, '') || 'Sheet1';
    const width = matrix.reduce((m, r) => Math.max(m, r.length), 0);
    if (matrix.length > MAX_RECORDS + 1) throw new SpreadsheetError(`This CSV has ${matrix.length.toLocaleString('en-US')} rows. The limit is ${MAX_RECORDS.toLocaleString('en-US')}.`);
    return { kind: 'csv', sheets: [{ name: safeSheetName(base), matrix, rowCount: matrix.length, colCount: width }] };
  }

  const isXlsx = lower.endsWith('.xlsx') || lower.endsWith('.xlsm');
  const isXls = lower.endsWith('.xls');
  if (!isXlsx && !isXls) throw new SpreadsheetError('Unsupported file type. Choose a .xlsx, .xls or .csv file.');
  if (isXlsx && !startsWith(bytes, ZIP)) throw new SpreadsheetError('This file is not a valid .xlsx workbook. It may be damaged or have the wrong extension.');
  if (isXls && !startsWith(bytes, OLE)) throw new SpreadsheetError('This file is not a valid .xls workbook. It may be damaged or have the wrong extension.');

  progress?.('Loading the spreadsheet engine…');
  const XLSX = await import('xlsx');
  progress?.('Reading workbook…');
  let wb;
  try {
    // Formulas and styles are not needed: only the stored values are converted, so nothing is ever evaluated.
    wb = XLSX.read(new Uint8Array(buffer), { type: 'array', cellDates: true, cellFormula: false, cellHTML: false, cellStyles: false, sheetStubs: false });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    if (/password|encrypt/i.test(msg)) throw new SpreadsheetError('This workbook is password-protected. Remove the password in Excel and try again.');
    throw new SpreadsheetError('This workbook could not be read. It may be damaged.');
  }
  const names = wb.SheetNames;
  if (!names.length) throw new SpreadsheetError('This workbook has no worksheets.');
  const sheets: WorkbookSheet[] = [];
  names.forEach((name, idx) => {
    progress?.(`Parsing sheet ${idx + 1} of ${names.length}: ${name}`, Math.round(((idx + 1) / names.length) * 100));
    const ws = wb.Sheets[name];
    const ref = ws?.['!ref'];
    if (ref) {
      const range = XLSX.utils.decode_range(ref);
      const rows = range.e.r - range.s.r + 1;
      const cols = range.e.c - range.s.c + 1;
      if (rows > MAX_RECORDS + 1) throw new SpreadsheetError(`Sheet "${name}" has ${rows.toLocaleString('en-US')} rows. The limit is ${MAX_RECORDS.toLocaleString('en-US')}.`);
      if (cols > MAX_COLUMNS) throw new SpreadsheetError(`Sheet "${name}" has ${cols} columns. The limit is ${MAX_COLUMNS}.`);
    }
    const raw = ref ? (XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true }) as unknown[][]) : [];
    const matrix = trimTrailingEmptyRows(raw);
    sheets.push({ name, matrix, rowCount: matrix.length, colCount: matrix.reduce((m, r) => Math.max(m, r.length), 0) });
  });
  return { kind: isXls ? 'xls' : 'xlsx', sheets };
}

export interface WriteSheet {
  name: string;
  table: Table;
}

function toCell(v: unknown): unknown {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v;
  if (typeof v === 'object') return JSON.stringify(v);
  if (typeof v === 'string') return v.length > MAX_CELL_CHARS ? v.slice(0, MAX_CELL_CHARS) : v;
  if (typeof v === 'number' && !Number.isFinite(v)) return null;
  return v;
}

/** Builds an .xlsx file. Text is always written as text cells, so a value such as "=1+1" is never run as a formula. */
export async function writeWorkbook(sheets: WriteSheet[], progress?: ProgressFn): Promise<Uint8Array> {
  if (!sheets.length) throw new SpreadsheetError('There is nothing to export.');
  progress?.('Loading the spreadsheet engine…');
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const taken: string[] = [];
  sheets.forEach((s, idx) => {
    progress?.(`Writing sheet ${idx + 1} of ${sheets.length}`, Math.round(((idx + 1) / sheets.length) * 100));
    const aoa: unknown[][] = [s.table.columns, ...s.table.rows.map((r) => s.table.columns.map((c) => toCell(r[c])))];
    const ws = XLSX.utils.aoa_to_sheet(aoa, { cellDates: true });
    const sample = aoa.slice(0, 200);
    ws['!cols'] = s.table.columns.map((_, ci) => ({ wch: Math.min(60, Math.max(8, ...sample.map((r) => String(r[ci] ?? '').length + 2))) }));
    const name = safeSheetName(s.name, taken);
    taken.push(name);
    XLSX.utils.book_append_sheet(wb, ws, name);
  });
  progress?.('Creating the file…');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true }) as ArrayBuffer | Uint8Array;
  return out instanceof Uint8Array ? out : new Uint8Array(out);
}

export type WorkerRequest =
  | { op: 'read'; buffer: ArrayBuffer; fileName: string }
  | { op: 'write'; sheets: WriteSheet[] };

export type WorkerResponse =
  | { type: 'progress'; message: string; percent?: number }
  | { type: 'done'; result: unknown }
  | { type: 'error'; message: string };
