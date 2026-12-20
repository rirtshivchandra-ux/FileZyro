import { Component, computed, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { ColumnConfig } from '@filesetu/processing-core';

const SHOWN = 500;

/** Select, rename and reorder columns. Used by JSON to Excel, Excel to JSON and JSON to Table. */
@Component({
  selector: 'app-column-config',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="flex flex-wrap items-center gap-2 pb-2">
      <h3 class="text-[12.5px] font-semibold text-[var(--fs-text)]">{{ title() }}</h3>
      <span class="text-[12px] text-[var(--fs-text-muted)]">{{ includedCount() }} of {{ config().length }} selected</span>
      <div class="ml-auto flex gap-1.5">
        <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" (click)="setAll(true)">All</button>
        <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" (click)="setAll(false)">None</button>
        <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" (click)="resetNames()">Reset names</button>
      </div>
    </div>
    @if (config().length === 0) {
      <p class="text-[12.5px] text-[var(--fs-text-muted)]">Columns appear here once there is data.</p>
    } @else {
      <ul class="max-h-64 divide-y divide-[var(--fs-border)] overflow-auto rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface)]" data-testid="column-config">
        @for (c of visible(); track c.key; let i = $index) {
          <li class="flex items-center gap-2 px-2 py-1.5">
            <input type="checkbox" class="h-4 w-4 shrink-0 accent-[var(--fs-primary)]" [checked]="c.include" (change)="toggle(i, $any($event.target).checked)" [attr.aria-label]="'Include column ' + c.key" />
            <input type="text" class="fs-input !h-8 min-w-0 flex-1 !text-[12.5px]" [value]="c.name" (input)="rename(i, $any($event.target).value)" [attr.aria-label]="'Name for column ' + c.key" [class.opacity-50]="!c.include" />
            <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm !px-2" [disabled]="i === 0" (click)="move(i, -1)" [attr.aria-label]="'Move ' + c.key + ' up'">↑</button>
            <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm !px-2" [disabled]="i === visible().length - 1" (click)="move(i, 1)" [attr.aria-label]="'Move ' + c.key + ' down'">↓</button>
          </li>
        }
      </ul>
      @if (config().length > shown) {
        <p class="mt-1 text-[12px] text-[var(--fs-text-muted)]">Showing the first {{ shown }} of {{ config().length }} columns. Use All or None to change the rest at once.</p>
      }
    }
  `,
})
export class ColumnConfigComponent {
  readonly config = model<ColumnConfig[]>([]);
  readonly title = input('Columns');
  readonly shown = SHOWN;
  readonly visible = computed(() => this.config().slice(0, SHOWN));
  readonly includedCount = computed(() => this.config().filter((c) => c.include).length);

  private patch(i: number, p: Partial<ColumnConfig>): void {
    this.config.update((list) => list.map((c, idx) => (idx === i ? { ...c, ...p } : c)));
  }

  toggle(i: number, include: boolean): void {
    this.patch(i, { include });
  }

  rename(i: number, name: string): void {
    this.patch(i, { name });
  }

  move(i: number, delta: number): void {
    this.config.update((list) => {
      const j = i + delta;
      if (j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  setAll(include: boolean): void {
    this.config.update((list) => list.map((c) => ({ ...c, include })));
  }

  resetNames(): void {
    this.config.update((list) => list.map((c) => ({ ...c, name: c.key })));
  }
}
