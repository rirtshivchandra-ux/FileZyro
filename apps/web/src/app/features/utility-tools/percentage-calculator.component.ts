import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { calculatePercentage, type PercentageMode } from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent, parseNumber } from '../../shared/components/utility-shell.component';

interface ModeDef {
  id: PercentageMode;
  label: string;
  xLabel: string;
  yLabel: string;
}

@Component({
  selector: 'app-percentage-calculator',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="percentage-calculator">
      <div class="fs-panel p-4">
        <label class="fs-label" for="pc-mode">What do you want to calculate?</label>
        <select id="pc-mode" class="fs-select" [ngModel]="modeId()" (ngModelChange)="modeId.set($event)">
          @for (m of modes; track m.id) {
            <option [value]="m.id">{{ m.label }}</option>
          }
        </select>

        <div class="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label class="fs-label" for="pc-x">{{ mode().xLabel }}</label>
            <input id="pc-x" class="fs-input" type="text" inputmode="decimal" autocomplete="off"
              [ngModel]="x()" (ngModelChange)="x.set($event)" placeholder="e.g. 15" />
          </div>
          <div>
            <label class="fs-label" for="pc-y">{{ mode().yLabel }}</label>
            <input id="pc-y" class="fs-input" type="text" inputmode="decimal" autocomplete="off"
              [ngModel]="y()" (ngModelChange)="y.set($event)" placeholder="e.g. 200" />
          </div>
        </div>

        <div class="mt-5 rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface-subtle)] p-4" aria-live="polite">
          @if (error()) {
            <p class="text-[13px] text-[var(--fs-danger,#dc2626)]">{{ error() }}</p>
          } @else if (result(); as r) {
            <p class="text-[12px] text-[var(--fs-text-muted)]">Result</p>
            <p class="mt-1 break-all text-3xl font-semibold tabular-nums text-[var(--fs-text)]">{{ display() }}</p>
            <p class="mt-2 text-[12px] text-[var(--fs-text-muted)]">{{ r.explanation }}</p>
            <div class="mt-3"><app-copy-button [text]="display()" label="Copy result" /></div>
          } @else {
            <p class="text-[13px] text-[var(--fs-text-muted)]">Enter both numbers to see the answer instantly.</p>
          }
        </div>
      </div>
    </app-utility-shell>
  `,
})
export class PercentageCalculatorComponent {
  readonly modes: ModeDef[] = [
    { id: 'percent-of', label: 'What is X% of Y?', xLabel: 'Percentage (X %)', yLabel: 'Number (Y)' },
    { id: 'what-percent', label: 'X is what % of Y?', xLabel: 'Part (X)', yLabel: 'Whole (Y)' },
    { id: 'percent-change', label: '% change from X to Y', xLabel: 'Old value (X)', yLabel: 'New value (Y)' },
    { id: 'increase-by', label: 'Increase Y by X%', xLabel: 'Increase by (X %)', yLabel: 'Starting number (Y)' },
    { id: 'decrease-by', label: 'Decrease Y by X%', xLabel: 'Decrease by (X %)', yLabel: 'Starting number (Y)' },
    { id: 'find-total', label: 'X is Y% of what number?', xLabel: 'Known amount (X)', yLabel: 'Its percentage of the total (Y %)' },
  ];
  readonly modeId = signal<PercentageMode>('percent-of');
  readonly x = signal('');
  readonly y = signal('');
  readonly mode = computed(() => this.modes.find((m) => m.id === this.modeId()) ?? this.modes[0]);

  private readonly outcome = computed(() => {
    const x = parseNumber(this.x());
    const y = parseNumber(this.y());
    if (this.x().trim() !== '' && x === null) return { error: 'The first value is not a valid number.' } as const;
    if (this.y().trim() !== '' && y === null) return { error: 'The second value is not a valid number.' } as const;
    if (x === null || y === null) return null;
    try {
      return { result: calculatePercentage(this.modeId(), x, y) } as const;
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
  readonly display = computed(() => {
    const r = this.result();
    if (!r) return '';
    const text = r.value.toLocaleString('en-US', { maximumFractionDigits: 10 });
    return r.unit ? `${text}${r.unit}` : text;
  });
}
