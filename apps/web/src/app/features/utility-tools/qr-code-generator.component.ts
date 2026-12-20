import { Component, computed, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UtilityShellComponent, downloadBlob } from '../../shared/components/utility-shell.component';

type Ecc = 'L' | 'M' | 'Q' | 'H';
type Kind = 'text' | 'wifi';
const MAX_CHARS = 1500;

/** Escapes characters that are special inside the WIFI: payload format. */
function wifiEscape(v: string): string {
  return v.replace(/([\\;,:"])/g, '\\$1');
}

@Component({
  selector: 'app-qr-code-generator',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent],
  template: `
    <app-utility-shell slug="qr-code-generator">
      <div class="grid gap-4 lg:grid-cols-5">
        <div class="fs-panel space-y-4 p-4 lg:col-span-3">
          <div class="flex gap-2" role="group" aria-label="QR code content type">
            <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="kind() === 'text'" [class.fs-btn-secondary]="kind() !== 'text'" (click)="kind.set('text')">URL / Text</button>
            <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="kind() === 'wifi'" [class.fs-btn-secondary]="kind() !== 'wifi'" (click)="kind.set('wifi')">Wi-Fi</button>
          </div>

          @if (kind() === 'text') {
            <div>
              <label class="fs-label" for="qr-text">Link or text</label>
              <textarea id="qr-text" class="fs-input min-h-[110px] w-full resize-y" [ngModel]="text()" (ngModelChange)="text.set($event)"
                placeholder="https://filezyro.com" [attr.maxlength]="maxChars"></textarea>
              <p class="mt-1 text-[12px] text-[var(--fs-text-subtle)]">{{ text().length }} / {{ maxChars }} characters</p>
            </div>
          } @else {
            <div class="grid gap-3 sm:grid-cols-2">
              <div><label class="fs-label" for="qr-ssid">Network name (SSID)</label>
                <input id="qr-ssid" class="fs-input" type="text" autocomplete="off" [ngModel]="ssid()" (ngModelChange)="ssid.set($event)" /></div>
              <div><label class="fs-label" for="qr-pass">Password</label>
                <input id="qr-pass" class="fs-input" type="text" autocomplete="off" [ngModel]="wifiPassword()" (ngModelChange)="wifiPassword.set($event)" [disabled]="security() === 'nopass'" /></div>
              <div><label class="fs-label" for="qr-sec">Security</label>
                <select id="qr-sec" class="fs-select" [ngModel]="security()" (ngModelChange)="security.set($event)">
                  <option value="WPA">WPA / WPA2 / WPA3</option><option value="WEP">WEP</option><option value="nopass">None (open network)</option>
                </select></div>
              <label class="flex items-center gap-2 self-end pb-2 text-[13px]"><input type="checkbox" [ngModel]="hidden()" (ngModelChange)="hidden.set($event)" /> Hidden network</label>
            </div>
          }

          <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div><label class="fs-label" for="qr-size">Size (px)</label>
              <select id="qr-size" class="fs-select" [ngModel]="size()" (ngModelChange)="size.set(+$event)">
                @for (s of sizes; track s) { <option [value]="s">{{ s }}</option> }
              </select></div>
            <div><label class="fs-label" for="qr-ecc">Error correction</label>
              <select id="qr-ecc" class="fs-select" [ngModel]="ecc()" (ngModelChange)="ecc.set($event)">
                <option value="L">Low (7%)</option><option value="M">Medium (15%)</option><option value="Q">Quartile (25%)</option><option value="H">High (30%)</option>
              </select></div>
            <div><label class="fs-label" for="qr-fg">Colour</label>
              <input id="qr-fg" type="color" class="h-10 w-full rounded-[8px] border border-[var(--fs-border)] bg-transparent p-1" [ngModel]="fg()" (ngModelChange)="fg.set($event)" /></div>
            <div><label class="fs-label" for="qr-bg">Background</label>
              <input id="qr-bg" type="color" class="h-10 w-full rounded-[8px] border border-[var(--fs-border)] bg-transparent p-1" [ngModel]="bg()" (ngModelChange)="bg.set($event)" /></div>
          </div>
          @if (contrastWarning()) { <p class="text-[12px] text-[var(--fs-warning,#b45309)]">{{ contrastWarning() }}</p> }
        </div>

        <div class="fs-panel flex flex-col items-center justify-center gap-3 p-4 lg:col-span-2" aria-live="polite">
          @if (error()) {
            <p class="text-center text-[13px] text-[var(--fs-danger,#dc2626)]">{{ error() }}</p>
          } @else if (png()) {
            <img [src]="png()" [width]="preview" [height]="preview" alt="Generated QR code" class="rounded-[8px] border border-[var(--fs-border)]" style="image-rendering: pixelated; max-width: 100%; height: auto" />
            <div class="flex flex-wrap justify-center gap-2">
              <button type="button" class="fs-btn fs-btn-primary fs-btn-sm" (click)="downloadPng()">Download PNG</button>
              <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" (click)="downloadSvg()">Download SVG</button>
            </div>
          } @else {
            <p class="text-center text-[13px] text-[var(--fs-text-muted)]">Enter a link or text and your QR code appears here instantly.</p>
          }
        </div>
      </div>
    </app-utility-shell>
  `,
})
export class QrCodeGeneratorComponent {
  readonly maxChars = MAX_CHARS;
  readonly sizes = [256, 512, 768, 1024, 2048];
  readonly preview = 256;

  readonly kind = signal<Kind>('text');
  readonly text = signal('');
  readonly ssid = signal('');
  readonly wifiPassword = signal('');
  readonly security = signal<'WPA' | 'WEP' | 'nopass'>('WPA');
  readonly hidden = signal(false);
  readonly size = signal(512);
  readonly ecc = signal<Ecc>('M');
  readonly fg = signal('#000000');
  readonly bg = signal('#ffffff');

  readonly png = signal('');
  readonly error = signal('');
  private svgMarkup = '';

  readonly payload = computed(() => {
    if (this.kind() === 'text') return this.text().trim();
    if (!this.ssid().trim()) return '';
    const pass = this.security() === 'nopass' ? '' : `P:${wifiEscape(this.wifiPassword())};`;
    return `WIFI:T:${this.security()};S:${wifiEscape(this.ssid())};${pass}${this.hidden() ? 'H:true;' : ''};`;
  });

  readonly contrastWarning = computed(() => {
    const lum = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255).reduce((a, v, i) => a + [0.2126, 0.7152, 0.0722][i] * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), 0);
    };
    const [a, b] = [lum(this.fg()), lum(this.bg())];
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (a > b) return 'The QR colour is lighter than its background. Many scanners need a dark code on a light background.';
    return ratio < 3 ? 'Low contrast between the colour and background may make the code hard to scan.' : '';
  });

  private runCounter = 0;

  constructor() {
    effect(() => {
      const payload = this.payload();
      const opts = { size: this.size(), ecc: this.ecc(), fg: this.fg(), bg: this.bg() };
      if (typeof window === 'undefined') return; // prerender: leave empty, generate in the browser
      const id = ++this.runCounter;
      if (!payload) {
        this.png.set('');
        this.error.set('');
        this.svgMarkup = '';
        return;
      }
      if (payload.length > MAX_CHARS + 120) {
        this.png.set('');
        this.error.set(`That is too long for a QR code (limit ${MAX_CHARS} characters).`);
        return;
      }
      void this.render(id, payload, opts);
    });
  }

  private async render(id: number, payload: string, o: { size: number; ecc: Ecc; fg: string; bg: string }): Promise<void> {
    try {
      // qrcode is CommonJS: depending on bundler interop its API lives on the namespace or on `default`.
      const mod = await import('qrcode');
      const QR = (mod as unknown as { default?: typeof mod }).default ?? mod;
      const common = { errorCorrectionLevel: o.ecc, margin: 4, color: { dark: o.fg, light: o.bg } };
      const [dataUrl, svg] = await Promise.all([
        QR.toDataURL(payload, { ...common, width: o.size }),
        QR.toString(payload, { ...common, type: 'svg' }),
      ]);
      if (id !== this.runCounter) return; // a newer render superseded this one
      this.png.set(dataUrl);
      this.svgMarkup = svg;
      this.error.set('');
    } catch (e) {
      if (id !== this.runCounter) return;
      this.png.set('');
      this.svgMarkup = '';
      const tooBig = /too big|too long|capacity|exceed/i.test(e instanceof Error ? e.message : '');
      this.error.set(
        tooBig
          ? 'This content is too long to fit in a QR code at the chosen error-correction level. Shorten it or lower the error correction.'
          : 'The QR code could not be generated in this browser. Please try again or use a different browser.',
      );
    }
  }

  downloadPng(): void {
    const url = this.png();
    if (!url) return;
    const bytes = atob(url.split(',')[1]);
    const arr = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
    downloadBlob(new Blob([arr], { type: 'image/png' }), 'filezyro-qr-code.png');
  }

  downloadSvg(): void {
    if (this.svgMarkup) downloadBlob(new Blob([this.svgMarkup], { type: 'image/svg+xml' }), 'filezyro-qr-code.svg');
  }
}
