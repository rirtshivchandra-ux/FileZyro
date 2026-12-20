import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  colorHarmonies, colorShades, contrastRatio, hslToRgb, parseHex, rgbToCmyk, rgbToHex, rgbToHsl, type Rgb,
} from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent, parseNumber } from '../../shared/components/utility-shell.component';

interface EyeDropperLike { open(): Promise<{ sRGBHex: string }> }

@Component({
  selector: 'app-color-picker',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="color-picker">
      <div class="grid gap-4 lg:grid-cols-5">
        <div class="fs-panel p-4 lg:col-span-2">
          <label class="fs-label" for="cp-native">Pick a colour</label>
          <input id="cp-native" type="color" class="h-40 w-full cursor-pointer rounded-[10px] border border-[var(--fs-border)] bg-transparent p-1"
            [ngModel]="hex()" (ngModelChange)="setHex($event)" />
          @if (eyeDropperSupported) {
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm mt-3 w-full" (click)="pickFromScreen()">Pick from screen (eyedropper)</button>
          }
          <label class="fs-label mt-4" for="cp-hex">HEX</label>
          <input id="cp-hex" class="fs-input font-mono uppercase" type="text" maxlength="7" autocomplete="off" spellcheck="false"
            [ngModel]="hexInput()" (ngModelChange)="onHexInput($event)" [attr.aria-invalid]="hexInvalid()" />
          @if (hexInvalid()) { <p class="mt-1 text-[12px] text-[var(--fs-danger,#dc2626)]">Enter a 3 or 6 digit hex colour, e.g. #4F46E5.</p> }

          <div class="mt-4 grid grid-cols-3 gap-2">
            @for (c of channels; track c.key) {
              <div>
                <label class="fs-label" [for]="'cp-' + c.key">{{ c.label }}</label>
                <input [id]="'cp-' + c.key" class="fs-input text-center" type="text" inputmode="numeric" autocomplete="off"
                  [ngModel]="rgb()[c.key]" (ngModelChange)="setChannel(c.key, $event)" />
              </div>
            }
          </div>
        </div>

        <div class="space-y-4 lg:col-span-3">
          <div class="fs-panel overflow-hidden">
            <div class="h-24" [style.background-color]="hex()" role="img" [attr.aria-label]="'Selected colour ' + hex()"></div>
            <ul class="divide-y divide-[var(--fs-border)]">
              @for (f of formats(); track f.label) {
                <li class="flex items-center justify-between gap-2 px-4 py-2.5">
                  <div class="min-w-0"><span class="text-[12px] text-[var(--fs-text-muted)]">{{ f.label }}</span>
                    <p class="truncate font-mono text-[13px] text-[var(--fs-text)]">{{ f.value }}</p></div>
                  <app-copy-button [text]="f.value" label="Copy" />
                </li>
              }
            </ul>
          </div>

          <div class="fs-panel p-4">
            <h2 class="text-[13px] font-semibold text-[var(--fs-text)]">Contrast (WCAG)</h2>
            <div class="mt-2 grid gap-3 sm:grid-cols-2">
              @for (c of contrasts(); track c.against) {
                <div class="rounded-[8px] border border-[var(--fs-border)] p-3" [style.background-color]="c.against" [style.color]="hex()">
                  <p class="text-[15px] font-semibold">Sample text</p>
                  <p class="text-[12px]" [style.color]="hex()">{{ c.ratio }}:1 on {{ c.name }}</p>
                </div>
              }
            </div>
            <ul class="mt-2 text-[12px] text-[var(--fs-text-muted)]">
              @for (c of contrasts(); track c.against) {
                <li>On {{ c.name }}: normal text {{ c.aa ? 'passes' : 'fails' }} AA, {{ c.aaa ? 'passes' : 'fails' }} AAA · large text {{ c.aaLarge ? 'passes' : 'fails' }} AA.</li>
              }
            </ul>
          </div>

          <div class="fs-panel p-4">
            <h2 class="text-[13px] font-semibold text-[var(--fs-text)]">Shades</h2>
            <div class="mt-2 grid grid-cols-9 overflow-hidden rounded-[8px] border border-[var(--fs-border)]">
              @for (s of shades(); track s) {
                <button type="button" class="h-10" [style.background-color]="s" [attr.aria-label]="'Use ' + s" [title]="s" (click)="setHex(s)"></button>
              }
            </div>
            <h2 class="mt-4 text-[13px] font-semibold text-[var(--fs-text)]">Harmonies</h2>
            <div class="mt-2 space-y-2">
              @for (h of harmonies(); track h.name) {
                <div class="flex items-center gap-3">
                  <span class="w-40 shrink-0 text-[12px] text-[var(--fs-text-muted)]">{{ h.name }}</span>
                  <div class="flex gap-1.5">
                    @for (c of h.colors; track $index) {
                      <button type="button" class="h-8 w-8 rounded-[6px] border border-[var(--fs-border)]" [style.background-color]="c" [attr.aria-label]="'Use ' + c" [title]="c" (click)="setHex(c)"></button>
                    }
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    </app-utility-shell>
  `,
})
export class ColorPickerComponent {
  readonly channels = [
    { key: 'r', label: 'R' }, { key: 'g', label: 'G' }, { key: 'b', label: 'B' },
  ] as const;
  readonly rgb = signal<Rgb>({ r: 79, g: 70, b: 229 });
  readonly hexInput = signal('#4F46E5');
  readonly hexInvalid = signal(false);
  readonly eyeDropperSupported = typeof window !== 'undefined' && 'EyeDropper' in window;

  readonly hex = computed(() => rgbToHex(this.rgb()));
  readonly hsl = computed(() => rgbToHsl(this.rgb()));
  readonly formats = computed(() => {
    const { r, g, b } = this.rgb();
    const { h, s, l } = this.hsl();
    const k = rgbToCmyk(this.rgb());
    return [
      { label: 'HEX', value: this.hex() },
      { label: 'RGB', value: `rgb(${r}, ${g}, ${b})` },
      { label: 'HSL', value: `hsl(${h}, ${s}%, ${l}%)` },
      { label: 'CMYK', value: `cmyk(${k.c}%, ${k.m}%, ${k.y}%, ${k.k}%)` },
    ];
  });
  readonly contrasts = computed(() =>
    [{ name: 'white', against: '#FFFFFF' }, { name: 'black', against: '#000000' }].map(({ name, against }) => {
      const ratio = contrastRatio(this.rgb(), parseHex(against)!);
      return { name, against, ratio: Math.round(ratio * 100) / 100, aa: ratio >= 4.5, aaa: ratio >= 7, aaLarge: ratio >= 3 };
    }),
  );
  readonly shades = computed(() => colorShades(this.rgb(), 9));
  readonly harmonies = computed(() => colorHarmonies(this.rgb()));

  setHex(value: string): void {
    const parsed = parseHex(value);
    if (!parsed) return;
    this.rgb.set(parsed);
    this.hexInput.set(rgbToHex(parsed));
    this.hexInvalid.set(false);
  }

  onHexInput(value: string): void {
    this.hexInput.set(value);
    const parsed = parseHex(value);
    this.hexInvalid.set(!parsed && value.trim() !== '');
    if (parsed) this.rgb.set(parsed);
  }

  setChannel(key: 'r' | 'g' | 'b', value: string | number): void {
    const n = parseNumber(String(value));
    if (n === null) return;
    const v = Math.min(255, Math.max(0, Math.round(n)));
    const next = { ...this.rgb(), [key]: v };
    this.rgb.set(next);
    this.hexInput.set(rgbToHex(next));
    this.hexInvalid.set(false);
  }

  async pickFromScreen(): Promise<void> {
    const Ctor = (window as unknown as { EyeDropper?: new () => EyeDropperLike }).EyeDropper;
    if (!Ctor) return;
    try {
      const { sRGBHex } = await new Ctor().open();
      this.setHex(sRGBHex);
    } catch {
      /* user cancelled the eyedropper */
    }
  }
}
