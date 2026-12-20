import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { calculateAge, parseIsoDate, type CalendarDate } from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent } from '../../shared/components/utility-shell.component';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function formatDate(d: CalendarDate): string {
  return `${d.day} ${MONTHS[d.month - 1]} ${d.year}`;
}

@Component({
  selector: 'app-age-calculator',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="age-calculator">
      <div class="fs-panel p-4">
        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label class="fs-label" for="age-dob">Date of birth</label>
            <input id="age-dob" class="fs-input" type="date" max="9999-12-31" [ngModel]="dob()" (ngModelChange)="dob.set($event)" />
          </div>
          <div>
            <label class="fs-label" for="age-at">Age at date <span class="font-normal text-[var(--fs-text-subtle)]">(blank = today)</span></label>
            <input id="age-at" class="fs-input" type="date" max="9999-12-31" [ngModel]="asOf()" (ngModelChange)="asOf.set($event)" />
          </div>
        </div>

        <div class="mt-5 rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface-subtle)] p-4" aria-live="polite">
          @if (error()) {
            <p class="text-[13px] text-[var(--fs-danger,#dc2626)]">{{ error() }}</p>
          } @else if (result(); as r) {
            <p class="text-[12px] text-[var(--fs-text-muted)]">Age</p>
            <p class="mt-1 text-2xl font-semibold text-[var(--fs-text)] sm:text-3xl">{{ headline() }}</p>
            <dl class="mt-4 grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
              <div><dt class="text-[var(--fs-text-muted)]">Total months</dt><dd class="font-semibold tabular-nums">{{ r.totalMonths.toLocaleString('en-US') }}</dd></div>
              <div><dt class="text-[var(--fs-text-muted)]">Total weeks</dt><dd class="font-semibold tabular-nums">{{ r.totalWeeks.toLocaleString('en-US') }}</dd></div>
              <div><dt class="text-[var(--fs-text-muted)]">Total days</dt><dd class="font-semibold tabular-nums">{{ r.totalDays.toLocaleString('en-US') }}</dd></div>
              <div><dt class="text-[var(--fs-text-muted)]">Total hours</dt><dd class="font-semibold tabular-nums">{{ r.totalHours.toLocaleString('en-US') }}</dd></div>
            </dl>
            <p class="mt-4 text-[13px] text-[var(--fs-text-muted)]">
              Born on a <strong class="text-[var(--fs-text)]">{{ r.birthWeekday }}</strong>.
              @if (r.daysUntilBirthday === 0) {
                <strong class="text-[var(--fs-text)]">Happy birthday!</strong>
              } @else {
                Next birthday: <strong class="text-[var(--fs-text)]">{{ nextBirthdayText() }}</strong>
                ({{ r.daysUntilBirthday }} {{ r.daysUntilBirthday === 1 ? 'day' : 'days' }} away).
              }
            </p>
            <div class="mt-3"><app-copy-button [text]="headline()" label="Copy age" /></div>
          } @else {
            <p class="text-[13px] text-[var(--fs-text-muted)]">Choose a date of birth to see the exact age.</p>
          }
        </div>
      </div>
    </app-utility-shell>
  `,
})
export class AgeCalculatorComponent {
  readonly dob = signal('');
  readonly asOf = signal('');

  private readonly outcome = computed(() => {
    const dobStr = this.dob();
    if (!dobStr) return null;
    const dob = parseIsoDate(dobStr);
    if (!dob) return { error: 'Enter a valid date of birth.' } as const;
    let asOf: CalendarDate | null;
    if (this.asOf()) {
      asOf = parseIsoDate(this.asOf());
      if (!asOf) return { error: 'Enter a valid "age at" date.' } as const;
    } else {
      const now = new Date();
      asOf = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
    }
    try {
      return { result: calculateAge(dob, asOf) } as const;
    } catch (e) {
      return { error: (e as Error).message } as const;
    }
  });
  readonly error = computed(() => {
    const o = this.outcome();
    return o && 'error' in o ? o.error : '';
  });
  readonly result = computed(() => {
    const o = this.outcome();
    return o && 'result' in o ? o.result : null;
  });
  readonly headline = computed(() => {
    const r = this.result();
    if (!r) return '';
    const p = (n: number, u: string) => `${n} ${u}${n === 1 ? '' : 's'}`;
    return `${p(r.years, 'year')}, ${p(r.months, 'month')}, ${p(r.days, 'day')}`;
  });
  readonly nextBirthdayText = computed(() => {
    const r = this.result();
    return r ? formatDate(r.nextBirthday) : '';
  });
}
