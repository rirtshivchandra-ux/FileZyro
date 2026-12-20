import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UNIT_CATEGORIES, convertUnit } from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent, parseNumber } from '../../shared/components/utility-shell.component';

@Component({
  selector: 'app-unit-converter',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="unit-converter">
      <div class="fs-panel p-4">
        <div class="flex flex-wrap gap-2" role="group" aria-label="Measurement type">
          @for (c of categories; track c.id) {
            <button type="button" class="fs-btn fs-btn-sm"
              [class.fs-btn-primary]="categoryId() === c.id" [class.fs-btn-secondary]="categoryId() !== c.id"
              [attr.aria-pressed]="categoryId() === c.id" (click)="selectCategory(c.id)">{{ c.label }}</button>
          }
        </div>

        <div class="mt-4 grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
          <div>
            <label class="fs-label" for="uc-value">Value</label>
            <input id="uc-value" class="fs-input" type="text" inputmode="decimal" autocomplete="off"
              [ngModel]="value()" (ngModelChange)="value.set($event)" placeholder="e.g. 10" />
            <label class="fs-label mt-3" for="uc-from">From</label>
            <select id="uc-from" class="fs-select" [ngModel]="from()" (ngModelChange)="from.set($event)">
              @for (u of category().units; track u.id) { <option [value]="u.id">{{ u.label }}</option> }
            </select>
          </div>
          <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm mx-auto" (click)="swap()" aria-label="Swap units" title="Swap units">⇄</button>
          <div>
            <label class="fs-label" for="uc-result">Result</label>
            <input id="uc-result" class="fs-input font-semibold" type="text" readonly [value]="resultText()" />
            <label class="fs-label mt-3" for="uc-to">To</label>
            <select id="uc-to" class="fs-select" [ngModel]="to()" (ngModelChange)="to.set($event)">
              @for (u of category().units; track u.id) { <option [value]="u.id">{{ u.label }}</option> }
            </select>
          </div>
        </div>

        <div class="mt-4 flex flex-wrap items-center gap-3" aria-live="polite">
          <app-copy-button [text]="resultText()" label="Copy result" />
          @if (error()) { <span class="text-[13px] text-[var(--fs-danger,#dc2626)]">{{ error() }}</span> }
        </div>

        @if (table().length) {
          <div class="mt-5 overflow-x-auto">
            <table class="w-full text-left text-[13px]">
              <caption class="mb-2 text-left text-[12px] text-[var(--fs-text-muted)]">{{ value() }} {{ fromLabel() }} in every {{ category().label.toLowerCase() }} unit</caption>
              <tbody class="divide-y divide-[var(--fs-border)]">
                @for (row of table(); track row.id) {
                  <tr><th scope="row" class="py-1.5 pr-4 font-normal text-[var(--fs-text-muted)]">{{ row.label }}</th><td class="py-1.5 tabular-nums">{{ row.text }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </app-utility-shell>
  `,
})
export class UnitConverterComponent {
  readonly categories = UNIT_CATEGORIES;
  readonly categoryId = signal('length');
  readonly value = signal('1');
  readonly from = signal('m');
  readonly to = signal('ft');
  readonly category = computed(() => this.categories.find((c) => c.id === this.categoryId()) ?? this.categories[0]);
  readonly fromLabel = computed(() => this.category().units.find((u) => u.id === this.from())?.label ?? '');

  private fmt(n: number): string {
    if (n !== 0 && (Math.abs(n) >= 1e15 || Math.abs(n) < 1e-9)) return n.toExponential(6);
    return n.toLocaleString('en-US', { maximumSignificantDigits: 12 });
  }

  private readonly outcome = computed(() => {
    const raw = this.value();
    if (raw.trim() === '') return null;
    const n = parseNumber(raw);
    if (n === null) return { error: 'Enter a valid number.' } as const;
    try {
      return { value: convertUnit(this.categoryId(), this.from(), this.to(), n) } as const;
    } catch (e) {
      return { error: (e as Error).message } as const;
    }
  });
  readonly error = computed(() => { const o = this.outcome(); return o && 'error' in o ? o.error : ''; });
  readonly resultText = computed(() => { const o = this.outcome(); return o && o.value !== undefined ? this.fmt(o.value) : ''; });
  readonly table = computed(() => {
    const n = parseNumber(this.value());
    if (n === null) return [];
    const cat = this.category();
    const rows: Array<{ id: string; label: string; text: string }> = [];
    for (const u of cat.units) {
      try { rows.push({ id: u.id, label: u.label, text: this.fmt(convertUnit(cat.id, this.from(), u.id, n)) }); } catch { return []; }
    }
    return rows;
  });

  selectCategory(id: string): void {
    const cat = this.categories.find((c) => c.id === id);
    if (!cat) return;
    this.categoryId.set(id);
    this.from.set(cat.units.find((u) => u.factor === 1)?.id ?? cat.units.at(0)?.id ?? '');
    this.to.set(cat.units.find((u) => u.id !== this.from())?.id ?? cat.units.at(0)?.id ?? '');
  }

  swap(): void {
    const f = this.from();
    this.from.set(this.to());
    this.to.set(f);
  }
}
