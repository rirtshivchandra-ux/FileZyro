import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  applyColumnConfig, buildGridColumns, cellToText, compareCells, fileBaseName, formatJson, getPath, JsonInputError, newRecord, parseJsonInput,
  pickJsonRows, tableToCsv, tableToHtml, tableToTsv, type ColumnConfig, type DataRecord, type GridColumn, type Table,
} from '@filesetu/processing-core';
import { SpreadsheetService } from '../../core/services/spreadsheet.service';
import { ToastService } from '../../core/services/toast.service';
import { ColumnConfigComponent } from '../../shared/components/column-config.component';
import { DataGridComponent } from '../../shared/components/data-grid.component';
import { JsonEditorComponent } from '../../shared/components/json-editor.component';
import { CopyButtonComponent, UtilityShellComponent, downloadBlob } from '../../shared/components/utility-shell.component';
import { copyToClipboard } from '../../shared/utils/clipboard';

const SAMPLE = JSON.stringify(
  [
    { id: 1, name: 'Asha Verma', active: true, joined: '2024-03-12', address: { city: 'Pune', geo: { lat: 18.52, lng: 73.85 } }, orders: [{ sku: 'A-100', qty: 2 }, { sku: 'B-220', qty: 1 }] },
    { id: 2, name: 'Ravi Kumar', active: false, joined: '2023-11-02', address: { city: 'Delhi', geo: { lat: 28.61, lng: 77.2 } }, orders: [] },
    { id: 3, name: 'Zoë Müller', active: true, joined: '2025-01-20', address: { city: 'Zürich', geo: { lat: 47.37, lng: 8.54 } }, orders: [{ sku: 'C-310', qty: 5 }] },
  ],
  null,
  2,
);

@Component({
  selector: 'app-json-to-table',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent, JsonEditorComponent, ColumnConfigComponent, DataGridComponent],
  template: `
    <app-utility-shell slug="json-to-table" [wide]="true" note="Your data is processed in your browser and is never uploaded. Files up to 10 MB and 200,000 records are supported.">
      <div class="grid gap-4 lg:grid-cols-2">
        <section class="fs-panel p-4" aria-label="JSON input">
          <app-json-editor [(value)]="text" title="JSON input" [height]="300" [error]="error()" placeholder='Paste JSON here, drop a .json file, or press "Sample"' (fileLoaded)="onFile($event)">
            <ng-container editor-actions>
              <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" (click)="sample()">Sample</button>
              <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" [disabled]="!text()" (click)="format(2)">Format</button>
              <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" [disabled]="!text()" (click)="format(0)">Minify</button>
              <app-copy-button [text]="text()" label="Copy" />
              <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" [disabled]="!text()" (click)="clear()">Clear</button>
            </ng-container>
          </app-json-editor>
        </section>
        <section class="fs-panel p-4" aria-label="Column settings">
          <app-column-config [config]="config()" (configChange)="onConfig($event)" title="Columns: show, rename and reorder" />
          <div class="mt-3 flex flex-wrap gap-2">
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="!columns().length" (click)="expandAll()" data-testid="expand-all">Expand all nested</button>
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="!expanded().size" (click)="collapseAll()" data-testid="collapse-all">Collapse all</button>
            <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" (click)="resetView()">Reset view</button>
          </div>
          <p class="mt-2 text-[12px] text-[var(--fs-text-muted)]">Use the ▸ button in a column header to expand an object or array into columns, and ⊟ to fold it back.</p>
        </section>
      </div>

      <section class="fs-panel mt-4 p-4" aria-label="Table" aria-live="polite">
        @for (w of warnings(); track w) { <p class="mb-2 text-[12.5px] text-amber-700">{{ w }}</p> }
        @if (tableError()) {
          <p class="text-[13px] text-[var(--fs-danger,#dc2626)]" role="alert">{{ tableError() }}</p>
        } @else if (picked()) {
          <div class="mb-3 flex flex-wrap items-center gap-2">
            <input type="search" class="fs-input !h-9 max-w-[16rem]" placeholder="Search all columns" aria-label="Search all columns" [ngModel]="searchInput()" (ngModelChange)="onSearch($event)" data-testid="search" />
            <label class="flex items-center gap-1.5 text-[13px]"><input type="checkbox" class="h-4 w-4 accent-[var(--fs-primary)]" [ngModel]="showFilters()" (ngModelChange)="showFilters.set($event)" /> Column filters</label>
            <span class="text-[13px] text-[var(--fs-text-muted)]" data-testid="counts"><strong class="text-[var(--fs-text)]">{{ filtered().length.toLocaleString('en-US') }}</strong>@if (filtered().length !== total()) { of {{ total().toLocaleString('en-US') }} }
              records · <strong class="text-[var(--fs-text)]">{{ visibleCols().length }}</strong> of {{ columns().length }} columns</span>
          </div>
          <div class="mb-3 flex flex-wrap items-center gap-2">
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="!activeCell()" (click)="copyCell()" data-testid="copy-cell">Copy cell</button>
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="!selectedRows().size" (click)="copyRows()" data-testid="copy-rows">Copy selected rows ({{ selectedRows().size }})</button>
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="!filtered().length" (click)="copyTable()" data-testid="copy-table">Copy table</button>
            <span class="mx-1 hidden h-5 w-px bg-[var(--fs-border)] sm:block"></span>
            <button type="button" class="fs-btn fs-btn-primary fs-btn-sm" [disabled]="busy() || !filtered().length" (click)="exportXlsx()" data-testid="export-xlsx">{{ busy() ? 'Working…' : 'Excel' }}</button>
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="!filtered().length" (click)="exportCsv()" data-testid="export-csv">CSV</button>
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="!filtered().length" (click)="exportHtml()" data-testid="export-html">HTML</button>
          </div>

          <app-data-grid [columns]="visibleCols()" [rows]="pageRows()" [rowOffset]="(page() - 1) * pageSize()" [selectable]="true" [(selected)]="selectedRows"
            [sortId]="sort()?.id ?? null" [sortDir]="sort()?.dir ?? 'asc'" [showFilters]="showFilters()" [filters]="colFilters()" [height]="460"
            emptyText="No records match your search or filters."
            (sortChange)="onSort($event)" (toggleColumn)="toggleExpand($event)" (filterChange)="onFilter($event)" (cellActivated)="activeCell.set($event.text)" />

          <div class="mt-3 flex flex-wrap items-center gap-2 text-[13px]" role="navigation" aria-label="Pagination">
            <label class="flex items-center gap-1.5">Rows per page
              <select class="fs-select !h-8 !w-auto" [ngModel]="pageSize()" (ngModelChange)="setPageSize(+$event)" aria-label="Rows per page">
                @for (n of pageSizes; track n) { <option [ngValue]="n">{{ n }}</option> }
              </select>
            </label>
            <span class="text-[var(--fs-text-muted)]" data-testid="range">{{ rangeText() }}</span>
            <div class="ml-auto flex items-center gap-1.5">
              <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="page() <= 1" (click)="goTo(1)" aria-label="First page">«</button>
              <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="page() <= 1" (click)="goTo(page() - 1)" aria-label="Previous page" data-testid="prev">Previous</button>
              <span class="tabular-nums">Page {{ page() }} of {{ pageCount() }}</span>
              <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="page() >= pageCount()" (click)="goTo(page() + 1)" aria-label="Next page" data-testid="next">Next</button>
              <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="page() >= pageCount()" (click)="goTo(pageCount())" aria-label="Last page">»</button>
            </div>
          </div>
        } @else {
          <p class="text-[13px] text-[var(--fs-text-muted)]">Paste or upload JSON to build the table. Press <strong>Sample</strong> to try it.</p>
        }
      </section>
    </app-utility-shell>
  `,
})
export class JsonToTableComponent {
  private readonly spreadsheets = inject(SpreadsheetService);
  private readonly toast = inject(ToastService);

  readonly pageSizes = [25, 50, 100, 250, 500, 1000];
  readonly text = signal('');
  readonly expanded = signal<ReadonlySet<string>>(new Set());
  private readonly names = signal<ReadonlyMap<string, string>>(new Map());
  private readonly hidden = signal<ReadonlySet<string>>(new Set());
  private readonly order = signal<string[] | null>(null);
  readonly searchInput = signal('');
  private readonly search = signal('');
  readonly colFilters = signal<Record<string, string>>({});
  readonly showFilters = signal(false);
  readonly sort = signal<{ id: string; dir: 'asc' | 'desc' } | null>(null);
  readonly pageSize = signal(50);
  readonly page = signal(1);
  readonly selectedRows = signal<ReadonlySet<unknown>>(new Set());
  readonly activeCell = signal('');
  readonly busy = signal(false);
  private readonly baseName = signal('table');
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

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

  private readonly pickOutcome = computed<{ rows: DataRecord[]; warnings: string[] } | { error: string } | null>(() => {
    const p = this.parsed();
    if (!p || 'error' in p) return null;
    try {
      return pickJsonRows(p.value);
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Could not build a table from this JSON.' };
    }
  });
  readonly tableError = computed(() => {
    const o = this.pickOutcome();
    return o && 'error' in o ? o.error : '';
  });
  readonly picked = computed(() => {
    const o = this.pickOutcome();
    return o && 'rows' in o ? o : null;
  });
  readonly warnings = computed(() => this.picked()?.warnings ?? []);
  private readonly rows = computed<DataRecord[]>(() => this.picked()?.rows ?? []);
  readonly total = computed(() => this.rows().length);

  readonly columns = computed<GridColumn[]>(() => buildGridColumns(this.rows(), this.expanded()));

  /** Config in natural column order, with the user's renames, hidden columns and manual order applied. */
  readonly config = computed<ColumnConfig[]>(() => {
    const cols = this.columns();
    const names = this.names();
    const hidden = this.hidden();
    const base = cols.map((c) => ({ key: c.id, name: names.get(c.id) ?? c.label, include: !hidden.has(c.id) }));
    const order = this.order();
    if (!order) return base;
    const rank = new Map(order.map((k, i) => [k, i]));
    return [...base].sort((a, b) => (rank.get(a.key) ?? 1e9) - (rank.get(b.key) ?? 1e9));
  });

  private readonly byId = computed(() => new Map(this.columns().map((c) => [c.id, c])));
  readonly visibleCols = computed<GridColumn[]>(() => {
    const map = this.byId();
    return this.config().filter((c) => c.include).map((c) => ({ ...map.get(c.key)!, label: c.name || map.get(c.key)!.label }));
  });

  readonly filtered = computed(() => {
    const cols = this.visibleCols();
    const q = this.search().trim().toLowerCase();
    const f = Object.entries(this.colFilters()).filter(([, t]) => t.trim() !== '');
    let list = this.rows();
    if (!q && !f.length) return list;
    const byId = this.byId();
    const text = (row: unknown, c: GridColumn): string => cellToText(getPath(row, c.path)).toLowerCase();
    if (f.length) {
      list = list.filter((r) => f.every(([id, t]) => { const c = byId.get(id); return !c || text(r, c).includes(t.trim().toLowerCase()); }));
    }
    if (q) list = list.filter((r) => cols.some((c) => text(r, c).includes(q)));
    return list;
  });

  readonly sorted = computed(() => {
    const s = this.sort();
    const list = this.filtered();
    const col = s ? this.byId().get(s.id) : null;
    if (!s || !col) return list;
    const dir = s.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => dir * compareCells(getPath(a, col.path), getPath(b, col.path)));
  });

  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.sorted().length / this.pageSize())));
  readonly pageRows = computed(() => {
    const p = Math.min(this.page(), this.pageCount());
    return this.sorted().slice((p - 1) * this.pageSize(), p * this.pageSize());
  });
  readonly rangeText = computed(() => {
    const n = this.sorted().length;
    if (n === 0) return 'No records';
    const p = Math.min(this.page(), this.pageCount());
    return `Showing ${((p - 1) * this.pageSize() + 1).toLocaleString('en-US')}–${Math.min(p * this.pageSize(), n).toLocaleString('en-US')} of ${n.toLocaleString('en-US')}`;
  });

  // ── input actions ──
  sample(): void {
    this.text.set(SAMPLE);
    this.baseName.set('sample');
    this.resetView();
  }

  clear(): void {
    this.text.set('');
    this.resetView();
  }

  onFile(name: string): void {
    this.baseName.set(fileBaseName(name));
    this.resetView();
  }

  format(indent: number): void {
    const p = this.parsed();
    if (!p || 'error' in p) {
      this.toast.show('warning', 'Fix the JSON first', this.error() || 'There is nothing to format.');
      return;
    }
    this.text.set(formatJson(p.value, indent));
  }

  // ── view state ──
  resetView(): void {
    this.expanded.set(new Set());
    this.names.set(new Map());
    this.hidden.set(new Set());
    this.order.set(null);
    this.searchInput.set('');
    this.search.set('');
    this.colFilters.set({});
    this.sort.set(null);
    this.page.set(1);
    this.selectedRows.set(new Set());
    this.activeCell.set('');
  }

  onConfig(cfg: ColumnConfig[]): void {
    const names = new Map<string, string>();
    const hidden = new Set<string>();
    const byId = this.byId();
    for (const c of cfg) {
      if (c.name !== (byId.get(c.key)?.label ?? c.key)) names.set(c.key, c.name);
      if (!c.include) hidden.add(c.key);
    }
    this.names.set(names);
    this.hidden.set(hidden);
    this.order.set(cfg.map((c) => c.key));
  }

  toggleExpand(id: string): void {
    const next = new Set(this.expanded());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.expanded.set(next);
    this.order.set(null);
    this.page.set(1);
  }

  expandAll(): void {
    const next = new Set(this.expanded());
    for (let i = 0; i < 25; i++) {
      const cols = buildGridColumns(this.rows(), next);
      const add = cols.filter((c) => c.expandable && !next.has(c.id)).map((c) => c.id);
      if (!add.length || cols.length > 1500) break;
      add.forEach((id) => next.add(id));
    }
    this.expanded.set(next);
    this.order.set(null);
  }

  collapseAll(): void {
    this.expanded.set(new Set());
    this.order.set(null);
  }

  onSearch(v: string): void {
    this.searchInput.set(v);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.search.set(v);
      this.page.set(1);
    }, 200);
  }

  onFilter(e: { id: string; text: string }): void {
    this.colFilters.update((f) => ({ ...f, [e.id]: e.text }));
    this.page.set(1);
  }

  onSort(id: string): void {
    const s = this.sort();
    if (!s || s.id !== id) this.sort.set({ id, dir: 'asc' });
    else if (s.dir === 'asc') this.sort.set({ id, dir: 'desc' });
    else this.sort.set(null);
    this.page.set(1);
  }

  setPageSize(n: number): void {
    this.pageSize.set(n);
    this.page.set(1);
  }

  goTo(p: number): void {
    this.page.set(Math.max(1, Math.min(this.pageCount(), p)));
  }

  // ── copy ──
  private viewTable(rows: unknown[]): Table {
    const cols = this.visibleCols();
    const table: Table = {
      columns: cols.map((c) => c.id),
      rows: rows.map((r) => {
        const rec = newRecord();
        for (const c of cols) rec[c.id] = getPath(r, c.path);
        return rec;
      }),
      warnings: [],
    };
    return applyColumnConfig(table, this.config());
  }

  private async copy(text: string, what: string): Promise<void> {
    const ok = await copyToClipboard(text);
    this.toast.show(ok ? 'success' : 'error', ok ? `${what} copied` : 'Could not copy', ok ? undefined : 'Your browser blocked clipboard access.');
  }

  copyCell(): Promise<void> {
    return this.copy(this.activeCell(), 'Cell');
  }

  copyRows(): Promise<void> {
    const sel = this.selectedRows();
    const rows = this.sorted().filter((r) => sel.has(r));
    const t = this.viewTable(rows);
    return this.copy(tableToTsv(t), `${rows.length} row${rows.length === 1 ? '' : 's'}`);
  }

  copyTable(): Promise<void> {
    const t = this.viewTable(this.sorted());
    return this.copy(tableToTsv(t), 'Table');
  }

  // ── export (current view: filtered, sorted, visible columns) ──
  exportCsv(): void {
    const t = this.viewTable(this.sorted());
    downloadBlob(new Blob([tableToCsv(t)], { type: 'text/csv;charset=utf-8' }), `${this.baseName()}.csv`);
  }

  exportHtml(): void {
    const t = this.viewTable(this.sorted());
    downloadBlob(new Blob([tableToHtml(t, this.baseName())], { type: 'text/html;charset=utf-8' }), `${this.baseName()}.html`);
  }

  async exportXlsx(): Promise<void> {
    this.busy.set(true);
    try {
      const t = this.viewTable(this.sorted());
      const blob = await this.spreadsheets.write([{ name: 'Table', table: t }]);
      downloadBlob(blob, `${this.baseName()}.xlsx`);
    } catch (e) {
      this.toast.show('error', 'Could not create the Excel file', e instanceof Error ? e.message : 'Try again with less data.');
    } finally {
      this.busy.set(false);
    }
  }
}
