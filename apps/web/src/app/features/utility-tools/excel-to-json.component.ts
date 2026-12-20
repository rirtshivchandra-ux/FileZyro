import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  buildJsonOutput, cellToText, convertSheet, fileBaseName, formatBytes, matrixHeaders, reconcileColumnConfig, safeSheetName, toJsonText,
  type ColumnConfig, type EmptyCellMode, type GridColumn, type MatrixOptions, type SheetConversion, type SheetOutputMode,
} from '@filesetu/processing-core';
import { SpreadsheetService } from '../../core/services/spreadsheet.service';
import { ToastService } from '../../core/services/toast.service';
import { ColumnConfigComponent } from '../../shared/components/column-config.component';
import { DataGridComponent, type GridValueFn } from '../../shared/components/data-grid.component';
import { FileDropComponent } from '../../shared/components/file-drop.component';
import { JsonEditorComponent } from '../../shared/components/json-editor.component';
import { UtilityShellComponent, downloadBlob } from '../../shared/components/utility-shell.component';
import { copyToClipboard } from '../../shared/utils/clipboard';
import type { WorkbookData } from '../../shared/utils/spreadsheet-engine';

const PREVIEW_ROWS = 1000;
const PREVIEW_RECORDS = 50;

function columnLetter(i: number): string {
  let s = '';
  for (let n = i; n >= 0; n = Math.floor(n / 26) - 1) s = String.fromCharCode(65 + (n % 26)) + s;
  return s;
}

@Component({
  selector: 'app-excel-to-json',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, FileDropComponent, ColumnConfigComponent, DataGridComponent, JsonEditorComponent],
  template: `
    <app-utility-shell slug="excel-to-json" [wide]="true" note="Your spreadsheet is converted in your browser (in a background worker) and is never uploaded. Files up to 25 MB and 200,000 rows per sheet are supported.">
      @if (!workbook()) {
        @if (loadError()) { <p class="mb-3 text-[13px] text-[var(--fs-danger,#dc2626)]" role="alert" data-testid="load-error">{{ loadError() }}</p> }
        @if (busy()) {
          <div class="fs-panel mb-3 p-4" role="status" data-testid="progress">
            <p class="text-[13px]">{{ progress() || 'Working…' }}</p>
            <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--fs-surface-subtle)]"><div class="h-full bg-[var(--fs-primary)] transition-all" [style.width.%]="percent()"></div></div>
          </div>
        }
        <app-file-drop accept=".xlsx,.xls,.csv,.xlsm" [maxSizeMb]="25" label="Drop an Excel or CSV file here, or click to choose" hint=".xlsx, .xls or .csv · up to 25 MB · multiple worksheets supported" (filesSelected)="onFile($event)" />
      } @else {
        <section class="fs-panel mb-4 p-4" aria-label="File details" data-testid="file-info">
          <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
            <span><strong>{{ fileName() }}</strong></span>
            <span class="text-[var(--fs-text-muted)]">{{ fileSize() }} · {{ kindLabel() }}</span>
            <span>{{ workbook()!.sheets.length }} worksheet{{ workbook()!.sheets.length === 1 ? '' : 's' }}</span>
            <span><strong>{{ totalRecords().toLocaleString('en-US') }}</strong> record{{ totalRecords() === 1 ? '' : 's' }} selected</span>
            <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm ml-auto" (click)="reset()">Choose another file</button>
          </div>
          <div class="mt-3 overflow-x-auto">
            <table class="w-full min-w-[28rem] text-left text-[12.5px]">
              <thead class="text-[var(--fs-text-muted)]"><tr><th class="py-1 pr-2 font-medium">Use</th><th class="font-medium">Worksheet</th><th class="text-right font-medium">Rows</th><th class="text-right font-medium">Columns</th><th class="text-right font-medium">Records</th><th></th></tr></thead>
              <tbody class="divide-y divide-[var(--fs-border)]">
                @for (s of workbook()!.sheets; track s.name) {
                  <tr [class.bg-[var(--fs-primary-muted)]]="active() === s.name">
                    <td class="py-1.5 pr-2"><input type="checkbox" class="h-4 w-4 accent-[var(--fs-primary)]" [checked]="selected().has(s.name)" (change)="toggleSheet(s.name, $any($event.target).checked)" [attr.aria-label]="'Convert worksheet ' + s.name" /></td>
                    <td><button type="button" class="font-medium hover:underline" (click)="active.set(s.name)" [attr.aria-label]="'Preview worksheet ' + s.name">{{ s.name }}</button></td>
                    <td class="text-right tabular-nums">{{ s.rowCount.toLocaleString('en-US') }}</td>
                    <td class="text-right tabular-nums">{{ s.colCount }}</td>
                    <td class="text-right tabular-nums">{{ recordsOf(s.name) }}</td>
                    <td class="text-right"><button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" [disabled]="busy() || !canConvert(s.name)" (click)="downloadSheet(s.name)" [attr.aria-label]="'Download ' + s.name + ' as JSON'">Download JSON</button></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <div class="grid gap-4 lg:grid-cols-2">
          <section class="fs-panel space-y-3 p-4" aria-label="Conversion options">
            <div class="grid gap-3 sm:grid-cols-2">
              <div>
                <label class="fs-label" for="ej-header">Header row <span class="font-normal text-[var(--fs-text-subtle)]">(0 = no header)</span></label>
                <input id="ej-header" class="fs-input" type="text" inputmode="numeric" [ngModel]="headerRowText()" (ngModelChange)="headerRowText.set($event)" />
              </div>
              <div>
                <label class="fs-label" for="ej-mode">JSON structure</label>
                <select id="ej-mode" class="fs-select" [ngModel]="mode()" (ngModelChange)="mode.set($event)">
                  <option value="objects">Array of objects</option>
                  <option value="arrays">Array of arrays</option>
                  <option value="sheets">Worksheet-based object</option>
                  <option value="nested">Nested JSON (from dot.notation headers)</option>
                </select>
              </div>
              <div>
                <label class="fs-label" for="ej-empty">Empty cells</label>
                <select id="ej-empty" class="fs-select" [ngModel]="emptyCell()" (ngModelChange)="emptyCell.set($event)">
                  <option value="null">null</option><option value="empty">Empty string ("")</option><option value="omit">Leave the property out</option>
                </select>
              </div>
              <div>
                <label class="fs-label" for="ej-format">Output format</label>
                <select id="ej-format" class="fs-select" [ngModel]="pretty() ? 'pretty' : 'min'" (ngModelChange)="pretty.set($event === 'pretty')">
                  <option value="pretty">Formatted (pretty)</option><option value="min">Minified</option>
                </select>
              </div>
            </div>
            <div class="flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
              <label class="flex items-center gap-1.5"><input type="checkbox" class="h-4 w-4 accent-[var(--fs-primary)]" [ngModel]="trim()" (ngModelChange)="trim.set($event)" /> Trim spaces</label>
              <label class="flex items-center gap-1.5"><input type="checkbox" class="h-4 w-4 accent-[var(--fs-primary)]" [ngModel]="skipEmpty()" (ngModelChange)="skipEmpty.set($event)" /> Skip empty rows</label>
              @if (workbook()!.kind === 'csv') {
                <label class="flex items-center gap-1.5"><input type="checkbox" class="h-4 w-4 accent-[var(--fs-primary)]" [ngModel]="inferTypes()" (ngModelChange)="inferTypes.set($event)" /> Detect numbers and true/false (leading zeros stay text)</label>
              }
            </div>
            @if (headerError()) { <p class="text-[12.5px] text-[var(--fs-danger,#dc2626)]" role="alert">{{ headerError() }}</p> }
            <p class="text-[12px] text-[var(--fs-text-muted)]">Text cells such as 00123 stay text, numbers stay numbers, and dates become ISO text (2024-01-31). Formulas are never run: only the stored values are read.</p>
            <app-column-config [config]="activeConfig()" (configChange)="setActiveConfig($event)" [title]="'Properties for ' + active()" />
          </section>

          <section class="fs-panel p-4" aria-label="Source data preview">
            <div class="mb-2 flex flex-wrap items-center gap-2">
              <h2 class="text-[12.5px] font-semibold">Spreadsheet preview: {{ active() }}</h2>
              <span class="text-[12px] text-[var(--fs-text-muted)]">first {{ previewRows().length.toLocaleString('en-US') }} of {{ activeSheet()?.rowCount?.toLocaleString('en-US') }} rows · the highlighted row is used for property names</span>
            </div>
            <app-data-grid [columns]="rawColumns()" [rows]="previewRows()" [getValue]="rawValue" [highlightRow]="headerHighlight()" [height]="300" [resizable]="true" emptyText="This worksheet is empty." />
          </section>
        </div>

        <section class="fs-panel mt-4 p-4" aria-label="JSON output" aria-live="polite">
          @for (w of warnings(); track w) { <p class="mb-1 text-[12.5px] text-amber-700">{{ w }}</p> }
          @if (convertError()) {
            <p class="text-[13px] text-[var(--fs-danger,#dc2626)]" role="alert">{{ convertError() }}</p>
          } @else if (!selected().size) {
            <p class="text-[13px] text-[var(--fs-text-muted)]">Select at least one worksheet to convert.</p>
          } @else {
            <app-json-editor [value]="previewText()" [readonly]="true" [allowUpload]="false" title="JSON output (preview)" [height]="320" data-testid="json-output">
              <ng-container editor-actions>
                <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="busy()" (click)="copyAll()" data-testid="copy-json">Copy JSON</button>
                <button type="button" class="fs-btn fs-btn-primary fs-btn-sm" [disabled]="busy()" (click)="downloadAll()" data-testid="download-json">{{ selected().size > 1 ? 'Download all in one file' : 'Download JSON' }}</button>
              </ng-container>
            </app-json-editor>
            <p class="mt-1.5 text-[12px] text-[var(--fs-text-muted)]">The preview shows the first {{ previewLimit }} records of each worksheet. Copy and Download always contain every record.@if (lastAction()) { <span> · {{ lastAction() }}</span> }</p>
          }
        </section>
      }
    </app-utility-shell>
  `,
})
export class ExcelToJsonComponent {
  private readonly spreadsheets = inject(SpreadsheetService);
  private readonly toast = inject(ToastService);

  readonly workbook = signal<WorkbookData | null>(null);
  readonly fileName = signal('');
  readonly fileBytes = signal(0);
  readonly busy = signal(false);
  readonly progress = signal('');
  readonly percent = signal(5);
  readonly loadError = signal('');
  readonly lastAction = signal('');
  readonly previewLimit = PREVIEW_RECORDS;

  readonly selected = signal<ReadonlySet<string>>(new Set());
  readonly active = signal('');
  readonly headerRowText = signal('1');
  readonly mode = signal<SheetOutputMode>('objects');
  readonly emptyCell = signal<EmptyCellMode>('null');
  readonly pretty = signal(true);
  readonly trim = signal(true);
  readonly skipEmpty = signal(true);
  readonly inferTypes = signal(true);
  private readonly configs = signal<ReadonlyMap<string, ColumnConfig[]>>(new Map());

  readonly fileSize = computed(() => formatBytes(this.fileBytes()));
  readonly kindLabel = computed(() => ({ xlsx: 'Excel workbook', xls: 'Excel 97-2003 workbook', csv: 'CSV file' })[this.workbook()?.kind ?? 'csv']);

  readonly headerIndex = computed<number | null>(() => {
    const t = this.headerRowText().trim();
    if (!/^\d+$/.test(t)) return null;
    return Number(t) - 1; // 0 -> -1 (no header)
  });
  readonly headerError = computed(() => (this.headerIndex() === null ? 'Enter the header row as a whole number, for example 1.' : ''));
  private readonly options = computed<MatrixOptions>(() => ({
    headerRow: this.headerIndex() ?? 0,
    trim: this.trim(),
    skipEmptyRows: this.skipEmpty(),
    emptyCell: this.emptyCell(),
    inferTypes: this.workbook()?.kind === 'csv' ? this.inferTypes() : false,
  }));

  readonly activeSheet = computed(() => this.workbook()?.sheets.find((s) => s.name === this.active()) ?? null);

  private headersFor(name: string): string[] {
    const s = this.workbook()?.sheets.find((x) => x.name === name);
    if (!s) return [];
    return matrixHeaders(s.matrix, Math.min(this.options().headerRow, s.matrix.length - 1)).headers;
  }

  private configFor(name: string): ColumnConfig[] {
    return reconcileColumnConfig(this.headersFor(name), this.configs().get(name) ?? []);
  }

  readonly activeConfig = computed(() => this.configFor(this.active()));

  setActiveConfig(cfg: ColumnConfig[]): void {
    const next = new Map(this.configs());
    next.set(this.active(), cfg);
    this.configs.set(next);
  }

  private readonly conversionOutcome = computed<{ items: SheetConversion[]; errors: string[] }>(() => {
    const wb = this.workbook();
    const items: SheetConversion[] = [];
    const errors: string[] = [];
    if (!wb || this.headerIndex() === null) return { items, errors };
    for (const s of wb.sheets) {
      if (!this.selected().has(s.name)) continue;
      try {
        items.push(convertSheet({ name: s.name, matrix: s.matrix }, this.options(), this.configFor(s.name)));
      } catch (e) {
        errors.push(`${s.name}: ${e instanceof Error ? e.message : 'could not be converted.'}`);
      }
    }
    return { items, errors };
  });
  readonly convertError = computed(() => (this.headerIndex() === null ? '' : this.conversionOutcome().errors.join(' ')));
  readonly totalRecords = computed(() => this.conversionOutcome().items.reduce((n, c) => n + c.recordCount, 0));
  readonly warnings = computed(() => {
    const out: string[] = [];
    for (const c of this.conversionOutcome().items) {
      for (const w of c.warnings) out.push(this.conversionOutcome().items.length > 1 ? `${c.name}: ${w}` : w);
      if (c.skippedEmptyRows) out.push(`${c.name}: ${c.skippedEmptyRows} empty row${c.skippedEmptyRows === 1 ? ' was' : 's were'} skipped.`);
    }
    return out;
  });

  readonly previewText = computed(() => {
    const { items } = this.conversionOutcome();
    if (!items.length) return '';
    return toJsonText(buildJsonOutput(items, this.mode(), this.emptyCell(), PREVIEW_RECORDS), this.pretty());
  });

  // Raw preview grid
  readonly previewRows = computed(() => (this.activeSheet()?.matrix ?? []).slice(0, PREVIEW_ROWS));
  readonly rawColumns = computed<GridColumn[]>(() => {
    const n = this.activeSheet()?.colCount ?? 0;
    return Array.from({ length: Math.min(n, 200) }, (_, i) => ({ id: String(i), path: [String(i)], label: columnLetter(i), expandable: false, parentId: null, depth: 0 }));
  });
  readonly rawValue: GridValueFn = (row, col) => {
    const v = (row as unknown[])[Number(col.id)];
    return v instanceof Date ? cellToText(v) : v ?? '';
  };
  readonly headerHighlight = computed(() => {
    const h = this.headerIndex();
    return h !== null && h >= 0 ? h : null;
  });

  recordsOf(name: string): string {
    const c = this.conversionOutcome().items.find((x) => x.name === name);
    return c ? c.recordCount.toLocaleString('en-US') : '–';
  }

  canConvert(name: string): boolean {
    return this.selected().has(name) && this.conversionOutcome().items.some((c) => c.name === name);
  }

  toggleSheet(name: string, on: boolean): void {
    const next = new Set(this.selected());
    if (on) next.add(name);
    else next.delete(name);
    this.selected.set(next);
  }

  async onFile(files: File[]): Promise<void> {
    const f = files[0];
    this.loadError.set('');
    this.busy.set(true);
    this.percent.set(5);
    this.progress.set('Reading file…');
    try {
      const wb = await this.spreadsheets.read(f, (m, p) => {
        this.progress.set(m);
        if (p !== undefined) this.percent.set(Math.max(5, p));
      });
      if (wb.sheets.every((s) => s.matrix.length === 0)) {
        this.loadError.set('This file has no data. Every worksheet is empty.');
        return;
      }
      this.workbook.set(wb);
      this.fileName.set(f.name);
      this.fileBytes.set(f.size);
      this.selected.set(new Set(wb.sheets.filter((s) => s.matrix.length > 0).map((s) => s.name)));
      this.active.set((wb.sheets.find((s) => s.matrix.length > 0) ?? wb.sheets[0]).name);
      this.configs.set(new Map());
      this.headerRowText.set('1');
    } catch (e) {
      this.loadError.set(e instanceof Error ? e.message : 'This file could not be read.');
    } finally {
      this.busy.set(false);
      this.progress.set('');
    }
  }

  reset(): void {
    this.workbook.set(null);
    this.fileName.set('');
    this.selected.set(new Set());
    this.configs.set(new Map());
    this.loadError.set('');
    this.lastAction.set('');
  }

  private async fullText(items: SheetConversion[], mode: SheetOutputMode): Promise<string> {
    this.busy.set(true);
    await new Promise((r) => setTimeout(r, 30)); // let the busy state paint before the heavy work
    try {
      return toJsonText(buildJsonOutput(items, mode, this.emptyCell()), this.pretty());
    } finally {
      this.busy.set(false);
    }
  }

  async downloadAll(): Promise<void> {
    const items = this.conversionOutcome().items;
    if (!items.length) return;
    const text = await this.fullText(items, this.mode());
    const blob = new Blob([text], { type: 'application/json' });
    downloadBlob(blob, `${fileBaseName(this.fileName())}.json`);
    this.lastAction.set(`Downloaded ${this.totalRecords().toLocaleString('en-US')} records (${formatBytes(blob.size)})`);
  }

  async downloadSheet(name: string): Promise<void> {
    const item = this.conversionOutcome().items.find((c) => c.name === name);
    if (!item) return;
    const text = await this.fullText([item], this.mode() === 'sheets' ? 'objects' : this.mode());
    const blob = new Blob([text], { type: 'application/json' });
    downloadBlob(blob, `${fileBaseName(this.fileName())}-${safeSheetName(name).replace(/\s+/g, '_')}.json`);
    this.lastAction.set(`Downloaded ${name}: ${item.recordCount.toLocaleString('en-US')} records (${formatBytes(blob.size)})`);
  }

  async copyAll(): Promise<void> {
    const items = this.conversionOutcome().items;
    if (!items.length) return;
    const text = await this.fullText(items, this.mode());
    const ok = await copyToClipboard(text);
    this.toast.show(ok ? 'success' : 'error', ok ? 'JSON copied' : 'Could not copy', ok ? `${formatBytes(new Blob([text]).size)} copied to the clipboard.` : 'Your browser blocked clipboard access. Use Download instead.');
  }
}
