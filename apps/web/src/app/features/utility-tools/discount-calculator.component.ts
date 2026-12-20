import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { applyDiscount, applyFlatDiscount, discountPercentBetween, originalFromSale, type DiscountResult } from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent, parseNumber } from '../../shared/components/utility-shell.component';

type Mode = 'percent' | 'flat' | 'original' | 'find-percent';

@Component({
  selector: 'app-discount-calculator',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="discount-calculator">
      <div class="fs-panel p-4">
        <div class="flex flex-wrap gap-2" role="group" aria-label="Discount calculation type">
          @for (m of modes; track m.id) {
            <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="mode() === m.id" [class.fs-btn-secondary]="mode() !== m.id" [attr.aria-pressed]="mode() === m.id" (click)="mode.set(m.id)">{{ m.label }}</button>
          }
        </div>

        <div class="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label class="fs-label" for="dc-a">{{ labels().a }}</label>
            <input id="dc-a" class="fs-input" type="text" inputmode="decimal" autocomplete="off" [ngModel]="a()" (ngModelChange)="a.set($event)" />
          </div>
          <div>
            <label class="fs-label" for="dc-b">{{ labels().b }}</label>
            <input id="dc-b" class="fs-input" type="text" inputmode="decimal" autocomplete="off" [ngModel]="b()" (ngModelChange)="b.set($event)" />
          </div>
          @if (mode() === 'percent') {
            <div>
              <label class="fs-label" for="dc-c">Extra discount (%) <span class="font-normal text-[var(--fs-text-subtle)]">optional, applied after the first</span></label>
              <input id="dc-c" class="fs-input" type="text" inputmode="decimal" autocomplete="off" [ngModel]="c()" (ngModelChange)="c.set($event)" />
            </div>
          }
          @if (mode() === 'percent' || mode() === 'flat') {
            <div>
              <label class="fs-label" for="dc-tax">Tax / GST on the discounted price (%) <span class="font-normal text-[var(--fs-text-subtle)]">optional</span></label>
              <input id="dc-tax" class="fs-input" type="text" inputmode="decimal" autocomplete="off" [ngModel]="tax()" (ngModelChange)="tax.set($event)" />
            </div>
          }
        </div>

        <div class="mt-5 rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface-subtle)] p-4" aria-live="polite">
          @if (error()) {
            <p class="text-[13px] text-[var(--fs-danger,#dc2626)]">{{ error() }}</p>
          } @else if (single(); as s) {
            <p class="text-[12px] text-[var(--fs-text-muted)]">{{ s.label }}</p>
            <p class="text-3xl font-semibold tabular-nums text-[var(--fs-primary)]">{{ s.value }}</p>
            <div class="mt-3"><app-copy-button [text]="s.value" label="Copy result" /></div>
          } @else if (result(); as r) {
            <p class="text-[12px] text-[var(--fs-text-muted)]">You pay</p>
            <p class="text-3xl font-semibold tabular-nums text-[var(--fs-primary)]">{{ money(r.finalPrice) }}</p>
            <dl class="mt-4 grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
              <div><dt class="text-[var(--fs-text-muted)]">Original price</dt><dd class="font-semibold tabular-nums">{{ money(r.original) }}</dd></div>
              <div><dt class="text-[var(--fs-text-muted)]">You save</dt><dd class="font-semibold tabular-nums">{{ money(r.totalSavings) }}</dd></div>
              <div><dt class="text-[var(--fs-text-muted)]">Effective discount</dt><dd class="font-semibold tabular-nums">{{ r.effectiveDiscountPercent }}%</dd></div>
              <div><dt class="text-[var(--fs-text-muted)]">Price after discount</dt><dd class="font-semibold tabular-nums">{{ money(r.priceAfterDiscount) }}</dd></div>
            </dl>
            @if (r.tax > 0) { <p class="mt-2 text-[12px] text-[var(--fs-text-muted)]">Includes {{ money(r.tax) }} tax on the discounted price.</p> }
            <div class="mt-3"><app-copy-button [text]="summary()" label="Copy summary" /></div>
          } @else {
            <p class="text-[13px] text-[var(--fs-text-muted)]">Fill in the fields to see the result.</p>
          }
        </div>
      </div>
    </app-utility-shell>
  `,
})
export class DiscountCalculatorComponent {
  readonly modes: Array<{ id: Mode; label: string }> = [
    { id: 'percent', label: '% off' },
    { id: 'flat', label: 'Flat amount off' },
    { id: 'original', label: 'Find original price' },
    { id: 'find-percent', label: 'Find % discount' },
  ];
  readonly mode = signal<Mode>('percent');
  readonly a = signal('');
  readonly b = signal('');
  readonly c = signal('');
  readonly tax = signal('');

  readonly labels = computed(() => {
    switch (this.mode()) {
      case 'percent': return { a: 'Original price (₹)', b: 'Discount (%)' };
      case 'flat': return { a: 'Original price (₹)', b: 'Amount off (₹)' };
      case 'original': return { a: 'Sale price you paid (₹)', b: 'Discount that was given (%)' };
      case 'find-percent': return { a: 'Original price (₹)', b: 'Sale price (₹)' };
    }
  });

  private readonly outcome = computed<{ result: DiscountResult } | { single: { label: string; value: string } } | { error: string } | null>(() => {
    if (this.a().trim() === '' || this.b().trim() === '') return null;
    const a = parseNumber(this.a());
    const b = parseNumber(this.b());
    if (a === null || b === null) return { error: 'Enter valid numbers.' };
    const opt = (s: string) => (s.trim() === '' ? 0 : parseNumber(s));
    const c = opt(this.c());
    const tax = opt(this.tax());
    if (c === null || tax === null) return { error: 'Enter valid numbers.' };
    try {
      switch (this.mode()) {
        case 'percent': return { result: applyDiscount(a, b, c, tax) };
        case 'flat': return { result: applyFlatDiscount(a, b, tax) };
        case 'original': return { single: { label: 'Original price', value: this.money(originalFromSale(a, b)) } };
        case 'find-percent': return { single: { label: 'Discount', value: `${discountPercentBetween(a, b)}%` } };
      }
    } catch (e) {
      return { error: (e as Error).message };
    }
  });
  readonly error = computed(() => { const o = this.outcome(); return o && 'error' in o ? o.error : ''; });
  readonly result = computed(() => { const o = this.outcome(); return o && 'result' in o ? o.result : null; });
  readonly single = computed(() => { const o = this.outcome(); return o && 'single' in o ? o.single : null; });
  readonly summary = computed(() => {
    const r = this.result();
    return r ? `Original: ${this.money(r.original)}\nYou save: ${this.money(r.totalSavings)} (${r.effectiveDiscountPercent}%)\nYou pay: ${this.money(r.finalPrice)}` : '';
  });

  money(n: number): string {
    return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
}
