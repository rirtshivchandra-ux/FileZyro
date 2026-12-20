import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { gstAdd, gstRemove, type GstResult } from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent, parseNumber } from '../../shared/components/utility-shell.component';

type Mode = 'add' | 'remove';

@Component({
  selector: 'app-gst-calculator',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="gst-calculator">
      <div class="fs-panel p-4">
        <div class="flex flex-wrap gap-2" role="group" aria-label="GST calculation type">
          <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="mode() === 'add'" [class.fs-btn-secondary]="mode() !== 'add'" [attr.aria-pressed]="mode() === 'add'" (click)="mode.set('add')">Add GST (exclusive)</button>
          <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="mode() === 'remove'" [class.fs-btn-secondary]="mode() !== 'remove'" [attr.aria-pressed]="mode() === 'remove'" (click)="mode.set('remove')">Remove GST (inclusive)</button>
        </div>

        <div class="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label class="fs-label" for="gst-amount">{{ mode() === 'add' ? 'Amount before GST (₹)' : 'Amount including GST (₹)' }}</label>
            <input id="gst-amount" class="fs-input" type="text" inputmode="decimal" autocomplete="off" placeholder="e.g. 10,000" [ngModel]="amount()" (ngModelChange)="amount.set($event)" />
          </div>
          <div>
            <label class="fs-label" for="gst-rate">GST rate (%)</label>
            <input id="gst-rate" class="fs-input" type="text" inputmode="decimal" autocomplete="off" [ngModel]="rate()" (ngModelChange)="rate.set($event)" />
          </div>
        </div>
        <div class="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Common GST rates">
          @for (r of rates; track r) {
            <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" [class.fs-btn-secondary]="rate() === '' + r" (click)="rate.set('' + r)">{{ r }}%</button>
          }
        </div>
        <p class="mt-2 text-[12px] text-[var(--fs-text-muted)]">GST rates differ by product or service and are revised by the GST Council, so the rate is editable. Check the current notification or ask your accountant for the correct rate.</p>

        <div class="mt-5 rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface-subtle)] p-4" aria-live="polite">
          @if (error()) {
            <p class="text-[13px] text-[var(--fs-danger,#dc2626)]">{{ error() }}</p>
          } @else if (result(); as r) {
            <dl class="grid gap-3 sm:grid-cols-3">
              <div><dt class="text-[12px] text-[var(--fs-text-muted)]">Amount before GST</dt><dd class="text-xl font-semibold tabular-nums">{{ money(r.base) }}</dd></div>
              <div><dt class="text-[12px] text-[var(--fs-text-muted)]">GST ({{ rateText() }}%)</dt><dd class="text-xl font-semibold tabular-nums">{{ money(r.gst) }}</dd></div>
              <div><dt class="text-[12px] text-[var(--fs-text-muted)]">Total including GST</dt><dd class="text-xl font-semibold tabular-nums text-[var(--fs-primary)]">{{ money(r.total) }}</dd></div>
            </dl>
            <table class="mt-4 w-full text-left text-[13px]">
              <caption class="mb-1 text-left text-[12px] text-[var(--fs-text-muted)]">Tax split</caption>
              <tbody class="divide-y divide-[var(--fs-border)]">
                <tr><th scope="row" class="py-1.5 font-normal">CGST ({{ half() }}%) + SGST ({{ half() }}%), within the same state</th><td class="py-1.5 text-right tabular-nums">{{ money(r.cgst) }} + {{ money(r.sgst) }}</td></tr>
                <tr><th scope="row" class="py-1.5 font-normal">IGST ({{ rateText() }}%), between states</th><td class="py-1.5 text-right tabular-nums">{{ money(r.igst) }}</td></tr>
              </tbody>
            </table>
            <div class="mt-3"><app-copy-button [text]="summary()" label="Copy summary" /></div>
          } @else {
            <p class="text-[13px] text-[var(--fs-text-muted)]">Enter an amount to see the GST instantly.</p>
          }
        </div>
      </div>
    </app-utility-shell>
  `,
})
export class GstCalculatorComponent {
  readonly rates = [0, 3, 5, 12, 18, 28, 40];
  readonly mode = signal<Mode>('add');
  readonly amount = signal('');
  readonly rate = signal('18');

  private readonly outcome = computed<{ result: GstResult } | { error: string } | null>(() => {
    if (this.amount().trim() === '') return null;
    const a = parseNumber(this.amount());
    const r = parseNumber(this.rate());
    if (a === null) return { error: 'Enter a valid amount.' };
    if (r === null) return { error: 'Enter a valid GST rate.' };
    try {
      return { result: this.mode() === 'add' ? gstAdd(a, r) : gstRemove(a, r) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  });
  readonly error = computed(() => { const o = this.outcome(); return o && 'error' in o ? o.error : ''; });
  readonly result = computed(() => { const o = this.outcome(); return o && 'result' in o ? o.result : null; });
  readonly rateText = computed(() => String(parseNumber(this.rate()) ?? ''));
  readonly half = computed(() => String((parseNumber(this.rate()) ?? 0) / 2));
  readonly summary = computed(() => {
    const r = this.result();
    return r ? `Amount before GST: ${this.money(r.base)}\nGST (${this.rateText()}%): ${this.money(r.gst)}\nTotal: ${this.money(r.total)}\nCGST: ${this.money(r.cgst)} | SGST: ${this.money(r.sgst)} | IGST: ${this.money(r.igst)}` : '';
  });

  money(n: number): string {
    return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
}
