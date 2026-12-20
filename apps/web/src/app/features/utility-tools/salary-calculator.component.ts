import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { convertPay, salaryBreakdown, type PayPeriod, type SalaryResult } from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent, parseNumber } from '../../shared/components/utility-shell.component';

@Component({
  selector: 'app-salary-calculator',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="salary-calculator">
      <div class="mb-3 flex flex-wrap gap-2" role="group" aria-label="Calculator type">
        <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="tab() === 'takehome'" [class.fs-btn-secondary]="tab() !== 'takehome'" [attr.aria-pressed]="tab() === 'takehome'" (click)="tab.set('takehome')">Gross to take-home</button>
        <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="tab() === 'convert'" [class.fs-btn-secondary]="tab() !== 'convert'" [attr.aria-pressed]="tab() === 'convert'" (click)="tab.set('convert')">Pay period converter</button>
      </div>

      @if (tab() === 'takehome') {
        <div class="grid gap-4 lg:grid-cols-5">
          <div class="fs-panel space-y-3 p-4 lg:col-span-3">
            <div class="grid gap-3 sm:grid-cols-2">
              @for (f of takeHomeFields; track f.id) {
                <div>
                  <label class="fs-label" [for]="'sal-' + f.id">{{ f.label }}</label>
                  <input [id]="'sal-' + f.id" class="fs-input" type="text" inputmode="decimal" autocomplete="off" [placeholder]="f.placeholder"
                    [ngModel]="values()[f.id]" (ngModelChange)="setValue(f.id, $event)" />
                </div>
              }
            </div>
            <div class="flex flex-wrap items-center gap-2 text-[13px]">
              <input id="sal-capon" type="checkbox" [ngModel]="capPf()" (ngModelChange)="capPf.set($event)" />
              <label for="sal-capon">Limit PF wage to a monthly ceiling of ₹</label>
              <input class="fs-input !h-8 !w-24" type="text" inputmode="numeric" aria-label="PF wage ceiling" [ngModel]="values()['pfCap']" (ngModelChange)="setValue('pfCap', $event)" />
            </div>
            <p class="text-[12px] text-[var(--fs-text-muted)]">Income tax depends on your regime, age, deductions and the current Finance Act, so it is not calculated here. Enter the monthly TDS from your payslip or tax calculation, and check PF and professional-tax rules for your employer and state.</p>
          </div>

          <div class="fs-panel p-4 lg:col-span-2" aria-live="polite">
            @if (takeHomeError()) {
              <p class="text-[13px] text-[var(--fs-danger,#dc2626)]">{{ takeHomeError() }}</p>
            } @else if (takeHome(); as r) {
              <p class="text-[12px] text-[var(--fs-text-muted)]">Monthly take-home</p>
              <p class="text-3xl font-semibold tabular-nums text-[var(--fs-primary)]">{{ money(r.netMonthly) }}</p>
              <dl class="mt-4 space-y-2 text-[13px]">
                <div class="flex justify-between"><dt class="text-[var(--fs-text-muted)]">Gross (monthly)</dt><dd class="tabular-nums">{{ money(grossValue()) }}</dd></div>
                <div class="flex justify-between"><dt class="text-[var(--fs-text-muted)]">Basic</dt><dd class="tabular-nums">{{ money(r.basic) }}</dd></div>
                <div class="flex justify-between"><dt class="text-[var(--fs-text-muted)]">Employee PF</dt><dd class="tabular-nums">− {{ money(r.pf) }}</dd></div>
                <div class="flex justify-between"><dt class="text-[var(--fs-text-muted)]">Total deductions</dt><dd class="tabular-nums">− {{ money(r.totalDeductions) }}</dd></div>
                <div class="flex justify-between border-t border-[var(--fs-border)] pt-2"><dt class="text-[var(--fs-text-muted)]">Take-home (yearly)</dt><dd class="tabular-nums">{{ money(r.netAnnual) }}</dd></div>
                <div class="flex justify-between"><dt class="text-[var(--fs-text-muted)]">Take-home share of gross</dt><dd class="tabular-nums">{{ r.takeHomePercent }}%</dd></div>
              </dl>
              <div class="mt-3"><app-copy-button [text]="summary()" label="Copy summary" /></div>
            } @else {
              <p class="text-[13px] text-[var(--fs-text-muted)]">Enter your monthly gross salary to see the take-home pay.</p>
            }
          </div>
        </div>
      } @else {
        <div class="fs-panel p-4">
          <div class="grid gap-3 sm:grid-cols-2">
            <div><label class="fs-label" for="pay-amount">Amount (₹)</label>
              <input id="pay-amount" class="fs-input" type="text" inputmode="decimal" autocomplete="off" [ngModel]="payAmount()" (ngModelChange)="payAmount.set($event)" /></div>
            <div><label class="fs-label" for="pay-period">Per</label>
              <select id="pay-period" class="fs-select" [ngModel]="payPeriod()" (ngModelChange)="payPeriod.set($event)">
                @for (p of periods; track p.id) { <option [value]="p.id">{{ p.label }}</option> }
              </select></div>
            <div><label class="fs-label" for="pay-hpd">Hours per day</label>
              <input id="pay-hpd" class="fs-input" type="text" inputmode="decimal" [ngModel]="hoursPerDay()" (ngModelChange)="hoursPerDay.set($event)" /></div>
            <div><label class="fs-label" for="pay-dpw">Days per week</label>
              <input id="pay-dpw" class="fs-input" type="text" inputmode="decimal" [ngModel]="daysPerWeek()" (ngModelChange)="daysPerWeek.set($event)" /></div>
            <div><label class="fs-label" for="pay-wpy">Weeks per year</label>
              <input id="pay-wpy" class="fs-input" type="text" inputmode="decimal" [ngModel]="weeksPerYear()" (ngModelChange)="weeksPerYear.set($event)" /></div>
          </div>
          <div class="mt-5 rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface-subtle)] p-4" aria-live="polite">
            @if (payError()) {
              <p class="text-[13px] text-[var(--fs-danger,#dc2626)]">{{ payError() }}</p>
            } @else if (payResult(); as r) {
              <dl class="grid grid-cols-2 gap-3 sm:grid-cols-5">
                @for (p of periods; track p.id) {
                  <div><dt class="text-[12px] text-[var(--fs-text-muted)]">Per {{ p.id }}</dt><dd class="text-lg font-semibold tabular-nums">{{ money(r[p.id]) }}</dd></div>
                }
              </dl>
            } @else {
              <p class="text-[13px] text-[var(--fs-text-muted)]">Enter an amount to convert it between hourly, daily, weekly, monthly and yearly pay.</p>
            }
          </div>
        </div>
      }
    </app-utility-shell>
  `,
})
export class SalaryCalculatorComponent {
  readonly tab = signal<'takehome' | 'convert'>('takehome');
  readonly takeHomeFields = [
    { id: 'gross', label: 'Monthly gross salary (₹)', placeholder: 'e.g. 60,000' },
    { id: 'basic', label: 'Basic as % of gross', placeholder: '' },
    { id: 'pf', label: 'Employee PF (% of basic)', placeholder: '' },
    { id: 'pt', label: 'Professional tax (₹ / month)', placeholder: '' },
    { id: 'tax', label: 'Income tax / TDS (₹ / month)', placeholder: '' },
    { id: 'other', label: 'Other deductions (₹ / month)', placeholder: '' },
  ] as const;
  readonly values = signal<Record<string, string>>({ gross: '', basic: '40', pf: '12', pt: '200', tax: '0', other: '0', pfCap: '15000' });
  readonly capPf = signal(true);

  setValue(id: string, v: string): void {
    this.values.update((cur) => ({ ...cur, [id]: v }));
  }

  readonly grossValue = computed(() => parseNumber(this.values()['gross']) ?? 0);

  private readonly takeHomeOutcome = computed<{ result: SalaryResult } | { error: string } | null>(() => {
    const v = this.values();
    if ((v['gross'] ?? '').trim() === '') return null;
    const n = (k: string) => ((v[k] ?? '').trim() === '' ? 0 : parseNumber(v[k]));
    const p = { gross: parseNumber(v['gross']), basic: n('basic'), pf: n('pf'), pt: n('pt'), tax: n('tax'), other: n('other'), cap: n('pfCap') };
    if (p.gross === null || p.basic === null || p.pf === null || p.pt === null || p.tax === null || p.other === null || p.cap === null) {
      return { error: 'One of the numbers is not valid. Use digits only.' };
    }
    try {
      return {
        result: salaryBreakdown({
          monthlyGross: p.gross, basicPercent: p.basic, pfPercent: p.pf, capPfWage: this.capPf(), pfWageCap: p.cap,
          professionalTax: p.pt, incomeTax: p.tax, otherDeductions: p.other,
        }),
      };
    } catch (e) {
      return { error: (e as Error).message };
    }
  });
  readonly takeHomeError = computed(() => { const o = this.takeHomeOutcome(); return o && 'error' in o ? o.error : ''; });
  readonly takeHome = computed(() => { const o = this.takeHomeOutcome(); return o && 'result' in o ? o.result : null; });
  readonly summary = computed(() => {
    const r = this.takeHome();
    return r ? `Gross: ${this.money(this.grossValue())} / month\nDeductions: ${this.money(r.totalDeductions)}\nTake-home: ${this.money(r.netMonthly)} / month (${this.money(r.netAnnual)} / year)` : '';
  });

  readonly periods: Array<{ id: PayPeriod; label: string }> = [
    { id: 'hour', label: 'Hour' }, { id: 'day', label: 'Day' }, { id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'year', label: 'Year' },
  ];
  readonly payAmount = signal('');
  readonly payPeriod = signal<PayPeriod>('month');
  readonly hoursPerDay = signal('8');
  readonly daysPerWeek = signal('5');
  readonly weeksPerYear = signal('52');

  private readonly payOutcome = computed<{ result: Record<PayPeriod, number> } | { error: string } | null>(() => {
    if (this.payAmount().trim() === '') return null;
    const a = parseNumber(this.payAmount());
    const h = parseNumber(this.hoursPerDay());
    const d = parseNumber(this.daysPerWeek());
    const w = parseNumber(this.weeksPerYear());
    if (a === null || h === null || d === null || w === null) return { error: 'Enter valid numbers.' };
    try {
      return { result: convertPay(a, this.payPeriod(), { hoursPerDay: h, daysPerWeek: d, weeksPerYear: w }) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  });
  readonly payError = computed(() => { const o = this.payOutcome(); return o && 'error' in o ? o.error : ''; });
  readonly payResult = computed(() => { const o = this.payOutcome(); return o && 'result' in o ? o.result : null; });

  money(n: number): string {
    return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
}
