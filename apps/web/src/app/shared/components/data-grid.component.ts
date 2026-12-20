import { ScrollingModule } from '@angular/cdk/scrolling';
import { Component, computed, inject, input, model, output, signal } from '@angular/core';
import { cellToText, getPath, type GridColumn } from '@filesetu/processing-core';
import { ToastService } from '../../core/services/toast.service';
import { copyToClipboard } from '../utils/clipboard';

export type GridValueFn = (row: any, col: GridColumn) => unknown;

const DEFAULT_WIDTH = 160;
const NUM_WIDTH = 56;
const CHECK_WIDTH = 40;

/**
 * Virtualized data grid: only the visible rows exist in the DOM, so hundreds of thousands of rows
 * scroll smoothly. Supports sorting, column resizing, row selection, per-column filters, copying
 * a cell (click, then Ctrl+C) and expanding or collapsing nested columns.
 */
@Component({
  selector: 'app-data-grid',
  standalone: true,
  imports: [ScrollingModule],
  template: `
    <div class="overflow-hidden rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface)] text-[12.5px]" role="grid" [attr.aria-rowcount]="rows().length + 1" [attr.aria-colcount]="columns().length" data-testid="data-grid">
      <div #headClip class="overflow-hidden border-b border-[var(--fs-border)] bg-[var(--fs-bg)]">
        <div class="flex" [style.width.px]="totalWidth()" role="row">
          <div class="shrink-0 px-2 py-2 text-right text-[var(--fs-text-subtle)]" [style.width.px]="numWidth" role="columnheader">#</div>
          @if (selectable()) {
            <div class="flex shrink-0 items-center justify-center" [style.width.px]="checkWidth" role="columnheader">
              <input type="checkbox" class="h-4 w-4 accent-[var(--fs-primary)]" [checked]="allSelected()" (change)="toggleAll($any($event.target).checked)" aria-label="Select all rows on this page" />
            </div>
          }
          @for (c of columns(); track c.id) {
            <div class="relative flex shrink-0 items-center gap-1 border-l border-[var(--fs-border)] px-2 py-2 font-semibold text-[var(--fs-text)]" [style.width.px]="width(c.id)" role="columnheader" [attr.aria-sort]="ariaSort(c.id)">
              @if (c.parentId) {
                <button type="button" class="shrink-0 rounded px-1 text-[var(--fs-text-muted)] hover:bg-[var(--fs-surface-subtle)]" (click)="toggleColumn.emit(c.parentId!)" [attr.aria-label]="'Collapse ' + c.label" title="Collapse back into the parent column">⊟</button>
              }
              @if (c.expandable) {
                <button type="button" class="shrink-0 rounded px-1 text-[var(--fs-primary)] hover:bg-[var(--fs-primary-muted)]" (click)="toggleColumn.emit(c.id)" [attr.aria-label]="'Expand ' + c.label" title="Expand nested values into columns" data-testid="expand-col">▸</button>
              }
              <button type="button" class="min-w-0 flex-1 truncate text-left" (click)="sortClick(c.id)" [title]="c.label" [attr.data-testid]="'sort-' + c.label">
                {{ c.label }}
                @if (sortId() === c.id) { <span aria-hidden="true">{{ sortDir() === 'asc' ? '▲' : '▼' }}</span> }
              </button>
              @if (resizable()) {
                <span class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-[var(--fs-primary)]" (pointerdown)="startResize($event, c.id)" role="separator" aria-orientation="vertical" [attr.aria-label]="'Resize ' + c.label"></span>
              }
            </div>
          }
        </div>
        @if (showFilters()) {
          <div class="flex border-t border-[var(--fs-border)]" [style.width.px]="totalWidth()" role="row">
            <div class="shrink-0" [style.width.px]="numWidth + (selectable() ? checkWidth : 0)"></div>
            @for (c of columns(); track c.id) {
              <div class="shrink-0 border-l border-[var(--fs-border)] p-1" [style.width.px]="width(c.id)">
                <input type="text" class="fs-input !h-7 !text-[12px]" placeholder="Filter" [attr.aria-label]="'Filter ' + c.label" [value]="filters()[c.id] || ''" (input)="filterChange.emit({ id: c.id, text: $any($event.target).value })" />
              </div>
            }
          </div>
        }
      </div>

      <cdk-virtual-scroll-viewport [itemSize]="rowHeight()" [style.height.px]="viewportHeight()" tabindex="0" (scroll)="headClip.scrollLeft = $any($event.target).scrollLeft" (keydown)="onKey($event)" aria-label="Table data">
        <div *cdkVirtualFor="let row of rows(); let i = index" class="flex border-b border-[var(--fs-border)] hover:bg-[var(--fs-surface-subtle)]" [class.bg-[var(--fs-primary-muted)]]="highlightRow() === i" [style.width.px]="totalWidth()" [style.height.px]="rowHeight()" role="row">
          <div class="shrink-0 px-2 text-right leading-[34px] text-[var(--fs-text-subtle)]" [style.width.px]="numWidth">{{ rowOffset() + i + 1 }}</div>
          @if (selectable()) {
            <div class="flex shrink-0 items-center justify-center" [style.width.px]="checkWidth">
              <input type="checkbox" class="h-4 w-4 accent-[var(--fs-primary)]" [checked]="selected().has(row)" (change)="toggleRow(row, $any($event.target).checked)" [attr.aria-label]="'Select row ' + (rowOffset() + i + 1)" />
            </div>
          }
          @for (c of columns(); track c.id) {
            <div class="shrink-0 cursor-cell truncate border-l border-[var(--fs-border)] px-2 leading-[34px]" [style.width.px]="width(c.id)" role="gridcell"
              [class.ring-2]="isActive(i, c.id)" [class.ring-inset]="isActive(i, c.id)" [class.ring-[var(--fs-primary)]]="isActive(i, c.id)"
              [title]="full(row, c)" (click)="activate(i, c, row)" (dblclick)="copyActive()">
              @let v = value(row, c);
              @if (v === null) { <span class="italic text-[var(--fs-text-subtle)]">null</span> }
              @else if (isNested(v)) { <span class="text-[var(--fs-text-muted)]">{{ summary(v) }}</span> }
              @else { {{ show(v) }} }
            </div>
          }
        </div>
      </cdk-virtual-scroll-viewport>
      @if (rows().length === 0) {
        <p class="px-3 py-6 text-center text-[var(--fs-text-muted)]">{{ emptyText() }}</p>
      }
    </div>
  `,
})
export class DataGridComponent {
  private readonly toast = inject(ToastService);

  readonly columns = input.required<GridColumn[]>();
  readonly rows = input.required<unknown[]>();
  readonly getValue = input<GridValueFn>((row, col) => getPath(row, col.path));
  readonly rowHeight = input(34);
  readonly height = input(420);
  readonly rowOffset = input(0);
  readonly selectable = input(false);
  readonly resizable = input(true);
  readonly showFilters = input(false);
  readonly sortId = input<string | null>(null);
  readonly sortDir = input<'asc' | 'desc'>('asc');
  readonly filters = input<Record<string, string>>({});
  readonly highlightRow = input<number | null>(null);
  readonly emptyText = input('No rows to show.');
  readonly selected = model<ReadonlySet<unknown>>(new Set());

  readonly sortChange = output<string>();
  readonly toggleColumn = output<string>();
  readonly filterChange = output<{ id: string; text: string }>();
  readonly cellActivated = output<{ row: unknown; column: GridColumn; text: string }>();

  readonly numWidth = NUM_WIDTH;
  readonly checkWidth = CHECK_WIDTH;
  private readonly widths = signal<Record<string, number>>({});
  private readonly active = signal<{ i: number; id: string; text: string } | null>(null);

  readonly viewportHeight = computed(() => Math.min(this.height(), Math.max(this.rows().length, 1) * this.rowHeight() + 2));
  readonly totalWidth = computed(() => NUM_WIDTH + (this.selectable() ? CHECK_WIDTH : 0) + this.columns().reduce((s, c) => s + this.width(c.id), 0));
  readonly allSelected = computed(() => this.rows().length > 0 && this.rows().every((r) => this.selected().has(r)));

  width(id: string): number {
    return this.widths()[id] ?? DEFAULT_WIDTH;
  }

  value(row: unknown, col: GridColumn): unknown {
    const v = this.getValue()(row, col);
    return v === undefined ? '' : v;
  }

  isNested(v: unknown): boolean {
    return v !== null && typeof v === 'object' && !(v instanceof Date);
  }

  summary(v: unknown): string {
    return Array.isArray(v) ? `[${v.length} item${v.length === 1 ? '' : 's'}]` : `{${Object.keys(v as object).length} key${Object.keys(v as object).length === 1 ? '' : 's'}}`;
  }

  show(v: unknown): string {
    return cellToText(v);
  }

  full(row: unknown, col: GridColumn): string {
    const v = this.getValue()(row, col);
    const t = cellToText(v);
    return t.length > 400 ? t.slice(0, 400) + '…' : t;
  }

  ariaSort(id: string): string | null {
    return this.sortId() === id ? (this.sortDir() === 'asc' ? 'ascending' : 'descending') : null;
  }

  sortClick(id: string): void {
    this.sortChange.emit(id);
  }

  isActive(i: number, id: string): boolean {
    const a = this.active();
    return !!a && a.i === i && a.id === id;
  }

  activate(i: number, col: GridColumn, row: unknown): void {
    const text = cellToText(this.getValue()(row, col));
    this.active.set({ i, id: col.id, text });
    this.cellActivated.emit({ row, column: col, text });
  }

  async copyActive(): Promise<void> {
    const a = this.active();
    if (!a) return;
    const ok = await copyToClipboard(a.text);
    this.toast.show(ok ? 'success' : 'error', ok ? 'Cell copied' : 'Could not copy', ok ? undefined : 'Your browser blocked clipboard access.');
  }

  onKey(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && this.active()) {
      e.preventDefault();
      void this.copyActive();
    }
  }

  toggleRow(row: unknown, on: boolean): void {
    const next = new Set(this.selected());
    if (on) next.add(row);
    else next.delete(row);
    this.selected.set(next);
  }

  toggleAll(on: boolean): void {
    const next = new Set(this.selected());
    for (const r of this.rows()) {
      if (on) next.add(r);
      else next.delete(r);
    }
    this.selected.set(next);
  }

  startResize(e: PointerEvent, id: string): void {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = this.width(id);
    const move = (ev: PointerEvent): void => this.widths.update((w) => ({ ...w, [id]: Math.max(60, Math.min(800, startW + ev.clientX - startX)) }));
    const up = (): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
}
