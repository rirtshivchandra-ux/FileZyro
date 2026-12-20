import { Component, computed, signal } from '@angular/core';
import { FileDropComponent } from '../../shared/components/file-drop.component';
import { UtilityShellComponent } from '../../shared/components/utility-shell.component';

@Component({
  selector: 'app-word-to-pdf',
  standalone: true,
  imports: [UtilityShellComponent, FileDropComponent],
  template: `
    <app-utility-shell slug="word-to-pdf" note="Your document is converted in your browser and is never uploaded.">
      @if (!html()) {
        @if (error()) { <p class="mb-2 text-[13px] text-[var(--fs-danger,#dc2626)]" role="alert">{{ error() }}</p> }
        @if (busy()) { <p class="mb-2 text-[13px] text-[var(--fs-text-muted)]" role="status">Reading your document…</p> }
        <app-file-drop accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" [maxSizeMb]="25" label="Drop a Word (.docx) file here or click to choose" hint="DOCX up to 25 MB. Older .doc files: open them in Word and save as .docx first." (filesSelected)="onFile($event)" />
      } @else {
        <div class="fs-panel mb-3 p-4 print:hidden">
          <p class="text-[13px]"><strong>{{ name() }}</strong> is ready.</p>
          <p class="mt-1 text-[12px] text-[var(--fs-text-muted)]">Press the button, then choose <strong>Save as PDF</strong> as the destination in the print window. For best results set margins to Default and turn off headers and footers.</p>
          @for (w of warnings(); track w) { <p class="mt-1 text-[12px] text-amber-700">{{ w }}</p> }
          <div class="mt-3 flex flex-wrap gap-2">
            <button type="button" class="fs-btn fs-btn-primary" (click)="print()">Download as PDF</button>
            <button type="button" class="fs-btn fs-btn-secondary" (click)="reset()">Choose another file</button>
          </div>
          <p class="mt-3 text-[12px] text-[var(--fs-text-muted)]">Headings, bold and italic text, lists, tables, links and images are kept. Page headers and footers, text boxes, columns and exact Word fonts and spacing are not, so check the preview below.</p>
        </div>
        <div class="fs-print-area word-doc overflow-hidden rounded-[10px] border border-[var(--fs-border)] bg-white p-8 text-[14px] leading-relaxed text-gray-900 shadow-sm" data-testid="word-preview" [innerHTML]="html()"></div>
      }
    </app-utility-shell>
  `,
  styles: [`
    :host ::ng-deep .word-doc h1{font-size:1.8em;font-weight:700;margin:.6em 0 .3em}
    :host ::ng-deep .word-doc h2{font-size:1.5em;font-weight:700;margin:.6em 0 .3em}
    :host ::ng-deep .word-doc h3{font-size:1.25em;font-weight:700;margin:.6em 0 .3em}
    :host ::ng-deep .word-doc p{margin:.5em 0}
    :host ::ng-deep .word-doc ul{list-style:disc;margin:.5em 0 .5em 1.5em}
    :host ::ng-deep .word-doc ol{list-style:decimal;margin:.5em 0 .5em 1.5em}
    :host ::ng-deep .word-doc table{border-collapse:collapse;margin:.6em 0;max-width:100%}
    :host ::ng-deep .word-doc td,:host ::ng-deep .word-doc th{border:1px solid #9ca3af;padding:4px 8px;vertical-align:top}
    :host ::ng-deep .word-doc img{max-width:100%;height:auto}
    :host ::ng-deep .word-doc a{color:#1d4ed8;text-decoration:underline}
  `],
})
export class WordToPdfComponent {
  readonly html = signal('');
  readonly name = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly warnings = signal<string[]>([]);
  readonly hasDoc = computed(() => this.html().length > 0);

  async onFile(files: File[]): Promise<void> {
    const f = files[0];
    this.error.set('');
    this.busy.set(true);
    try {
      const mod = (await import('mammoth')) as unknown as { default?: typeof import('mammoth') } & typeof import('mammoth');
      const lib = mod.default ?? mod;
      const res = await lib.convertToHtml({ arrayBuffer: await f.arrayBuffer() });
      if (!res.value.trim()) {
        this.error.set('No readable content was found in this document.');
        return;
      }
      const msgs = [...new Set(res.messages.filter((m) => m.type === 'warning').map((m) => m.message))];
      this.warnings.set(msgs.length ? [`${msgs.length} item(s) could not be converted exactly, for example unsupported shapes or styles.`] : []);
      this.name.set(f.name);
      this.html.set(res.value);
    } catch {
      this.error.set('This file could not be read. Make sure it is a valid .docx file that is not password-protected.');
    } finally {
      this.busy.set(false);
    }
  }

  reset(): void {
    this.html.set('');
    this.name.set('');
    this.warnings.set([]);
  }

  print(): void {
    window.print();
  }
}
