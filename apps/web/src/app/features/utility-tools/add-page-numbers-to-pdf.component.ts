import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { formatPageLabel, placeLabel, type PageNumberFormat, type PageRotation } from '@filesetu/processing-core';
import { FileDropComponent } from '../../shared/components/file-drop.component';
import { UtilityShellComponent, downloadBlob, parseNumber } from '../../shared/components/utility-shell.component';

/** Parses "1-3, 5, 8-" style ranges into a set of 1-based page numbers. */
function parseRange(text: string, total: number): Set<number> | string {
  const out = new Set<number>();
  if (text.trim() === '') {
    for (let i = 1; i <= total; i++) out.add(i);
    return out;
  }
  for (const part of text.split(',')) {
    const m = /^\s*(\d+)?\s*(-)?\s*(\d+)?\s*$/.exec(part);
    if (!m || (!m[1] && !m[3])) return `"${part.trim()}" is not a valid page range. Use a format like 1-3, 5.`;
    const a = m[1] ? Number(m[1]) : 1;
    const b = m[2] ? (m[3] ? Number(m[3]) : total) : a;
    if (a < 1 || b < a || b > total) return `The range "${part.trim()}" is outside the document (1–${total}).`;
    for (let i = a; i <= b; i++) out.add(i);
  }
  return out;
}

@Component({
  selector: 'app-add-page-numbers-to-pdf',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, FileDropComponent],
  template: `
    <app-utility-shell slug="add-page-numbers-to-pdf" note="Your PDF is processed in your browser and is never uploaded.">
      @if (!file()) {
        @if (error()) { <p class="mb-2 text-[13px] text-[var(--fs-danger,#dc2626)]" role="alert">{{ error() }}</p> }
        <app-file-drop accept=".pdf,application/pdf" [maxSizeMb]="100" label="Drop a PDF here or click to choose" hint="PDF up to 100 MB. Encrypted PDFs are not supported." (filesSelected)="onFile($event)" />
      } @else {
        <div class="fs-panel p-4">
          <div class="flex flex-wrap items-center gap-2">
            <p class="text-[13px]"><strong>{{ file()!.name }}</strong> <span class="text-[var(--fs-text-muted)]">· {{ pages() }} page{{ pages() === 1 ? '' : 's' }}</span></p>
            <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm ml-auto" (click)="clear()">Choose another file</button>
          </div>

          <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div><label class="fs-label" for="pn-fmt">Format</label>
              <select id="pn-fmt" class="fs-select" [ngModel]="format()" (ngModelChange)="format.set($event)">
                <option value="n">1, 2, 3</option><option value="page-n">Page 1</option><option value="n-of-total">1 / 10</option><option value="page-n-of-total">Page 1 of 10</option><option value="dash-n-dash">- 1 -</option>
              </select></div>
            <div><label class="fs-label" for="pn-v">Vertical position</label>
              <select id="pn-v" class="fs-select" [ngModel]="vertical()" (ngModelChange)="vertical.set($event)"><option value="bottom">Bottom</option><option value="top">Top</option></select></div>
            <div><label class="fs-label" for="pn-h">Horizontal position</label>
              <select id="pn-h" class="fs-select" [ngModel]="horizontal()" (ngModelChange)="horizontal.set($event)"><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></div>
            <div><label class="fs-label" for="pn-size">Font size (pt)</label>
              <input id="pn-size" class="fs-input" type="text" inputmode="numeric" [ngModel]="size()" (ngModelChange)="size.set($event)" /></div>
            <div><label class="fs-label" for="pn-margin">Margin from edge (pt)</label>
              <input id="pn-margin" class="fs-input" type="text" inputmode="numeric" [ngModel]="margin()" (ngModelChange)="margin.set($event)" /></div>
            <div><label class="fs-label" for="pn-start">First number</label>
              <input id="pn-start" class="fs-input" type="text" inputmode="numeric" [ngModel]="start()" (ngModelChange)="start.set($event)" /></div>
            <div class="sm:col-span-2"><label class="fs-label" for="pn-range">Pages to number <span class="font-normal text-[var(--fs-text-subtle)]">blank = all pages, or e.g. 2-5, 8</span></label>
              <input id="pn-range" class="fs-input" type="text" autocomplete="off" [ngModel]="range()" (ngModelChange)="range.set($event)" /></div>
          </div>

          <p class="mt-3 text-[12px] text-[var(--fs-text-muted)]">Preview of the first label: <strong data-testid="pn-sample">{{ sample() }}</strong></p>
          @if (error()) { <p class="mt-2 text-[13px] text-[var(--fs-danger,#dc2626)]" role="alert">{{ error() }}</p> }
          <div class="mt-4">
            <button type="button" class="fs-btn fs-btn-primary" [disabled]="busy() || !!settingsError()" (click)="apply()">{{ busy() ? 'Adding numbers…' : 'Add page numbers & download' }}</button>
          </div>
          @if (settingsError()) { <p class="mt-2 text-[13px] text-[var(--fs-danger,#dc2626)]">{{ settingsError() }}</p> }
          @if (done()) { <p class="mt-2 text-[13px] text-emerald-700" role="status">Done – your numbered PDF was downloaded.</p> }
        </div>
      }
    </app-utility-shell>
  `,
})
export class AddPageNumbersToPdfComponent {
  readonly file = signal<File | null>(null);
  readonly pages = signal(0);
  readonly busy = signal(false);
  readonly done = signal(false);
  readonly error = signal('');
  readonly format = signal<PageNumberFormat>('n');
  readonly vertical = signal<'top' | 'bottom'>('bottom');
  readonly horizontal = signal<'left' | 'center' | 'right'>('center');
  readonly size = signal('12');
  readonly margin = signal('28');
  readonly start = signal('1');
  readonly range = signal('');

  readonly settingsError = computed(() => {
    const s = parseNumber(this.size());
    const m = parseNumber(this.margin());
    const st = parseNumber(this.start());
    if (s === null || s < 6 || s > 72) return 'Font size must be between 6 and 72.';
    if (m === null || m < 0 || m > 300) return 'Margin must be between 0 and 300.';
    if (st === null || !Number.isInteger(st) || st < 0 || st > 100000) return 'The first number must be a whole number of 0 or more.';
    const r = parseRange(this.range(), this.pages());
    return typeof r === 'string' ? r : '';
  });
  readonly sample = computed(() => formatPageLabel(this.format(), parseNumber(this.start()) ?? 1, (parseNumber(this.start()) ?? 1) + Math.max(this.pages() - 1, 0)));

  async onFile(files: File[]): Promise<void> {
    this.error.set('');
    this.done.set(false);
    try {
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(await files[0].arrayBuffer());
      this.pages.set(doc.getPageCount());
      this.file.set(files[0]);
    } catch (e) {
      const msg = (e as Error).message ?? '';
      this.error.set(/encrypt/i.test(msg) ? 'This PDF is password-protected. Remove the password first.' : 'This file could not be read as a PDF. It may be damaged.');
      this.file.set(null);
    }
  }

  clear(): void {
    this.file.set(null);
    this.pages.set(0);
    this.done.set(false);
    this.error.set('');
  }

  async apply(): Promise<void> {
    const f = this.file();
    if (!f || this.settingsError()) return;
    this.busy.set(true);
    this.error.set('');
    this.done.set(false);
    try {
      const { PDFDocument, StandardFonts, degrees, rgb } = await import('pdf-lib');
      const doc = await PDFDocument.load(await f.arrayBuffer());
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const total = doc.getPageCount();
      const targets = parseRange(this.range(), total) as Set<number>;
      const start = parseNumber(this.start()) ?? 1;
      const size = parseNumber(this.size()) ?? 12;
      const margin = parseNumber(this.margin()) ?? 28;
      const lastNumber = start + targets.size - 1;
      let counter = start;
      doc.getPages().forEach((page, i) => {
        if (!targets.has(i + 1)) return;
        const label = formatPageLabel(this.format(), counter++, lastNumber);
        const box = page.getCropBox();
        const rot = (((page.getRotation().angle % 360) + 360) % 360) as PageRotation;
        const p = placeLabel({
          pageWidth: box.width, pageHeight: box.height, rotation: rot,
          textWidth: font.widthOfTextAtSize(label, size), fontSize: size, margin,
          horizontal: this.horizontal(), vertical: this.vertical(),
        });
        page.drawText(label, { x: box.x + p.x, y: box.y + p.y, size, font, color: rgb(0.1, 0.1, 0.1), rotate: degrees(p.angle) });
      });
      const bytes = await doc.save();
      downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), f.name.replace(/\.pdf$/i, '') + '-numbered.pdf');
      this.done.set(true);
    } catch {
      this.error.set('Could not add page numbers to this PDF. It may be damaged or restricted.');
    } finally {
      this.busy.set(false);
    }
  }
}
