import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  applyColumnConfig, defaultColumnConfig, fileBaseName, formatJson, JsonInputError, jsonToTable, parseJsonInput, reconcileColumnConfig,
  tableToCsv, type ArrayMode, type ColumnConfig, type GridColumn, type Table,
} from '@filesetu/processing-core';
import { SpreadsheetService } from '../../core/services/spreadsheet.service';
import { ToastService } from '../../core/services/toast.service';
import { ColumnConfigComponent } from '../../shared/components/column-config.component';
import { DataGridComponent, type GridValueFn } from '../../shared/components/data-grid.component';
import { JsonEditorComponent } from '../../shared/components/json-editor.component';
import { CopyButtonComponent, UtilityShellComponent, downloadBlob } from '../../shared/components/utility-shell.component';

const SAMPLE = JSON.stringify(
  [
    { id: 1, name: 'Asha Verma', active: true, joined: '2024-03-12', address: { city: 'Pune', zip: '411001' }, skills: ['Angular', 'Node'], manager: null },
    { id: 2, name: 'Ravi Kumar', active: false, joined: '2023-11-02', address: { city: 'Delhi', zip: '110001' }, skills: ['Python'] },
    { id: 3, name: 'Zoë Müller', active: true, joined: '2025-01-20', address: { city: 'Zürich', zip: '8001' }, skills: [], manager: 'Asha Verma' },
  ],
  null,
  2,
);

@Component({
  selector: 'app-json-to-excel',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent, JsonEditorComponent, ColumnConfigComponent, DataGridComponent],
  template: `
    <app-utility-shell slug="json-to-excel" [wide]="true" note="Your data is converted in your browser and is never uploaded. Files up to 10 MB and 200,000 records are supported.">
      <div class="grid gap-4 lg:grid-cols-2">
        <section class="fs-panel p-4" aria-label="JSON input">
          <app-json-editor [(value)]="text" title="JSON input" [height]="380" [error]="error()" placeholder='Paste JSON here, drop a .json file, or press "Sample"' (fileLoaded)="onFile($event)">
            <ng-container editor-actions>
              <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" (click)="sample()">Sample</button>
              <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" [disabled]="!text()" (click)="format(2)">Format</button>
              <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" [disabled]="!text()" (click)="format(0)">Minify</button>
              <app-copy-button [text]="text()" label="Copy" />
              <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" [disabled]="!text()" (click)="clear()">Clear</button>
            </ng-container>
          </app-json-editor>
        </section>

        <section class="fs-panel space-y-4 p-4" aria-label="Conversion options">
          <div class="grid gap-3 sm:grid-cols-2">
            <div>
              <label class="fs-label" for="je-arrays">Arrays inside objects</label>
              <select id="je-arrays" class="fs-select" [ngModel]="arrays()" (ngModelChange)="arrays.set($event)">
                <option value="json">Keep as JSON text in one cell</option>
                <option value="expand">Expand to columns (items.0, items.1)</option>
              </select>
            </div>
            <div>
              <label class="fs-label" for="je-sheet">Worksheet name</label>
              <input id="je-sheet" class="fs-input" type="text" maxlength="31" [ngModel]="sheetName()" (ngModelChange)="sheetName.set($event)" />
            </div>
            <div>
              <label class="fs-label" for="je-delim">CSV delimiter</label>
              <select id="je-delim" class="fs-select" [ngModel]="delimiter()" (ngModelChange)="delimiter.set($event)">
                <option value=",">Comma ( , )</option><option value=";">Semicolon ( ; )</option><option value="&#9;">Tab</option><option value="|">Pipe ( | )</option>
              </select>
            </div>
            <label class="flex items-end gap-2 pb-2 text-[13px]"><input type="checkbox" class="h-4 w-4 accent-[var(--fs-primary)]" [ngModel]="protect()" (ngModelChange)="protect.set($event)" /> Protect CSV against spreadsheet formulas</label>
          </div>
          <p class="text-[12px] text-[var(--fs-text-muted)]">Nested objects are flattened with dot notation (address.city). Text is always written as text in Excel, and numbers, true/false and empty values keep their type.</p>
          <app-column-config [(config)]="config" title="Columns to export" />
          <div class="flex flex-wrap gap-2">
            <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" (click)="resetOptions()">Reset options</button>
          </div>
        </section>
      </div>

      <section class="fs-panel mt-4 p-4" aria-label="Preview and export" aria-live="polite">
        @if (warnings().length) {
          <ul class="mb-3 space-y-1">@for (w of warnings(); track w) { <li class="text-[12.5px] text-amber-700">{{ w }}</li> }</ul>
        }
        @if (tableError()) {
          <p class="text-[13px] text-[var(--fs-danger,#dc2626)]" role="alert">{{ tableError() }}</p>
        } @else if (configured(); as t) {
          <div class="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="stats">
            <span class="text-[13px]"><strong>{{ t.rows.length.toLocaleString('en-US') }}</strong> records</span>
            <span class="text-[13px]"><strong>{{ t.columns.length }}</strong> of {{ config().length }} columns</span>
            @if (flattened() > 0) { <span class="text-[13px] text-[var(--fs-text-muted)]">{{ flattened() }} nested column{{ flattened() === 1 ? '' : 's' }} flattened</span> }
            @if (lastExport()) { <span class="text-[12.5px] text-[var(--fs-text-muted)]">Last export: {{ lastExport() }}</span> }
            <div class="ml-auto flex flex-wrap gap-2">
              <button type="button" class="fs-btn fs-btn-primary" [disabled]="busy() || !t.columns.length" (click)="downloadXlsx()" data-testid="download-xlsx">{{ busy() ? progress() || 'Working…' : 'Download Excel (.xlsx)' }}</button>
              <button type="button" class="fs-btn fs-btn-secondary" [disabled]="busy() || !t.columns.length" (click)="downloadCsv()" data-testid="download-csv">Download CSV</button>
            </div>
          </div>
          @if (t.columns.length) {
            <app-data-grid [columns]="gridColumns()" [rows]="t.rows" [getValue]="getValue" [resizable]="true" [height]="360" emptyText="No records." />
          } @else {
            <p class="text-[13px] text-[var(--fs-text-muted)]">Select at least one column to export.</p>
          }
        } @else {
          <p class="text-[13px] text-[var(--fs-text-muted)]">Paste or upload JSON to see the table preview. Press <strong>Sample</strong> to try it.</p>
        }
      </section>
    </app-utility-shell>
  `,
})
export class JsonToExcelComponent {
  private readonly spreadsheets = inject(SpreadsheetService);
  private readonly toast = inject(ToastService);

  readonly text = signal('');
  readonly arrays = signal<ArrayMode>('json');
  readonly delimiter = signal<string>(',');
  readonly protect = signal(true);
  readonly sheetName = signal('Sheet1');
  readonly config = signal<ColumnConfig[]>([]);
  readonly busy = signal(false);
  readonly progress = signal('');
  readonly lastExport = signal('');
  private readonly baseName = signal('data');

  private readonly parsed = computed<{ value: unknown } | { error: string } | null>(() => {
    const t = this.text();
    if (t.trim() === '') return null;
    try {
      return { value: parseJsonInput(t) };
    } catch (e) {
      return { error: e instanceof JsonInputError ? e.message : 'Could not read this JSON.' };
    }
  });
  readonly error = computed(() => {
    const p = this.parsed();
    return p && 'error' in p ? p.error : '';
  });

  private readonly tableOutcome = computed<{ table: Table } | { error: string } | null>(() => {
    const p = this.parsed();
    if (!p || 'error' in p) return null;
    try {
      return { table: jsonToTable(p.value, { arrays: this.arrays() }) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Could not convert this JSON.' };
    }
  });
  readonly tableError = computed(() => {
    const o = this.tableOutcome();
    return o && 'error' in o ? o.error : '';
  });
  private readonly table = computed(() => {
    const o = this.tableOutcome();
    return o && 'table' in o ? o.table : null;
  });

  readonly configured = computed(() => {
    const t = this.table();
    return t ? applyColumnConfig(t, this.config()) : null;
  });
  readonly warnings = computed(() => this.configured()?.warnings ?? []);
  readonly flattened = computed(() => (this.table()?.columns ?? []).filter((c) => c.includes('.')).length);
  readonly gridColumns = computed<GridColumn[]>(() =>
    (this.configured()?.columns ?? []).map((name) => ({ id: name, path: [name], label: name, expandable: false, parentId: null, depth: 0 })),
  );
  readonly getValue: GridValueFn = (row, col) => row[col.id];

  constructor() {
    effect(() => {
      const columns = this.table()?.columns ?? [];
      untracked(() => this.config.set(reconcileColumnConfig(columns, this.config())));
    });
  }

  sample(): void {
    this.text.set(SAMPLE);
    this.baseName.set('sample');
  }

  clear(): void {
    this.text.set('');
    this.config.set([]);
    this.lastExport.set('');
  }

  resetOptions(): void {
    this.arrays.set('json');
    this.delimiter.set(',');
    this.protect.set(true);
    this.sheetName.set('Sheet1');
    this.config.set(defaultColumnConfig(this.table()?.columns ?? []));
  }

  onFile(name: string): void {
    this.baseName.set(fileBaseName(name));
  }

  format(indent: number): void {
    const p = this.parsed();
    if (!p || 'error' in p) {
      this.toast.show('warning', 'Fix the JSON first', this.error() || 'There is nothing to format.');
      return;
    }
    this.text.set(formatJson(p.value, indent));
  }

  async downloadXlsx(): Promise<void> {
    const t = this.configured();
    if (!t || this.busy()) return;
    this.busy.set(true);
    this.progress.set('Starting…');
    const started = performance.now();
    try {
      const blob = await this.spreadsheets.write([{ name: this.sheetName() || 'Sheet1', table: t }], (m) => this.progress.set(m));
      downloadBlob(blob, `${this.baseName()}.xlsx`);
      this.lastExport.set(`${t.rows.length.toLocaleString('en-US')} rows × ${t.columns.length} columns to .xlsx in ${((performance.now() - started) / 1000).toFixed(1)} s (${this.size(blob.size)})`);
    } catch (e) {
      this.toast.show('error', 'Could not create the Excel file', e instanceof Error ? e.message : 'Try again with less data.');
    } finally {
      this.busy.set(false);
      this.progress.set('');
    }
  }

  downloadCsv(): void {
    const t = this.configured();
    if (!t) return;
    const started = performance.now();
    const csv = tableToCsv(t, { delimiter: this.delimiter() as ',' | ';' | '\t' | '|', protectFormulas: this.protect() });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, `${this.baseName()}.csv`);
    this.lastExport.set(`${t.rows.length.toLocaleString('en-US')} rows × ${t.columns.length} columns to .csv in ${((performance.now() - started) / 1000).toFixed(1)} s (${this.size(blob.size)})`);
  }

  private size(bytes: number): string {
    return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  }
}
