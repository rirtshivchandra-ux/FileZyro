import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { dateDifference, parseIsoDate } from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent } from '../../shared/components/utility-shell.component';

@Component({
  selector: 'app-date-difference-calculator',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="date-difference-calculator">
      <div class="fs-panel p-4">
        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label class="fs-label" for="dd-a">Start date</label>
            <input id="dd-a" class="fs-input" type="date" max="9999-12-31" [ngModel]="a()" (ngModelChange)="a.set($event)" />
          </div>
          <div>
            <label class="fs-label" for="dd-b">End date</label>
            <input id="dd-b" class="fs-input" type="date" max="9999-12-31" [ngModel]="b()" (ngModelChange)="b.set($event)" />
          </div>
        </div>
        <label class="mt-3 flex items-center gap-2 text-[13px] text-[var(--fs-text)]">
          <input type="checkbox" [ngModel]="includeEnd()" (ngModelChange)="includeEnd.set($event)" />
          Include the end date in the count
        </label>

        <div class="mt-5 rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface-subtle)] p-4" aria-live="polite">
          @if (error()) {
            <p class="text-[13px] text-[var(--fs-danger,#dc2626)]">{{ error() }}</p>
          } @else if (result(); as r) {
            <p class="text-2xl font-semibold text-[var(--fs-text)] sm:text-3xl">{{ headline() }}</p>
            @if (r.reversed) { <p class="mt-1 text-[12px] text-[var(--fs-text-muted)]">The end date is before the start date, so the dates were swapped.</p> }
            <dl class="mt-4 grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
              <div><dt class="text-[var(--fs-text-muted)]">Total days</dt><dd class="font-semibold tabular-nums">{{ r.totalDays.toLocaleString('en-US') }}</dd></div>
              <div><dt class="text-[var(--fs-text-muted)]">Weeks + days</dt><dd class="font-semibold tabular-nums">{{ r.totalWeeks }} w {{ r.remainderDays }} d</dd></div>
              <div><dt class="text-[var(--fs-text-muted)]">Business days (Mon–Fri)</dt><dd class="font-semibold tabular-nums">{{ r.businessDays.toLocaleString('en-US') }}</dd></div>
              <div><dt class="text-[var(--fs-text-muted)]">Weekend days</dt><dd class="font-semibold tabular-nums">{{ r.weekendDays.toLocaleString('en-US') }}</dd></div>
            </dl>
            <p class="mt-3 text-[12px] text-[var(--fs-text-muted)]">Business days count Monday to Friday only; public holidays are not excluded.</p>
            <div class="mt-3"><app-copy-button [text]="headline() + ' (' + result()!.totalDays + ' days)'" label="Copy result" /></div>
          } @else {
            <p class="text-[13px] text-[var(--fs-text-muted)]">Choose two dates to see the difference.</p>
          }
        </div>
      </div>
    </app-utility-shell>
  `,
})
export class DateDifferenceCalculatorComponent {
  readonly a = signal('');
  readonly b = signal('');
  readonly includeEnd = signal(false);

  private readonly outcome = computed(() => {
    if (!this.a() || !this.b()) return null;
    const a = parseIsoDate(this.a());
    const b = parseIsoDate(this.b());
    if (!a || !b) return { error: 'Enter two valid dates.' } as const;
    return { result: dateDifference(a, b, this.includeEnd()) } as const;
  });
  readonly error = computed(() => { const o = this.outcome(); return o && 'error' in o ? o.error : ''; });
  readonly result = computed(() => { const o = this.outcome(); return o && 'result' in o ? o.result : null; });
  readonly headline = computed(() => {
    const r = this.result();
    if (!r) return '';
    const p = (n: number, u: string) => `${n} ${u}${n === 1 ? '' : 's'}`;
    return `${p(r.years, 'year')}, ${p(r.months, 'month')}, ${p(r.days, 'day')}`;
  });
}
