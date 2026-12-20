import { Component, ElementRef, computed, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UtilityShellComponent, downloadBlob } from '../../shared/components/utility-shell.component';

const FONTS = [
  { id: 'cursive', label: 'Script', css: '"Brush Script MT","Segoe Script","Snell Roundhand",cursive' },
  { id: 'serif-italic', label: 'Serif italic', css: 'italic "Georgia","Times New Roman",serif' },
  { id: 'hand', label: 'Handwriting', css: '"Bradley Hand","Comic Sans MS","Segoe Print",cursive' },
];

@Component({
  selector: 'app-signature-maker',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent],
  template: `
    <app-utility-shell slug="signature-maker" note="Your signature is created in your browser and never uploaded.">
      <div class="fs-panel p-4">
        <div class="flex gap-2" role="group" aria-label="Signature method">
          <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="mode() === 'draw'" [class.fs-btn-secondary]="mode() !== 'draw'" [attr.aria-pressed]="mode() === 'draw'" (click)="mode.set('draw')">Draw</button>
          <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="mode() === 'type'" [class.fs-btn-secondary]="mode() !== 'type'" [attr.aria-pressed]="mode() === 'type'" (click)="setType()">Type</button>
        </div>

        <div class="mt-4 grid gap-3 sm:grid-cols-3">
          <div><label class="fs-label" for="sg-color">Ink colour</label>
            <input id="sg-color" class="fs-input !h-10 !p-1" type="color" [ngModel]="color()" (ngModelChange)="color.set($event); redrawTyped()" /></div>
          @if (mode() === 'draw') {
            <div><label class="fs-label" for="sg-w">Thickness: {{ width() }}px</label>
              <input id="sg-w" class="w-full" type="range" min="1" max="10" [ngModel]="width()" (ngModelChange)="width.set(+$event)" /></div>
          } @else {
            <div><label class="fs-label" for="sg-font">Style</label>
              <select id="sg-font" class="fs-select" [ngModel]="font()" (ngModelChange)="font.set($event); redrawTyped()">
                @for (f of fonts; track f.id) { <option [value]="f.id">{{ f.label }}</option> }
              </select></div>
            <div><label class="fs-label" for="sg-text">Your name</label>
              <input id="sg-text" class="fs-input" type="text" maxlength="40" [ngModel]="text()" (ngModelChange)="text.set($event); redrawTyped()" /></div>
          }
        </div>

        <div class="mt-4 rounded-[10px] border border-dashed border-[var(--fs-border-strong)] bg-white" style="background-image:linear-gradient(45deg,#f1f1f1 25%,transparent 25%,transparent 75%,#f1f1f1 75%),linear-gradient(45deg,#f1f1f1 25%,transparent 25%,transparent 75%,#f1f1f1 75%);background-size:16px 16px;background-position:0 0,8px 8px">
          <canvas #pad width="900" height="300" class="block w-full touch-none" [style.cursor]="mode() === 'draw' ? 'crosshair' : 'default'" data-testid="sig-canvas"
            aria-label="Signature drawing area"
            (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up($event)" (pointercancel)="up($event)" (pointerleave)="up($event)"></canvas>
        </div>
        <p class="mt-1 text-[12px] text-[var(--fs-text-muted)]">{{ mode() === 'draw' ? 'Draw with your mouse, finger or stylus. The background is transparent in the downloaded PNG.' : 'Your typed name is rendered in the chosen style.' }}</p>

        @if (error()) { <p class="mt-2 text-[13px] text-[var(--fs-danger,#dc2626)]" role="alert">{{ error() }}</p> }
        <div class="mt-3 flex flex-wrap gap-2">
          @if (mode() === 'draw') {
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="strokes().length === 0" (click)="undo()">Undo</button>
          }
          <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" (click)="clear()">Clear</button>
          <button type="button" class="fs-btn fs-btn-primary fs-btn-sm" [disabled]="!hasInk()" (click)="download()">Download PNG</button>
        </div>
      </div>
    </app-utility-shell>
  `,
})
export class SignatureMakerComponent {
  private readonly pad = viewChild.required<ElementRef<HTMLCanvasElement>>('pad');
  readonly fonts = FONTS;
  readonly mode = signal<'draw' | 'type'>('draw');
  readonly color = signal('#111827');
  readonly width = signal(3);
  readonly font = signal('cursive');
  readonly text = signal('');
  readonly strokes = signal<Array<{ color: string; width: number; pts: Array<[number, number]> }>>([]);
  readonly error = signal('');
  private current: { color: string; width: number; pts: Array<[number, number]> } | null = null;

  readonly hasInk = computed(() => (this.mode() === 'draw' ? this.strokes().length > 0 : this.text().trim().length > 0));

  private pt(e: PointerEvent): [number, number] {
    const c = this.pad().nativeElement;
    const r = c.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height];
  }

  down(e: PointerEvent): void {
    if (this.mode() !== 'draw') return;
    this.pad().nativeElement.setPointerCapture?.(e.pointerId);
    this.current = { color: this.color(), width: this.width(), pts: [this.pt(e)] };
    this.render();
  }

  move(e: PointerEvent): void {
    if (!this.current) return;
    this.current.pts.push(this.pt(e));
    this.render();
  }

  up(_e: PointerEvent): void {
    if (!this.current) return;
    if (this.current.pts.length === 1) this.current.pts.push([this.current.pts[0][0] + 0.1, this.current.pts[0][1]]);
    const s = this.current;
    this.current = null;
    this.strokes.update((cur) => [...cur, s]);
    this.render();
  }

  undo(): void {
    this.strokes.update((cur) => cur.slice(0, -1));
    this.render();
  }

  clear(): void {
    this.strokes.set([]);
    this.current = null;
    this.text.set('');
    this.error.set('');
    this.render();
  }

  setType(): void {
    this.mode.set('type');
    this.redrawTyped();
  }

  redrawTyped(): void {
    if (this.mode() === 'type') this.render();
  }

  private render(): void {
    const c = this.pad().nativeElement;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    if (this.mode() === 'draw') {
      for (const s of [...this.strokes(), ...(this.current ? [this.current] : [])]) this.stroke(ctx, s);
    } else if (this.text().trim()) {
      const f = FONTS.find((x) => x.id === this.font()) ?? FONTS[0];
      let size = 150;
      const mk = (px: number) => (f.css.startsWith('italic') ? `italic ${px}px ${f.css.slice(7)}` : `${px}px ${f.css}`);
      ctx.font = mk(size);
      const w = ctx.measureText(this.text()).width;
      if (w > c.width - 60) {
        size = Math.floor((size * (c.width - 60)) / w);
        ctx.font = mk(size);
      }
      ctx.fillStyle = this.color();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.text(), c.width / 2, c.height / 2);
    }
  }

  private stroke(ctx: CanvasRenderingContext2D, s: { color: string; width: number; pts: Array<[number, number]> }): void {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(s.pts[0][0], s.pts[0][1]);
    for (let i = 1; i < s.pts.length - 1; i++) {
      const mx = (s.pts[i][0] + s.pts[i + 1][0]) / 2;
      const my = (s.pts[i][1] + s.pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(s.pts[i][0], s.pts[i][1], mx, my);
    }
    const last = s.pts[s.pts.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.stroke();
  }

  download(): void {
    this.error.set('');
    const src = this.pad().nativeElement;
    const ctx = src.getContext('2d');
    if (!ctx) return void this.error.set('Your browser cannot export canvas images.');
    const { data, width, height } = ctx.getImageData(0, 0, src.width, src.height);
    let minX = width, minY = height, maxX = -1, maxY = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return void this.error.set('There is no signature to download yet.');
    const pad = 12;
    minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
    maxX = Math.min(width - 1, maxX + pad); maxY = Math.min(height - 1, maxY + pad);
    const out = document.createElement('canvas');
    out.width = maxX - minX + 1;
    out.height = maxY - minY + 1;
    out.getContext('2d')!.drawImage(src, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
    out.toBlob((b) => (b ? downloadBlob(b, 'signature.png') : this.error.set('Could not create the PNG.')), 'image/png');
  }
}
