import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FileDropComponent } from '../../shared/components/file-drop.component';
import { UtilityShellComponent, downloadBlob, parseNumber } from '../../shared/components/utility-shell.component';
import { downloadEntriesAsZip } from '../../shared/utils/zip-download';

type Pos = 'tl' | 'tc' | 'tr' | 'ml' | 'mc' | 'mr' | 'bl' | 'bc' | 'br' | 'tile';
const POSITIONS: Pos[] = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];
const MAX_PIXELS = 40_000_000;

@Component({
  selector: 'app-image-watermark',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, FileDropComponent],
  template: `
    <app-utility-shell slug="image-watermark" note="Your images are processed in your browser and are never uploaded.">
      <div class="grid gap-4 lg:grid-cols-5">
        <div class="space-y-4 lg:col-span-3">
          <app-file-drop accept="image/jpeg,image/png,image/webp" [multiple]="true" [maxSizeMb]="25" [maxFiles]="30" label="Drop images here or click to choose" hint="JPG, PNG or WebP · up to 30 images · 25 MB each" (filesSelected)="addFiles($event)" />
          <div class="fs-panel p-4">
            <p class="text-[12px] text-[var(--fs-text-muted)]">Preview (first image)</p>
            <div class="mt-2 flex min-h-48 items-center justify-center overflow-hidden rounded-[10px] bg-[var(--fs-surface-subtle)]">
              <canvas #preview class="max-h-[420px] max-w-full" [class.hidden]="!files().length" data-testid="wm-preview" aria-label="Watermark preview"></canvas>
              @if (!files().length) { <span class="text-[13px] text-[var(--fs-text-muted)]">Add an image to see the preview.</span> }
            </div>
            @if (files().length) {
              <ul class="mt-3 divide-y divide-[var(--fs-border)] text-[13px]">
                @for (f of files(); track f.name + $index) {
                  <li class="flex items-center justify-between py-1.5"><span class="truncate">{{ f.name }}</span>
                    <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" (click)="remove($index)" [attr.aria-label]="'Remove ' + f.name">Remove</button></li>
                }
              </ul>
            }
          </div>
        </div>

        <div class="fs-panel space-y-3 p-4 lg:col-span-2">
          <div class="flex gap-2" role="group" aria-label="Watermark type">
            <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="kind() === 'text'" [class.fs-btn-secondary]="kind() !== 'text'" [attr.aria-pressed]="kind() === 'text'" (click)="setKind('text')">Text</button>
            <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="kind() === 'logo'" [class.fs-btn-secondary]="kind() !== 'logo'" [attr.aria-pressed]="kind() === 'logo'" (click)="setKind('logo')">Logo</button>
          </div>
          @if (kind() === 'text') {
            <div><label class="fs-label" for="wm-text">Watermark text</label>
              <input id="wm-text" class="fs-input" type="text" maxlength="80" [ngModel]="text()" (ngModelChange)="text.set($event); redraw()" /></div>
            <div class="grid grid-cols-2 gap-3">
              <div><label class="fs-label" for="wm-color">Colour</label>
                <input id="wm-color" class="fs-input !h-10 !p-1" type="color" [ngModel]="color()" (ngModelChange)="color.set($event); redraw()" /></div>
              <div><label class="fs-label" for="wm-size">Size (% of width)</label>
                <input id="wm-size" class="fs-input" type="text" inputmode="decimal" [ngModel]="size()" (ngModelChange)="size.set($event); redraw()" /></div>
            </div>
          } @else {
            <app-file-drop accept="image/png,image/jpeg,image/webp,image/svg+xml" [maxSizeMb]="10" label="Choose a logo image" hint="PNG with transparency works best" (filesSelected)="setLogo($event)" />
            @if (logoName()) { <p class="text-[12px] text-[var(--fs-text-muted)]">Logo: {{ logoName() }}</p> }
            <div><label class="fs-label" for="wm-lsize">Logo size (% of image width)</label>
              <input id="wm-lsize" class="fs-input" type="text" inputmode="decimal" [ngModel]="size()" (ngModelChange)="size.set($event); redraw()" /></div>
          }
          <div><label class="fs-label" for="wm-op">Opacity: {{ opacity() }}%</label>
            <input id="wm-op" class="w-full" type="range" min="5" max="100" step="5" [ngModel]="opacity()" (ngModelChange)="opacity.set(+$event); redraw()" /></div>
          <div><label class="fs-label" for="wm-rot">Rotation: {{ rotation() }}°</label>
            <input id="wm-rot" class="w-full" type="range" min="-90" max="90" step="5" [ngModel]="rotation()" (ngModelChange)="rotation.set(+$event); redraw()" /></div>
          <fieldset>
            <legend class="fs-label">Position</legend>
            <div class="grid w-32 grid-cols-3 gap-1">
              @for (p of positions; track p) {
                <button type="button" class="h-8 rounded border border-[var(--fs-border)]" [class.bg-[var(--fs-primary)]]="pos() === p" [attr.aria-label]="'Position ' + p" [attr.aria-pressed]="pos() === p" (click)="pos.set(p); redraw()"></button>
              }
            </div>
            <label class="mt-2 flex items-center gap-1.5 text-[13px]"><input type="checkbox" [ngModel]="pos() === 'tile'" (ngModelChange)="pos.set($event ? 'tile' : 'br'); redraw()" /> Repeat across the whole image</label>
          </fieldset>
          <div><label class="fs-label" for="wm-fmt">Output format</label>
            <select id="wm-fmt" class="fs-select" [ngModel]="format()" (ngModelChange)="format.set($event)">
              <option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option>
            </select></div>
          @if (error()) { <p class="text-[13px] text-[var(--fs-danger,#dc2626)]" role="alert">{{ error() }}</p> }
          <button type="button" class="fs-btn fs-btn-primary w-full" [disabled]="busy() || !files().length" (click)="run()">{{ busy() ? 'Applying… ' + progress() : files().length > 1 ? 'Apply to all & download ZIP' : 'Apply & download' }}</button>
        </div>
      </div>
    </app-utility-shell>
  `,
})
export class ImageWatermarkComponent {
  readonly positions = POSITIONS;
  readonly files = signal<File[]>([]);
  readonly kind = signal<'text' | 'logo'>('text');
  readonly text = signal('© Filezyro');
  readonly color = signal('#ffffff');
  readonly size = signal('20');
  readonly opacity = signal(50);
  readonly rotation = signal(0);
  readonly pos = signal<Pos>('br');
  readonly format = signal('image/jpeg');
  readonly logoName = signal('');
  readonly busy = signal(false);
  readonly progress = signal('');
  readonly error = signal('');
  private logo: ImageBitmap | HTMLImageElement | null = null;
  private previewImg: ImageBitmap | null = null;
  private readonly settingsOk = computed(() => (parseNumber(this.size()) ?? 0) > 0);

  private previewCanvas(): HTMLCanvasElement | null {
    return document.querySelector<HTMLCanvasElement>('canvas[data-testid="wm-preview"]');
  }

  setKind(k: 'text' | 'logo'): void {
    this.kind.set(k);
    this.redraw();
  }

  async addFiles(fs: File[]): Promise<void> {
    this.files.update((cur) => [...cur, ...fs].slice(0, 30));
    await this.loadPreview();
  }

  async remove(i: number): Promise<void> {
    this.files.update((cur) => cur.filter((_, idx) => idx !== i));
    await this.loadPreview();
  }

  async setLogo(fs: File[]): Promise<void> {
    try {
      this.logo = await createImageBitmap(fs[0]);
      this.logoName.set(fs[0].name);
      this.error.set('');
    } catch {
      this.error.set('That logo file could not be read as an image.');
    }
    this.redraw();
  }

  private async loadPreview(): Promise<void> {
    this.previewImg?.close();
    this.previewImg = null;
    const f = this.files()[0];
    if (f) {
      try {
        this.previewImg = await createImageBitmap(f);
        this.error.set('');
      } catch {
        this.error.set(`${f.name} could not be read as an image.`);
      }
    }
    setTimeout(() => this.redraw());
  }

  redraw(): void {
    const c = this.previewCanvas();
    if (!c || !this.previewImg) return;
    const maxW = 900;
    const scale = Math.min(1, maxW / this.previewImg.width);
    c.width = Math.round(this.previewImg.width * scale);
    c.height = Math.round(this.previewImg.height * scale);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(this.previewImg, 0, 0, c.width, c.height);
    this.drawMark(ctx, c.width, c.height);
  }

  private drawMark(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!this.settingsOk()) return;
    const pct = Math.min(100, parseNumber(this.size()) ?? 20) / 100;
    const isText = this.kind() === 'text';
    if (isText && !this.text().trim()) return;
    if (!isText && !this.logo) return;

    let mw: number;
    let mh: number;
    let paint: (x: number, y: number) => void;
    if (isText) {
      const fontPx = Math.max(8, Math.round(w * pct * 0.3));
      ctx.font = `bold ${fontPx}px sans-serif`;
      mw = ctx.measureText(this.text()).width;
      mh = fontPx;
      paint = (x, y) => {
        ctx.fillStyle = this.color();
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillText(this.text(), x, y);
      };
    } else {
      mw = w * pct;
      mh = (this.logo!.height / this.logo!.width) * mw;
      paint = (x, y) => ctx.drawImage(this.logo as CanvasImageSource, x - mw / 2, y - mh / 2, mw, mh);
    }

    ctx.save();
    ctx.globalAlpha = this.opacity() / 100;
    const rad = (this.rotation() * Math.PI) / 180;
    const at = (x: number, y: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rad);
      paint(0, 0);
      ctx.restore();
    };
    if (this.pos() === 'tile') {
      const stepX = mw * 1.6 + 20;
      const stepY = mh * 3 + 20;
      let row = 0;
      for (let y = stepY / 2; y < h + stepY; y += stepY, row++) {
        for (let x = (row % 2) * (stepX / 2); x < w + stepX; x += stepX) at(x, y);
      }
    } else {
      const m = Math.max(10, w * 0.02);
      const p = this.pos();
      const x = p.endsWith('l') ? m + mw / 2 : p.endsWith('r') ? w - m - mw / 2 : w / 2;
      const y = p.startsWith('t') ? m + mh / 2 : p.startsWith('b') ? h - m - mh / 2 : h / 2;
      at(x, y);
    }
    ctx.restore();
  }

  async run(): Promise<void> {
    if (this.kind() === 'text' && !this.text().trim()) return void this.error.set('Enter the watermark text.');
    if (this.kind() === 'logo' && !this.logo) return void this.error.set('Choose a logo image first.');
    if (!this.settingsOk()) return void this.error.set('Size must be greater than 0.');
    this.error.set('');
    this.busy.set(true);
    const ext = this.format() === 'image/png' ? 'png' : this.format() === 'image/webp' ? 'webp' : 'jpg';
    const out: Array<{ fileName: string; data: Blob }> = [];
    const failed: string[] = [];
    const list = this.files();
    try {
      for (let i = 0; i < list.length; i++) {
        this.progress.set(`${i + 1}/${list.length}`);
        try {
          const bmp = await createImageBitmap(list[i]);
          if (bmp.width * bmp.height > MAX_PIXELS) {
            bmp.close();
            failed.push(`${list[i].name} (too large)`);
            continue;
          }
          const c = document.createElement('canvas');
          c.width = bmp.width;
          c.height = bmp.height;
          const ctx = c.getContext('2d')!;
          if (ext === 'jpg') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, c.width, c.height);
          }
          ctx.drawImage(bmp, 0, 0);
          bmp.close();
          this.drawMark(ctx, c.width, c.height);
          const blob = await new Promise<Blob | null>((r) => c.toBlob(r, this.format(), 0.92));
          if (!blob) throw new Error('encode');
          out.push({ fileName: list[i].name.replace(/\.[^.]+$/, '') + `-watermarked.${ext}`, data: blob });
        } catch {
          failed.push(list[i].name);
        }
      }
      if (out.length === 1) downloadBlob(out[0].data as Blob, out[0].fileName);
      else if (out.length > 1) await downloadEntriesAsZip(out, 'filezyro-watermarked.zip');
      if (failed.length) this.error.set(`${failed.length} file(s) could not be processed: ${failed.slice(0, 3).join(', ')}`);
    } finally {
      this.busy.set(false);
      this.progress.set('');
    }
  }
}
