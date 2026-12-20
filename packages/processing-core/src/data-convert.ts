/**
 * Pure helpers for the JSON <-> table <-> spreadsheet tools. No DOM and no spreadsheet library,
 * so everything here runs in a Web Worker, in the browser or in unit tests.
 *
 * Safety: every record built from user-controlled keys uses a null-prototype object, so keys such as
 * "__proto__" or "constructor" become ordinary data and can never change Object.prototype.
 */
import { csvCell, inferValue } from './business-tools.js';

export type DataRecord = Record<string, unknown>;

export const MAX_RECORDS = 200_000;
export const MAX_COLUMNS = 2000;
export const MAX_JSON_CHARS = 10_000_000;

export function newRecord(): DataRecord {
  return Object.create(null) as DataRecord;
}

// ───────────────────────────── JSON parsing & errors ─────────────────────────────

export class JsonInputError extends Error {}

function lineColumn(text: string, position: number): { line: number; column: number } {
  const before = text.slice(0, Math.max(0, position));
  const lines = before.split('\n');
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}

/** Finds the offset of the first character that makes the text invalid JSON, or -1 when it is valid so far but incomplete. */
export function findJsonErrorOffset(text: string): number {
  let i = 0;
  const ws = (): void => { while (i < text.length && /[ \t\r\n]/.test(text[i])) i++; };
  const fail = (): number => (i >= text.length ? -1 : i);
  let bad = -2;
  const value = (depth: number): boolean => {
    ws();
    if (i >= text.length) { bad = -1; return false; }
    if (depth > 512) { bad = i; return false; }
    const c = text[i];
    if (c === '{') {
      i++; ws();
      if (text[i] === '}') { i++; return true; }
      for (;;) {
        ws();
        if (text[i] !== '"') { bad = fail(); return false; }
        if (!str()) return false;
        ws();
        if (text[i] !== ':') { bad = fail(); return false; }
        i++;
        if (!value(depth + 1)) return false;
        ws();
        if (text[i] === ',') { i++; continue; }
        if (text[i] === '}') { i++; return true; }
        bad = fail(); return false;
      }
    }
    if (c === '[') {
      i++; ws();
      if (text[i] === ']') { i++; return true; }
      for (;;) {
        if (!value(depth + 1)) return false;
        ws();
        if (text[i] === ',') { i++; continue; }
        if (text[i] === ']') { i++; return true; }
        bad = fail(); return false;
      }
    }
    if (c === '"') return str();
    const lit = /^(-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?|true|false|null)/.exec(text.slice(i, i + 400));
    if (lit) { i += lit[0].length; return true; }
    bad = i; return false;
  };
  const str = (): boolean => {
    i++;
    while (i < text.length) {
      const ch = text[i];
      if (ch === '"') { i++; return true; }
      if (ch === '\\') { i += 2; continue; }
      if (ch === '\n') { bad = i; return false; }
      i++;
    }
    bad = -1;
    return false;
  };
  if (value(0)) {
    ws();
    return i < text.length ? i : -2;
  }
  return bad;
}

/** Parses JSON and explains failures with a line and column whenever the engine reports a position. */
export function parseJsonInput(text: string): unknown {
  const clean = text.replace(/^\uFEFF/, '');
  if (clean.trim() === '') throw new JsonInputError('Paste or upload some JSON first.');
  if (clean.length > MAX_JSON_CHARS) throw new JsonInputError('This JSON is larger than 10 MB. Please use a smaller file.');
  try {
    return JSON.parse(clean);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const lc = /line (\d+) column (\d+)/i.exec(msg);
    if (lc) throw new JsonInputError(`Invalid JSON at line ${lc[1]}, column ${lc[2]}: ${msg.replace(/\s*\(line.*$/i, '')}`);
    const pos = /position (\d+)/i.exec(msg);
    if (pos) {
      const { line, column } = lineColumn(clean, Number(pos[1]));
      throw new JsonInputError(`Invalid JSON at line ${line}, column ${column}: ${msg.replace(/\s*(in JSON )?at position.*$/i, '')}`);
    }
    const found = findJsonErrorOffset(clean);
    if (found >= 0) {
      const { line, column } = lineColumn(clean, found);
      throw new JsonInputError(`Invalid JSON at line ${line}, column ${column}: unexpected ${JSON.stringify(clean[found])}.`);
    }
    if (/end of JSON|Unexpected end/i.test(msg) || found === -1) throw new JsonInputError('Invalid JSON: the text ends unexpectedly. Check for a missing closing bracket or quote.');
    throw new JsonInputError(`Invalid JSON: ${msg}`);
  }
}

export function formatJson(value: unknown, indent = 2): string {
  return JSON.stringify(value, null, indent);
}

// ───────────────────────────── flatten / unflatten ─────────────────────────────

export type ArrayMode = 'json' | 'expand';

const MAX_DEPTH = 64;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date);
}

/** Flattens nested objects to dot.notation keys. Arrays are kept as JSON text or expanded to key.0, key.1 … */
export function flattenRecord(value: unknown, arrays: ArrayMode = 'json', prefix = '', out: DataRecord = newRecord(), depth = 0): DataRecord {
  if (depth > MAX_DEPTH) {
    out[prefix || 'value'] = JSON.stringify(value);
    return out;
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (keys.length === 0 && prefix) out[prefix] = '{}';
    for (const k of keys) flattenRecord(value[k], arrays, prefix ? `${prefix}.${k}` : k, out, depth + 1);
  } else if (Array.isArray(value)) {
    if (arrays === 'expand' && value.length > 0) {
      value.forEach((item, i) => flattenRecord(item, arrays, prefix ? `${prefix}.${i}` : String(i), out, depth + 1));
    } else {
      out[prefix || 'value'] = value.length === 0 && arrays === 'expand' ? '[]' : JSON.stringify(value);
    }
  } else {
    out[prefix || 'value'] = value;
  }
  return out;
}

function toArraysWhereIndexed(node: unknown): unknown {
  if (!isPlainObject(node)) return node;
  const keys = Object.keys(node);
  for (const k of keys) node[k] = toArraysWhereIndexed(node[k]);
  if (keys.length > 0 && keys.every((k, i) => /^\d+$/.test(k) && Number(k) === i)) return keys.map((k) => node[k]);
  return node;
}

/** Turns {"a.b": 1, "a.c": 2} into {a:{b:1,c:2}}. Numeric segments (a.0, a.1) become arrays. */
export function unflattenRecord(flat: DataRecord, warnings?: string[]): DataRecord {
  const root = newRecord();
  for (const key of Object.keys(flat)) {
    const parts = key.split('.');
    if (parts.some((p) => p === '')) {
      root[key] = flat[key];
      continue;
    }
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const p = parts[i];
      const next = node[p];
      if (isPlainObject(next)) {
        node = next as DataRecord;
      } else {
        if (next !== undefined && warnings && !warnings.includes(`"${parts.slice(0, i + 1).join('.')}" is used both as a value and as a parent, so the value was replaced.`)) {
          warnings.push(`"${parts.slice(0, i + 1).join('.')}" is used both as a value and as a parent, so the value was replaced.`);
        }
        const created = newRecord();
        node[p] = created;
        node = created;
      }
    }
    const last = parts[parts.length - 1];
    if (isPlainObject(node[last]) && warnings) warnings.push(`"${key}" is used both as a value and as a parent, so the parent was replaced.`);
    node[last] = flat[key];
  }
  return toArraysWhereIndexed(root) as DataRecord;
}

// ───────────────────────────── JSON -> table ─────────────────────────────

export interface Table {
  columns: string[];
  rows: DataRecord[];
  warnings: string[];
}

export interface JsonToTableOptions {
  arrays: ArrayMode;
}

export interface PickedRows {
  rows: DataRecord[];
  warnings: string[];
}

/**
 * Picks the rows out of any JSON shape. Every row is returned as an object: primitives become
 * {value}, array items become {column_1, column_2 …}, and a single-key object wrapping an array
 * of objects (such as an API response) is unwrapped.
 */
export function pickJsonRows(json: unknown): PickedRows {
  const warnings: string[] = [];
  let list: unknown[];
  if (Array.isArray(json)) {
    list = json;
  } else if (isPlainObject(json)) {
    const keys = Object.keys(json);
    const only = keys.length === 1 ? json[keys[0]] : undefined;
    if (keys.length === 1 && Array.isArray(only) && only.length > 0 && only.every((x) => isPlainObject(x))) {
      warnings.push(`The rows were taken from the array at "${keys[0]}".`);
      list = only;
    } else {
      list = [json];
    }
  } else {
    list = [json];
  }
  if (list.length > MAX_RECORDS) throw new RangeError(`This JSON has ${list.length.toLocaleString('en-US')} records. The limit is ${MAX_RECORDS.toLocaleString('en-US')}.`);
  let arrayRows = false;
  const rows = list.map((item): DataRecord => {
    if (isPlainObject(item)) return item as DataRecord;
    const rec = newRecord();
    if (Array.isArray(item)) {
      arrayRows = true;
      item.forEach((v, i) => { rec[`column_${i + 1}`] = v; });
    } else {
      rec['value'] = item;
    }
    return rec;
  });
  if (arrayRows) warnings.push('Some items are arrays, so their columns are named column_1, column_2 …');
  return { rows, warnings };
}

/** Flattens every row to dot.notation columns (used for Excel and CSV export). */
export function jsonToTable(json: unknown, opts: JsonToTableOptions = { arrays: 'json' }): Table {
  const picked = pickJsonRows(json);
  const rows: DataRecord[] = [];
  const columns: string[] = [];
  const seen = new Set<string>();
  for (const item of picked.rows) {
    const rec = flattenRecord(item, opts.arrays);
    for (const k of Object.keys(rec)) {
      if (!seen.has(k)) {
        seen.add(k);
        columns.push(k);
      }
    }
    rows.push(rec);
  }
  if (columns.length > MAX_COLUMNS) throw new RangeError(`This data has ${columns.length} columns. The limit is ${MAX_COLUMNS}.`);
  return { columns, rows, warnings: picked.warnings };
}

// ───────────────────────────── column configuration ─────────────────────────────

export interface ColumnConfig {
  /** Original column key. */
  key: string;
  /** Name shown in the output. */
  name: string;
  include: boolean;
}

export function defaultColumnConfig(columns: string[]): ColumnConfig[] {
  return columns.map((key) => ({ key, name: key, include: true }));
}

/** Keeps config for columns that still exist, appends new ones, so edits survive a data change. */
export function reconcileColumnConfig(columns: string[], previous: ColumnConfig[]): ColumnConfig[] {
  const prev = new Map(previous.map((c) => [c.key, c]));
  const kept = previous.filter((c) => columns.includes(c.key));
  const added = columns.filter((k) => !prev.has(k)).map((key) => ({ key, name: key, include: true }));
  return [...kept, ...added];
}

/** Applies include / rename / order. Renamed duplicates get a numeric suffix so no data is lost. */
export function applyColumnConfig(table: Table, config: ColumnConfig[]): Table {
  const active = config.filter((c) => c.include && table.columns.includes(c.key));
  const used = new Map<string, number>();
  const warnings = [...table.warnings];
  const names = active.map((c) => {
    const base = c.name.trim() === '' ? c.key : c.name.trim();
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    if (n === 1) return base;
    warnings.push(`Two columns were named "${base}", so one was renamed to "${base}_${n}".`);
    return `${base}_${n}`;
  });
  const rows = table.rows.map((r) => {
    const out = newRecord();
    active.forEach((c, i) => {
      if (c.key in r) out[names[i]] = r[c.key];
    });
    return out;
  });
  return { columns: names, rows, warnings };
}

// ───────────────────────────── export text formats ─────────────────────────────

/** Strings that a spreadsheet could run as a formula are prefixed with an apostrophe. Plain numbers are left alone. */
export function protectFormula(value: string): string {
  if (/^[=+\-@\t\r]/.test(value) && !/^[+-]?\d+(\.\d+)?$/.test(value)) return `'${value}`;
  return value;
}

export function cellToText(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

export function tableToCsv(table: Table, opts: { delimiter?: ',' | ';' | '\t' | '|'; protectFormulas?: boolean } = {}): string {
  const d = opts.delimiter ?? ',';
  const prot = opts.protectFormulas ?? true;
  const cell = (v: unknown): string => {
    const text = cellToText(v);
    return csvCell(prot && typeof v !== 'number' && typeof v !== 'boolean' ? protectFormula(text) : text, d);
  };
  const lines = [table.columns.map((c) => csvCell(prot ? protectFormula(c) : c, d)).join(d)];
  for (const r of table.rows) lines.push(table.columns.map((c) => cell(r[c])).join(d));
  return '\uFEFF' + lines.join('\r\n');
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function tableToHtml(table: Table, title = 'Table'): string {
  const head = table.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
  const body = table.rows.map((r) => `<tr>${table.columns.map((c) => `<td>${escapeHtml(cellToText(r[c]))}</td>`).join('')}</tr>`).join('\n');
  return `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>\n<style>table{border-collapse:collapse;font-family:system-ui,sans-serif;font-size:14px}th,td{border:1px solid #cbd5e1;padding:6px 10px;text-align:left;vertical-align:top}th{background:#f1f5f9}</style></head>\n<body><table>\n<thead><tr>${head}</tr></thead>\n<tbody>\n${body}\n</tbody></table></body></html>`;
}

export function tableToTsv(table: Table, rows: DataRecord[] = table.rows, withHeader = true): string {
  const clean = (s: string) => s.replace(/[\t\r\n]+/g, ' ');
  const lines = withHeader ? [table.columns.map(clean).join('\t')] : [];
  for (const r of rows) lines.push(table.columns.map((c) => clean(cellToText(r[c]))).join('\t'));
  return lines.join('\n');
}

// ───────────────────────────── spreadsheet matrix -> JSON ─────────────────────────────

export type EmptyCellMode = 'null' | 'empty' | 'omit';
export type SheetOutputMode = 'objects' | 'arrays' | 'sheets' | 'nested';

export interface MatrixOptions {
  /** Zero-based row holding the headers, or -1 when the sheet has no header row. */
  headerRow: number;
  trim: boolean;
  skipEmptyRows: boolean;
  emptyCell: EmptyCellMode;
  /** For CSV text: turn "12", "true" into numbers/booleans (leading zeros are kept as text). */
  inferTypes?: boolean;
}

export interface MatrixResult {
  headers: string[];
  rows: unknown[][];
  warnings: string[];
  skippedEmptyRows: number;
}

function isBlank(v: unknown, trim: boolean): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === 'string') return (trim ? v.trim() : v) === '';
  return false;
}

/** Date cells become ISO text: a plain date when there is no time part, otherwise a full ISO timestamp. */
export function dateToIso(d: Date): string {
  if (Number.isNaN(d.getTime())) return '';
  const iso = d.toISOString();
  return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso;
}

function normalizeCell(v: unknown, o: MatrixOptions): unknown {
  if (v instanceof Date) return dateToIso(v);
  if (typeof v === 'string') {
    const t = o.trim ? v.trim() : v;
    return o.inferTypes ? inferValue(t) : t;
  }
  if (typeof v === 'number' && !Number.isFinite(v)) return null;
  return v;
}

/** Header names for a worksheet: blanks become column_N and duplicates get a numeric suffix. */
export function matrixHeaders(matrix: unknown[][], headerRow: number): { headers: string[]; warnings: string[] } {
  const width = matrix.reduce((m, r) => Math.max(m, r.length), 0);
  const warnings: string[] = [];
  if (headerRow < 0) return { headers: Array.from({ length: width }, (_, i) => `column_${i + 1}`), warnings };
  const raw = matrix[headerRow] ?? [];
  const seen = new Map<string, number>();
  let blanks = 0;
  let dups = 0;
  const headers = Array.from({ length: width }, (_, i) => {
    const v = raw[i];
    let h = isBlank(v, true) ? '' : cellToText(v instanceof Date ? dateToIso(v) : v).trim();
    if (h === '') {
      blanks++;
      h = `column_${i + 1}`;
    }
    const n = (seen.get(h) ?? 0) + 1;
    seen.set(h, n);
    if (n > 1) {
      dups++;
      h = `${h}_${n}`;
    }
    return h;
  });
  if (blanks) warnings.push(`${blanks} column${blanks === 1 ? ' has' : 's have'} no header, so ${blanks === 1 ? 'it was' : 'they were'} named column_N.`);
  if (dups) warnings.push(`${dups} duplicate header${dups === 1 ? ' was' : 's were'} renamed with a numeric suffix.`);
  return { headers, warnings };
}

/** Splits a raw worksheet matrix into headers and cleaned data rows. */
export function prepareMatrix(matrix: unknown[][], o: MatrixOptions): MatrixResult {
  const warnings: string[] = [];
  if (matrix.length === 0) return { headers: [], rows: [], warnings: ['This sheet is empty.'], skippedEmptyRows: 0 };
  const width = matrix.reduce((m, r) => Math.max(m, r.length), 0);
  if (width > MAX_COLUMNS) throw new RangeError(`This sheet has ${width} columns. The limit is ${MAX_COLUMNS}.`);
  if (o.headerRow >= matrix.length) {
    return { headers: [], rows: [], warnings: [`The header row ${o.headerRow + 1} is beyond the last row (${matrix.length}).`], skippedEmptyRows: 0 };
  }
  const hdr = matrixHeaders(matrix, o.headerRow);
  const headers = hdr.headers;
  warnings.push(...hdr.warnings);
  const start = o.headerRow >= 0 ? o.headerRow + 1 : 0;
  const rows: unknown[][] = [];
  let skipped = 0;
  for (let r = start; r < matrix.length; r++) {
    const src = matrix[r];
    if (o.skipEmptyRows && src.every((v) => isBlank(v, o.trim))) {
      skipped++;
      continue;
    }
    rows.push(Array.from({ length: width }, (_, i) => normalizeCell(src[i], o)));
  }
  if (rows.length > MAX_RECORDS) throw new RangeError(`This sheet has ${rows.length.toLocaleString('en-US')} rows. The limit is ${MAX_RECORDS.toLocaleString('en-US')}.`);
  return { headers, rows, warnings, skippedEmptyRows: skipped };
}

function emptyValue(mode: EmptyCellMode): unknown {
  return mode === 'null' ? null : mode === 'empty' ? '' : undefined;
}

export interface SheetData {
  name: string;
  matrix: unknown[][];
}

export interface SheetConversion {
  name: string;
  headers: string[];
  /** Records in column order, after rename / exclude. */
  table: Table;
  recordCount: number;
  skippedEmptyRows: number;
  warnings: string[];
}

/** Builds the typed records for one sheet. Column config renames/excludes/reorders the headers. */
export function convertSheet(sheet: SheetData, o: MatrixOptions, config?: ColumnConfig[]): SheetConversion {
  const prepared = prepareMatrix(sheet.matrix, o);
  const rows: DataRecord[] = prepared.rows.map((src) => {
    const rec = newRecord();
    prepared.headers.forEach((h, i) => {
      const v = isBlank(src[i], o.trim) ? emptyValue(o.emptyCell) : src[i];
      if (v !== undefined) rec[h] = v;
    });
    return rec;
  });
  let table: Table = { columns: prepared.headers, rows, warnings: [...prepared.warnings] };
  if (config && config.length) table = applyColumnConfig(table, config);
  return { name: sheet.name, headers: prepared.headers, table, recordCount: rows.length, skippedEmptyRows: prepared.skippedEmptyRows, warnings: table.warnings };
}

/** Value for "omit": nothing is added; for arrays mode the cell becomes null so positions stay aligned. */
export function sheetToJsonValue(conv: SheetConversion, mode: SheetOutputMode, emptyCell: EmptyCellMode, limit?: number): unknown {
  const rows = limit === undefined ? conv.table.rows : conv.table.rows.slice(0, limit);
  if (mode === 'arrays') {
    const body = rows.map((r) => conv.table.columns.map((c) => (c in r ? r[c] : emptyCell === 'empty' ? '' : null)));
    return [conv.table.columns, ...body];
  }
  if (mode === 'nested') {
    return rows.map((r) => unflattenRecord(r));
  }
  return rows;
}

/**
 * Builds the final JSON value for the selected sheets.
 * - one sheet in objects/arrays/nested mode: the bare array
 * - several sheets, or "sheets" mode: an object keyed by sheet name
 */
export function buildJsonOutput(sheets: SheetConversion[], mode: SheetOutputMode, emptyCell: EmptyCellMode, limit?: number): unknown {
  if (mode !== 'sheets' && sheets.length === 1) return sheetToJsonValue(sheets[0], mode, emptyCell, limit);
  const out = newRecord();
  for (const s of sheets) out[s.name] = sheetToJsonValue(s, mode === 'sheets' ? 'objects' : mode, emptyCell, limit);
  return out;
}

export function toJsonText(value: unknown, pretty: boolean): string {
  return pretty ? JSON.stringify(value, null, 2) : JSON.stringify(value);
}

/** Excel sheet names: max 31 characters, no []:*?/\ and not empty; duplicates get a number. */
export function safeSheetName(name: string, taken: string[] = []): string {
  let base = name.replace(/[\[\]:*?/\\]/g, '_').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'Sheet1';
  let candidate = base;
  let n = 2;
  while (taken.some((t) => t.toLowerCase() === candidate.toLowerCase())) {
    const suffix = ` (${n++})`;
    candidate = base.slice(0, 31 - suffix.length) + suffix;
  }
  return candidate;
}

export function fileBaseName(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[^\w\- ]+/g, '_').trim() || 'data';
}

// ───────────────────────────── expandable nested tables (JSON to Table) ─────────────────────────────

export interface GridColumn {
  /** Stable id: the path as JSON. */
  id: string;
  path: string[];
  label: string;
  /** Some value in this column is an object or array that can be expanded. */
  expandable: boolean;
  /** Id of the column this one was expanded from, so it can be collapsed again. */
  parentId: string | null;
  depth: number;
}

export function pathId(path: string[]): string {
  return JSON.stringify(path);
}

export function getPath(row: unknown, path: string[]): unknown {
  let cur: unknown = row;
  for (const p of path) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur;
}

function childKeys(values: unknown[]): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const v of values) {
    if (v === null || typeof v !== 'object' || v instanceof Date) continue;
    const ks = Array.isArray(v) ? v.map((_, i) => String(i)) : Object.keys(v);
    for (const k of ks) {
      if (!seen.has(k)) {
        seen.add(k);
        keys.push(k);
      }
    }
  }
  return keys;
}

/**
 * Columns of a nested table. A column whose id is in `expanded` is replaced by its child keys
 * (object properties or array indexes), recursively. Rows keep their original shape.
 */
export function buildGridColumns(rows: unknown[], expanded: ReadonlySet<string>): GridColumn[] {
  const out: GridColumn[] = [];
  const walk = (path: string[], values: unknown[], depth: number, parentId: string | null): void => {
    const id = pathId(path);
    const hasNested = values.some((v) => v !== null && typeof v === 'object' && !(v instanceof Date) && (Array.isArray(v) ? v.length > 0 : Object.keys(v).length > 0));
    if (hasNested && expanded.has(id) && depth < MAX_DEPTH) {
      for (const k of childKeys(values)) {
        const childPath = [...path, k];
        walk(childPath, values.map((v) => (v !== null && typeof v === 'object' ? (v as Record<string, unknown>)[k] : undefined)), depth + 1, id);
      }
      return;
    }
    out.push({ id, path, label: path.join('.'), expandable: hasNested, parentId, depth });
  };
  const top: string[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    if (r !== null && typeof r === 'object' && !Array.isArray(r)) {
      for (const k of Object.keys(r)) if (!seen.has(k)) { seen.add(k); top.push(k); }
    }
  }
  if (top.length === 0 && rows.length) top.push('value');
  for (const k of top) {
    walk([k], rows.map((r) => (r !== null && typeof r === 'object' && !Array.isArray(r) ? (r as Record<string, unknown>)[k] : k === 'value' ? r : undefined)), 0, null);
  }
  return out;
}

/** Natural comparison for sorting cells: numbers numerically, text with locale rules, empty values last. */
export function compareCells(a: unknown, b: unknown): number {
  const aEmpty = a === null || a === undefined || a === '';
  const bEmpty = b === null || b === undefined || b === '';
  if (aEmpty || bEmpty) return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);
  return cellToText(a).localeCompare(cellToText(b), undefined, { numeric: true, sensitivity: 'base' });
}
