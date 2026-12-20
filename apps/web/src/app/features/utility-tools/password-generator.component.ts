import { Component, afterNextRender, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, estimatePasswordStrength, generatePassword, type PasswordOptions,
} from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent } from '../../shared/components/utility-shell.component';

@Component({
  selector: 'app-password-generator',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="password-generator">
      <div class="fs-panel p-4">
        <label class="fs-label" for="pw-out">Generated password</label>
        <div class="flex flex-col gap-2 sm:flex-row">
          <input id="pw-out" class="fs-input flex-1 font-mono text-[15px]" type="text" readonly spellcheck="false" autocomplete="off"
            [value]="firstPassword()" placeholder="Generating…" />
          <div class="flex gap-2">
            <app-copy-button [text]="firstPassword()" label="Copy" />
            <button type="button" class="fs-btn fs-btn-primary fs-btn-sm" (click)="generate()">Generate new</button>
          </div>
        </div>

        <div class="mt-3" aria-live="polite">
          <div class="flex items-center justify-between text-[12px] text-[var(--fs-text-muted)]">
            <span>Strength: <strong class="text-[var(--fs-text)]">{{ strength().label }}</strong></span>
            <span class="tabular-nums">≈ {{ strength().entropyBits }} bits of entropy</span>
          </div>
          <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--fs-surface-subtle)]">
            <div class="h-full rounded-full transition-all" [style.width.%]="strength().score * 25" [style.background-color]="barColor()"></div>
          </div>
        </div>

        <div class="mt-5">
          <label class="fs-label" for="pw-len">Length: <strong class="tabular-nums">{{ length() }}</strong></label>
          <div class="flex items-center gap-3">
            <input id="pw-len" class="w-full" type="range" [min]="min" [max]="max" [ngModel]="length()" (ngModelChange)="setLength($event)" />
            <input class="fs-input !w-20 text-center" type="number" [min]="min" [max]="max" aria-label="Password length"
              [ngModel]="length()" (ngModelChange)="setLength($event)" />
          </div>
        </div>

        <fieldset class="mt-4 grid grid-cols-2 gap-2 text-[13px] sm:grid-cols-3">
          <legend class="fs-label">Include</legend>
          <label class="flex items-center gap-2"><input type="checkbox" [ngModel]="lowercase()" (ngModelChange)="toggle('lowercase', $event)" /> Lowercase (a–z)</label>
          <label class="flex items-center gap-2"><input type="checkbox" [ngModel]="uppercase()" (ngModelChange)="toggle('uppercase', $event)" /> Uppercase (A–Z)</label>
          <label class="flex items-center gap-2"><input type="checkbox" [ngModel]="numbers()" (ngModelChange)="toggle('numbers', $event)" /> Numbers (0–9)</label>
          <label class="flex items-center gap-2"><input type="checkbox" [ngModel]="symbols()" (ngModelChange)="toggle('symbols', $event)" /> Symbols (!&#64;#…)</label>
          <label class="flex items-center gap-2 sm:col-span-2"><input type="checkbox" [ngModel]="excludeAmbiguous()" (ngModelChange)="excludeAmbiguous.set($event); generate()" /> Avoid look-alike characters (I l 1 O 0 o)</label>
        </fieldset>
        @if (error()) { <p class="mt-3 text-[13px] text-[var(--fs-danger,#dc2626)]">{{ error() }}</p> }

        <div class="mt-5 flex flex-wrap items-center gap-2">
          <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" (click)="generateMany()">Generate 10 passwords</button>
        </div>
        @if (passwords().length > 1) {
          <ul class="mt-3 divide-y divide-[var(--fs-border)] rounded-[8px] border border-[var(--fs-border)] font-mono text-[13px]">
            @for (p of passwords(); track $index) {
              <li class="flex items-center justify-between gap-2 px-3 py-2"><span class="break-all">{{ p }}</span><app-copy-button [text]="p" label="Copy" /></li>
            }
          </ul>
        }
        <p class="mt-4 text-[12px] text-[var(--fs-text-muted)]">
          Passwords are created locally with your browser's cryptographically secure random number generator (<code>crypto.getRandomValues</code>). They are never sent to a server, logged or stored.
        </p>
      </div>
    </app-utility-shell>
  `,
})
export class PasswordGeneratorComponent {
  readonly min = PASSWORD_MIN_LENGTH;
  readonly max = PASSWORD_MAX_LENGTH;
  readonly length = signal(16);
  readonly lowercase = signal(true);
  readonly uppercase = signal(true);
  readonly numbers = signal(true);
  readonly symbols = signal(true);
  readonly excludeAmbiguous = signal(false);
  readonly passwords = signal<string[]>([]);
  readonly error = signal('');
  readonly firstPassword = computed(() => this.passwords().at(0) ?? '');

  readonly options = computed<PasswordOptions>(() => ({
    length: this.length(), lowercase: this.lowercase(), uppercase: this.uppercase(),
    numbers: this.numbers(), symbols: this.symbols(), excludeAmbiguous: this.excludeAmbiguous(),
  }));
  readonly strength = computed(() => estimatePasswordStrength(this.options()));
  readonly barColor = computed(() => ['#dc2626', '#f59e0b', '#16a34a', '#15803d'][this.strength().score - 1]);

  constructor() {
    // Generated only in the browser: a password produced during prerendering would be baked into the static HTML.
    afterNextRender(() => this.generate());
  }

  setLength(v: number | string): void {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return;
    this.length.set(Math.min(this.max, Math.max(this.min, n)));
    this.generate();
  }

  toggle(key: 'lowercase' | 'uppercase' | 'numbers' | 'symbols', value: boolean): void {
    this[key].set(value);
    this.generate();
  }

  generate(): void {
    try {
      this.passwords.set([generatePassword(this.options())]);
      this.error.set('');
    } catch (e) {
      this.passwords.set([]);
      this.error.set((e as Error).message);
    }
  }

  generateMany(): void {
    try {
      this.passwords.set(Array.from({ length: 10 }, () => generatePassword(this.options())));
      this.error.set('');
    } catch (e) {
      this.passwords.set([]);
      this.error.set((e as Error).message);
    }
  }
}
