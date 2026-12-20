import { Component, afterNextRender, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { convertCurrency, parseRatesResponse, type RatesSnapshot } from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent, parseNumber } from '../../shared/components/utility-shell.component';

const PRIMARY_URL = 'https://api.frankfurter.dev/v1/latest?base=EUR';
const FALLBACK_URL = 'https://api.frankfurter.dev/v2/rates?base=EUR';
/** Fiat currencies kept when the (larger) v2 endpoint is the fallback; excludes crypto tokens. */
const FIAT = new Set('AUD BGN BRL CAD CHF CNY CZK DKK EUR GBP HKD HUF IDR ILS INR ISK JPY KRW MXN MYR NOK NZD PHP PLN RON SEK SGD THB TRY USD ZAR AED SAR QAR KWD BHD OMR LKR PKR BDT NPR EGP'.split(' '));
const POPULAR = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'JPY', 'AUD', 'CAD', 'SGD', 'CHF', 'CNY'];
const CACHE_KEY = 'filezyro-fx-rates-v1';
const CACHE_MS = 60 * 60 * 1000;

@Component({
  selector: 'app-currency-converter',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="currency-converter" note="Only the exchange-rate request leaves your device (to api.frankfurter.dev). The amounts you type are never sent anywhere.">
      <div class="fs-panel p-4">
        @if (loading()) {
          <p class="text-[13px] text-[var(--fs-text-muted)]" role="status">Loading the latest exchange rates…</p>
        } @else if (loadError()) {
          <div role="alert" class="space-y-2">
            <p class="text-[13px] text-[var(--fs-danger,#dc2626)]">{{ loadError() }}</p>
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" (click)="load(true)">Try again</button>
          </div>
        } @else if (snapshot(); as snap) {
          <div class="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto_1fr]">
            <div>
              <label class="fs-label" for="fx-amount">Amount</label>
              <input id="fx-amount" class="fs-input" type="text" inputmode="decimal" autocomplete="off" [ngModel]="amount()" (ngModelChange)="amount.set($event)" />
            </div>
            <div>
              <label class="fs-label" for="fx-from">From</label>
              <select id="fx-from" class="fs-select" [ngModel]="from()" (ngModelChange)="from.set($event)">
                @for (c of codes(); track c) { <option [value]="c">{{ c }} – {{ name(c) }}</option> }
              </select>
            </div>
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm mx-auto" (click)="swap()" aria-label="Swap currencies" title="Swap currencies">⇄</button>
            <div>
              <label class="fs-label" for="fx-to">To</label>
              <select id="fx-to" class="fs-select" [ngModel]="to()" (ngModelChange)="to.set($event)">
                @for (c of codes(); track c) { <option [value]="c">{{ c }} – {{ name(c) }}</option> }
              </select>
            </div>
          </div>

          <div class="mt-5 rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface-subtle)] p-4" aria-live="polite">
            @if (error()) {
              <p class="text-[13px] text-[var(--fs-danger,#dc2626)]">{{ error() }}</p>
            } @else if (resultText()) {
              <p class="text-[13px] text-[var(--fs-text-muted)]">{{ amountText() }} {{ from() }} =</p>
              <p class="text-3xl font-semibold tabular-nums text-[var(--fs-primary)]" data-testid="fx-result">{{ resultText() }} {{ to() }}</p>
              <p class="mt-1 text-[12px] text-[var(--fs-text-muted)]">1 {{ from() }} = {{ unitRate() }} {{ to() }}</p>
              <div class="mt-3"><app-copy-button [text]="resultText()" label="Copy result" /></div>
            } @else {
              <p class="text-[13px] text-[var(--fs-text-muted)]">Enter an amount to convert.</p>
            }
          </div>
          <p class="mt-3 text-[12px] text-[var(--fs-text-muted)]">
            Rates dated <strong>{{ snap.date }}</strong>, European Central Bank reference rates published via Frankfurter. They are updated once per working day and are indicative only; banks and card networks apply their own rates and fees.
          </p>
        }
      </div>
    </app-utility-shell>
  `,
})
export class CurrencyConverterComponent {
  readonly snapshot = signal<RatesSnapshot | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly amount = signal('1000');
  readonly from = signal('USD');
  readonly to = signal('INR');
  private names: Intl.DisplayNames | null = null;

  readonly codes = computed(() => {
    const all = Object.keys(this.snapshot()?.rates ?? {});
    const popular = POPULAR.filter((c) => all.includes(c));
    return [...popular, ...all.filter((c) => !popular.includes(c)).sort()];
  });

  constructor() {
    afterNextRender(() => {
      try {
        this.names = new Intl.DisplayNames(['en'], { type: 'currency' });
      } catch {
        this.names = null;
      }
      void this.load(false);
    });
  }

  name(code: string): string {
    try {
      return this.names?.of(code) ?? code;
    } catch {
      return code;
    }
  }

  async load(force: boolean): Promise<void> {
    this.loading.set(true);
    this.loadError.set('');
    try {
      if (!force) {
        const cached = this.readCache();
        if (cached) {
          this.snapshot.set(cached);
          return;
        }
      }
      let snap: RatesSnapshot;
      try {
        snap = await this.fetchRates(PRIMARY_URL);
      } catch {
        snap = await this.fetchRates(FALLBACK_URL, FIAT);
      }
      this.snapshot.set(snap);
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), snap }));
      } catch { /* storage unavailable: caching is optional */ }
    } catch {
      this.loadError.set('Could not load exchange rates. Check your internet connection and try again.');
    } finally {
      this.loading.set(false);
    }
  }

  private async fetchRates(url: string, allowed?: ReadonlySet<string>): Promise<RatesSnapshot> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10_000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return parseRatesResponse(await res.json(), allowed);
    } finally {
      clearTimeout(timer);
    }
  }

  private readCache(): RatesSnapshot | null {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const { at, snap } = JSON.parse(raw) as { at: number; snap: RatesSnapshot };
      return Date.now() - at < CACHE_MS ? snap : null;
    } catch {
      return null;
    }
  }

  private readonly outcome = computed<{ value: number; unit: number } | { error: string } | null>(() => {
    const snap = this.snapshot();
    if (!snap || this.amount().trim() === '') return null;
    const a = parseNumber(this.amount());
    if (a === null) return { error: 'Enter a valid amount.' };
    if (a < 0) return { error: 'Enter an amount of 0 or more.' };
    try {
      return { value: convertCurrency(a, this.from(), this.to(), snap), unit: convertCurrency(1, this.from(), this.to(), snap) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  });
  readonly error = computed(() => { const o = this.outcome(); return o && 'error' in o ? o.error : ''; });
  readonly resultText = computed(() => {
    const o = this.outcome();
    return o && 'value' in o ? o.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
  });
  readonly unitRate = computed(() => {
    const o = this.outcome();
    return o && 'unit' in o ? o.unit.toLocaleString('en-US', { maximumSignificantDigits: 6 }) : '';
  });
  readonly amountText = computed(() => (parseNumber(this.amount()) ?? 0).toLocaleString('en-US', { maximumFractionDigits: 6 }));

  swap(): void {
    const f = this.from();
    this.from.set(this.to());
    this.to.set(f);
  }
}
