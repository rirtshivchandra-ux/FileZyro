import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { emiSchedule, emiSummary, round2, type EmiRow } from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent, downloadBlob, parseNumber } from '../../shared/components/utility-shell.component';

@Component({
  selector: 'app-emi-calculator',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="emi-calculator">
      <div class="grid gap-4 lg:grid-cols-5">
        <div class="fs-panel space-y-4 p-4 lg:col-span-2">
          <div>
            <label class="fs-label" for="emi-p">Loan amount (₹)</label>
            <input id="emi-p" class="fs-input" type="text" inputmode="decimal" autocomplete="off" [ngModel]="principal()" (ngModelChange)="principal.set($event)" />
          </div>
          <div>
            <label class="fs-label" for="emi-r">Interest rate (% per year)</label>
            <input id="emi-r" class="fs-input" type="text" inputmode="decimal" autocomplete="off" [ngModel]="rate()" (ngModelChange)="rate.set($event)" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="fs-label" for="emi-t">Tenure</label>
              <input id="emi-t" class="fs-input" type="text" inputmode="numeric" autocomplete="off" [ngModel]="tenure()" (ngModelChange)="tenure.set($event)" />
            </div>
            <div>
              <label class="fs-label" for="emi-u">Unit</label>
              <select id="emi-u" class="fs-select" [ngModel]="unit()" (ngModelChange)="unit.set($event)">
                <option value="years">Years</option><option value="months">Months</option>
              </select>
            </div>
          </div>
          <p class="text-[12px] text-[var(--fs-text-muted)]">Uses the standard reducing-balance formula with monthly compounding. Banks may differ slightly because of rounding, processing fees and the day-count they use.</p>
        </div>

        <div class="space-y-4 lg:col-span-3" aria-live="polite">
          @if (error()) {
            <div class="fs-panel p-4 text-[13px] text-[var(--fs-danger,#dc2626)]">{{ error() }}</div>
          } @else if (summary(); as s) {
            <div class="fs-panel p-4">
              <p class="text-[12px] text-[var(--fs-text-muted)]">Monthly EMI</p>
              <p class="text-3xl font-semibold tabular-nums text-[var(--fs-primary)]">{{ money(s.emi) }}</p>
              <dl class="mt-4 grid grid-cols-2 gap-3 text-[13px]">
                <div><dt class="text-[var(--fs-text-muted)]">Principal</dt><dd class="font-semibold tabular-nums">{{ money(principalValue()) }}</dd></div>
                <div><dt class="text-[var(--fs-text-muted)]">Total interest</dt><dd class="font-semibold tabular-nums">{{ money(s.totalInterest) }}</dd></div>
                <div><dt class="text-[var(--fs-text-muted)]">Total payment</dt><dd class="font-semibold tabular-nums">{{ money(s.totalPayment) }}</dd></div>
                <div><dt class="text-[var(--fs-text-muted)]">Interest share</dt><dd class="font-semibold tabular-nums">{{ s.interestSharePercent }}%</dd></div>
              </dl>
              <div class="mt-4 flex h-3 overflow-hidden rounded-full bg-[var(--fs-surface-subtle)]" role="img" [attr.aria-label]="'Principal ' + (100 - s.interestSharePercent) + '%, interest ' + s.interestSharePercent + '%'">
                <div class="bg-[var(--fs-primary)]" [style.width.%]="100 - s.interestSharePercent"></div>
                <div class="bg-amber-500" [style.width.%]="s.interestSharePercent"></div>
              </div>
              <div class="mt-1 flex justify-between text-[11px] text-[var(--fs-text-muted)]"><span>Principal</span><span>Interest</span></div>
              <div class="mt-4 flex flex-wrap gap-2">
                <app-copy-button [text]="copyText()" label="Copy summary" />
                <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" (click)="downloadCsv()">Download schedule (CSV)</button>
              </div>
            </div>

            <div class="fs-panel p-4">
              <div class="flex items-center justify-between">
                <h2 class="text-[13px] font-semibold text-[var(--fs-text)]">Amortisation schedule</h2>
                <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" (click)="showMonthly.set(!showMonthly())">{{ showMonthly() ? 'Show yearly' : 'Show monthly' }}</button>
              </div>
              <div class="mt-2 max-h-80 overflow-auto">
                <table class="w-full text-right text-[12.5px] tabular-nums">
                  <thead class="sticky top-0 bg-[var(--fs-surface)] text-[var(--fs-text-muted)]">
                    <tr><th scope="col" class="py-1.5 pr-2 text-left font-medium">{{ showMonthly() ? 'Month' : 'Year' }}</th><th scope="col" class="px-2 font-medium">Principal</th><th scope="col" class="px-2 font-medium">Interest</th><th scope="col" class="pl-2 font-medium">Balance</th></tr>
                  </thead>
                  <tbody class="divide-y divide-[var(--fs-border)]">
                    @for (r of tableRows(); track r.label) {
                      <tr><th scope="row" class="py-1.5 pr-2 text-left font-normal">{{ r.label }}</th><td class="px-2">{{ money(r.principal) }}</td><td class="px-2">{{ money(r.interest) }}</td><td class="pl-2">{{ money(r.balance) }}</td></tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          } @else {
            <div class="fs-panel p-4 text-[13px] text-[var(--fs-text-muted)]">Enter the loan amount, rate and tenure to see your EMI.</div>
          }
        </div>
      </div>
    </app-utility-shell>
  `,
})
export class EmiCalculatorComponent {
  readonly principal = signal('');
  readonly rate = signal('');
  readonly tenure = signal('');
  readonly unit = signal<'years' | 'months'>('years');
  readonly showMonthly = signal(false);

  readonly principalValue = computed(() => parseNumber(this.principal()) ?? 0);

  private readonly inputs = computed<{ p: number; r: number; n: number } | { error: string } | null>(() => {
    if (!this.principal().trim() || !this.rate().trim() || !this.tenure().trim()) return null;
    const p = parseNumber(this.principal());
    const r = parseNumber(this.rate());
    const t = parseNumber(this.tenure());
    if (p === null) return { error: 'Enter a valid loan amount.' };
    if (r === null) return { error: 'Enter a valid interest rate.' };
    if (t === null) return { error: 'Enter a valid tenure.' };
    const n = this.unit() === 'years' ? Math.round(t * 12) : t;
    return { p, r, n };
  });

  private readonly calc = computed<{ summary: ReturnType<typeof emiSummary>; schedule: EmiRow[] } | { error: string } | null>(() => {
    const i = this.inputs();
    if (!i) return null;
    if ('error' in i) return i;
    try {
      return { summary: emiSummary(i.p, i.r, i.n), schedule: emiSchedule(i.p, i.r, i.n) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  });
  readonly error = computed(() => { const o = this.calc(); return o && 'error' in o ? o.error : ''; });
  readonly summary = computed(() => { const o = this.calc(); return o && 'summary' in o ? o.summary : null; });
  private readonly schedule = computed(() => { const o = this.calc(); return o && 'schedule' in o ? o.schedule : []; });

  readonly tableRows = computed(() => {
    const rows = this.schedule();
    if (this.showMonthly()) return rows.map((r) => ({ label: String(r.month), principal: r.principal, interest: r.interest, balance: r.balance }));
    const years: Array<{ label: string; principal: number; interest: number; balance: number }> = [];
    for (let i = 0; i < rows.length; i += 12) {
      const chunk = rows.slice(i, i + 12);
      years.push({
        label: String(i / 12 + 1),
        principal: round2(chunk.reduce((t, r) => t + r.principal, 0)),
        interest: round2(chunk.reduce((t, r) => t + r.interest, 0)),
        balance: chunk[chunk.length - 1].balance,
      });
    }
    return years;
  });

  readonly copyText = computed(() => {
    const s = this.summary();
    return s ? `EMI: ${this.money(s.emi)} per month for ${s.months} months\nTotal interest: ${this.money(s.totalInterest)}\nTotal payment: ${this.money(s.totalPayment)}` : '';
  });

  money(n: number): string {
    return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  downloadCsv(): void {
    const lines = ['Month,EMI,Principal,Interest,Balance', ...this.schedule().map((r) => `${r.month},${r.emi},${r.principal},${r.interest},${r.balance}`)];
    downloadBlob(new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), 'filezyro-emi-schedule.csv');
  }
}
