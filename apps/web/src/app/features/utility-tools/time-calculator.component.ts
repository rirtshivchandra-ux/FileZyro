import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  clockDifference, durationToSeconds, formatClock, formatDuration, parseClock, secondsToDuration, shiftClock,
} from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent, parseNumber } from '../../shared/components/utility-shell.component';

type Mode = 'durations' | 'clock' | 'between';
type Op = 'add' | 'subtract';

interface DurationInput { days: string; hours: string; minutes: string; seconds: string }
const emptyDuration = (): DurationInput => ({ days: '', hours: '', minutes: '', seconds: '' });

@Component({
  selector: 'app-time-calculator',
  standalone: true,
  imports: [FormsModule, NgTemplateOutlet, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="time-calculator">
      <div class="fs-panel p-4">
        <div class="flex flex-wrap gap-2" role="group" aria-label="Calculation type">
          @for (m of modes; track m.id) {
            <button type="button" class="fs-btn fs-btn-sm"
              [class.fs-btn-primary]="mode() === m.id" [class.fs-btn-secondary]="mode() !== m.id"
              [attr.aria-pressed]="mode() === m.id" (click)="mode.set(m.id)">{{ m.label }}</button>
          }
        </div>

        @switch (mode()) {
          @case ('durations') {
            <div class="mt-4 space-y-3">
              <ng-container *ngTemplateOutlet="durationFields; context: { $implicit: d1, label: 'First duration', id: 'd1' }" />
              <div>
                <label class="fs-label" for="tc-op">Operation</label>
                <select id="tc-op" class="fs-select max-w-[200px]" [ngModel]="op()" (ngModelChange)="op.set($event)">
                  <option value="add">Add (+)</option><option value="subtract">Subtract (−)</option>
                </select>
              </div>
              <ng-container *ngTemplateOutlet="durationFields; context: { $implicit: d2, label: 'Second duration', id: 'd2' }" />
            </div>
          }
          @case ('clock') {
            <div class="mt-4 space-y-3">
              <div>
                <label class="fs-label" for="tc-start">Start time</label>
                <input id="tc-start" class="fs-input max-w-[200px]" type="time" step="1" [ngModel]="start()" (ngModelChange)="start.set($event)" />
              </div>
              <div>
                <label class="fs-label" for="tc-op2">Operation</label>
                <select id="tc-op2" class="fs-select max-w-[200px]" [ngModel]="clockOp()" (ngModelChange)="clockOp.set($event)">
                  <option value="add">Add (+)</option><option value="subtract">Subtract (−)</option>
                </select>
              </div>
              <ng-container *ngTemplateOutlet="durationFields; context: { $implicit: d3, label: 'Duration', id: 'dc' }" />
            </div>
          }
          @case ('between') {
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label class="fs-label" for="tc-from">From</label>
                <input id="tc-from" class="fs-input" type="time" step="1" [ngModel]="start()" (ngModelChange)="start.set($event)" />
              </div>
              <div>
                <label class="fs-label" for="tc-to">To</label>
                <input id="tc-to" class="fs-input" type="time" step="1" [ngModel]="end()" (ngModelChange)="end.set($event)" />
              </div>
            </div>
          }
        }

        <div class="mt-5 rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface-subtle)] p-4" aria-live="polite">
          @if (error()) {
            <p class="text-[13px] text-[var(--fs-danger,#dc2626)]">{{ error() }}</p>
          } @else if (resultText()) {
            <p class="text-[12px] text-[var(--fs-text-muted)]">Result</p>
            <p class="mt-1 text-2xl font-semibold tabular-nums text-[var(--fs-text)] sm:text-3xl">{{ resultText() }}</p>
            @if (note()) { <p class="mt-1 text-[12px] text-[var(--fs-text-muted)]">{{ note() }}</p> }
            @if (decimalText()) { <p class="mt-1 text-[12px] text-[var(--fs-text-muted)]">{{ decimalText() }}</p> }
            <div class="mt-3"><app-copy-button [text]="resultText()" label="Copy result" /></div>
          } @else {
            <p class="text-[13px] text-[var(--fs-text-muted)]">Fill in the fields to see the result.</p>
          }
        </div>
      </div>

      <ng-template #durationFields let-d let-label="label" let-id="id">
        <fieldset>
          <legend class="fs-label">{{ label }}</legend>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
            @for (f of fields; track f.key) {
              <div>
                <label class="sr-only" [for]="id + '-' + f.key">{{ f.label }}</label>
                <div class="relative">
                  <input [id]="id + '-' + f.key" class="fs-input !pr-14" type="text" inputmode="numeric" autocomplete="off"
                    [ngModel]="d()[f.key]" (ngModelChange)="update(d, f.key, $event)" placeholder="0" />
                  <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-[var(--fs-text-subtle)]">{{ f.label }}</span>
                </div>
              </div>
            }
          </div>
        </fieldset>
      </ng-template>
    </app-utility-shell>
  `,
})
export class TimeCalculatorComponent {
  readonly modes: Array<{ id: Mode; label: string }> = [
    { id: 'durations', label: 'Add / subtract durations' },
    { id: 'clock', label: 'Clock time ± duration' },
    { id: 'between', label: 'Time between two times' },
  ];
  readonly fields = [
    { key: 'days', label: 'days' },
    { key: 'hours', label: 'hours' },
    { key: 'minutes', label: 'min' },
    { key: 'seconds', label: 'sec' },
  ] as const;

  readonly mode = signal<Mode>('durations');
  readonly op = signal<Op>('add');
  readonly clockOp = signal<Op>('add');
  readonly d1 = signal<DurationInput>(emptyDuration());
  readonly d2 = signal<DurationInput>(emptyDuration());
  readonly d3 = signal<DurationInput>(emptyDuration()); // clock-mode duration, independent of the durations calculator
  readonly start = signal('');
  readonly end = signal('');

  update(sig: ReturnType<typeof signal<DurationInput>>, key: keyof DurationInput, value: string): void {
    sig.update((d) => ({ ...d, [key]: value }));
  }

  private toSeconds(d: DurationInput): number | { error: string } {
    const vals: Record<string, number> = {};
    for (const f of this.fields) {
      const raw = d[f.key].trim();
      if (raw === '') { vals[f.key] = 0; continue; }
      const n = parseNumber(raw);
      if (n === null || n < 0 || !Number.isInteger(n)) return { error: `"${f.label}" must be a whole number, 0 or more.` };
      vals[f.key] = n;
    }
    return durationToSeconds({ days: vals['days'], hours: vals['hours'], minutes: vals['minutes'], seconds: vals['seconds'] });
  }

  private readonly outcome = computed<{ text: string; note?: string; totalSeconds?: number } | { error: string } | null>(() => {
    const sign = this.op() === 'add' ? 1 : -1;
    const clockSign = this.clockOp() === 'add' ? 1 : -1;
    switch (this.mode()) {
      case 'durations': {
        const a = this.toSeconds(this.d1());
        const b = this.toSeconds(this.d2());
        if (typeof a !== 'number') return a;
        if (typeof b !== 'number') return b;
        if (a === 0 && b === 0) return null;
        const total = a + sign * b;
        return { text: formatDuration(secondsToDuration(total)), totalSeconds: total };
      }
      case 'clock': {
        if (!this.start()) return null;
        const s = parseClock(this.start());
        if (s === null) return { error: 'Enter a valid start time.' };
        const dur = this.toSeconds(this.d3());
        if (typeof dur !== 'number') return dur;
        const { time, dayOffset } = shiftClock(s, clockSign * dur);
        const note = dayOffset === 0 ? 'Same day' : dayOffset > 0 ? `${dayOffset} day${dayOffset === 1 ? '' : 's'} later` : `${-dayOffset} day${dayOffset === -1 ? '' : 's'} earlier`;
        return { text: formatClock(time), note };
      }
      case 'between': {
        if (!this.start() || !this.end()) return null;
        const s = parseClock(this.start());
        const e = parseClock(this.end());
        if (s === null || e === null) return { error: 'Enter two valid times.' };
        const { seconds, nextDay } = clockDifference(s, e);
        return { text: formatDuration(secondsToDuration(seconds)), note: nextDay ? 'The end time is earlier, so it is treated as the next day.' : undefined, totalSeconds: seconds };
      }
    }
  });

  readonly error = computed(() => { const o = this.outcome(); return o && 'error' in o ? o.error : ''; });
  readonly resultText = computed(() => { const o = this.outcome(); return o && 'text' in o ? o.text : ''; });
  readonly note = computed(() => { const o = this.outcome(); return o && 'note' in o ? (o.note ?? '') : ''; });
  readonly decimalText = computed(() => {
    const o = this.outcome();
    if (!o || !('totalSeconds' in o) || o.totalSeconds === undefined) return '';
    const hrs = Math.round((o.totalSeconds / 3600) * 10000) / 10000;
    return `= ${hrs.toLocaleString('en-US')} hours (${Math.round(o.totalSeconds / 60 * 100) / 100} minutes)`;
  });
}
