import { Component, ElementRef, computed, inject, input, model, output, signal, viewChild } from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { highlightJson } from '../utils/json-highlight';
import { ToastService } from '../../core/services/toast.service';

/**
 * Code editor for JSON: line numbers, syntax highlighting, drag-and-drop and file upload.
 * A transparent textarea sits over a highlighted copy of the text, so native editing, selection
 * and mobile keyboards keep working.
 */
@Component({
  selector: 'app-json-editor',
  standalone: true,
  template: `
    <div class="flex flex-wrap items-center gap-2 pb-2">
      <span class="text-[12.5px] font-semibold text-[var(--fs-text)]">{{ title() }}</span>
      <span class="text-[12px] text-[var(--fs-text-muted)]" aria-live="polite">{{ stats() }}</span>
      <div class="ml-auto flex flex-wrap items-center gap-1.5">
        <ng-content select="[editor-actions]" />
        @if (allowUpload() && !readonly()) {
          <label class="fs-btn fs-btn-secondary fs-btn-sm cursor-pointer">
            <input type="file" class="sr-only" [accept]="accept()" (change)="onPick($event)" />
            Upload file
          </label>
        }
      </div>
    </div>
    <div
      class="je relative flex overflow-hidden rounded-[10px] border bg-[var(--fs-surface)]"
      [class.je-drag]="dragging()"
      [style.height.px]="height()"
      [style.border-color]="error() ? 'var(--fs-danger, #dc2626)' : dragging() ? 'var(--fs-primary)' : 'var(--fs-border)'"
      (dragover)="onDragOver($event)"
      (dragleave)="dragging.set(false)"
      (drop)="onDrop($event)"
    >
      <pre #gutter class="je-gutter" aria-hidden="true">{{ lineNumbers() }}</pre>
      <div class="relative min-w-0 flex-1">
        <pre #hl class="je-layer je-hl" aria-hidden="true" [innerHTML]="html()"></pre>
        <textarea
          #ta
          class="je-layer je-ta"
          spellcheck="false"
          autocomplete="off"
          autocapitalize="off"
          wrap="off"
          [readOnly]="readonly()"
          [attr.aria-label]="title()"
          [attr.aria-invalid]="error() ? 'true' : null"
          [placeholder]="placeholder()"
          [value]="value()"
          (input)="onInput($event)"
          (scroll)="sync()"
        ></textarea>
      </div>
      @if (dragging()) {
        <div class="pointer-events-none absolute inset-0 flex items-center justify-center bg-[var(--fs-primary-muted)]/70 text-[13px] font-semibold text-[var(--fs-primary)]">Drop the file to load it</div>
      }
    </div>
    @if (error()) {
      <p class="mt-1.5 text-[12.5px] text-[var(--fs-danger,#dc2626)]" role="alert" data-testid="json-error">{{ error() }}</p>
    }
  `,
  styles: [`
    .je{font:12.5px/20px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
    .je-gutter{margin:0;padding:8px 8px 8px 10px;min-width:3rem;text-align:right;overflow:hidden;white-space:pre;color:var(--fs-text-subtle,#94a3b8);background:var(--fs-bg,#f8fafc);border-right:1px solid var(--fs-border,#e2e8f0);user-select:none;font:inherit}
    .je-layer{position:absolute;inset:0;margin:0;padding:8px;font:inherit;white-space:pre;tab-size:2;border:0;width:100%;height:100%}
    .je-hl{overflow:hidden;pointer-events:none;color:var(--fs-text,#0f172a)}
    .je-ta{resize:none;overflow:auto;background:transparent;color:transparent;caret-color:var(--fs-text,#0f172a);outline:none}
    .je-ta::placeholder{color:var(--fs-text-subtle,#94a3b8)}
    .je-ta:focus-visible{outline:2px solid var(--fs-primary);outline-offset:-2px}
    :host ::ng-deep .j-key{color:#7c3aed}
    :host ::ng-deep .j-str{color:#047857}
    :host ::ng-deep .j-num{color:#b45309}
    :host ::ng-deep .j-bool{color:#be123c}
    :host ::ng-deep .j-null{color:#64748b;font-style:italic}
  `],
})
export class JsonEditorComponent {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly toast = inject(ToastService);
  private readonly ta = viewChild.required<ElementRef<HTMLTextAreaElement>>('ta');
  private readonly hl = viewChild.required<ElementRef<HTMLElement>>('hl');
  private readonly gutter = viewChild.required<ElementRef<HTMLElement>>('gutter');

  readonly value = model('');
  readonly title = input('JSON');
  readonly placeholder = input('');
  readonly readonly = input(false);
  readonly height = input(380);
  readonly error = input('');
  readonly allowUpload = input(true);
  readonly accept = input('.json,.txt,application/json,text/plain');
  readonly maxFileMb = input(10);
  readonly fileLoaded = output<string>();
  readonly dragging = signal(false);

  /** Highlighting is built from fully escaped text, so it is safe to bypass the sanitizer (which would be slow on big inputs). */
  readonly html = computed<SafeHtml>(() => this.sanitizer.bypassSecurityTrustHtml(highlightJson(this.value())));
  private readonly lineCount = computed(() => {
    const v = this.value();
    let n = 1;
    for (let i = v.indexOf('\n'); i !== -1; i = v.indexOf('\n', i + 1)) n++;
    return n;
  });
  readonly lineNumbers = computed(() => {
    const n = Math.min(this.lineCount(), 200_000);
    let s = '1';
    for (let i = 2; i <= n; i++) s += '\n' + i;
    return s;
  });
  readonly stats = computed(() => {
    const v = this.value();
    if (!v) return '';
    const kb = new Blob([v]).size / 1024;
    return `${this.lineCount().toLocaleString('en-US')} lines · ${kb < 1024 ? kb.toFixed(1) + ' KB' : (kb / 1024).toFixed(2) + ' MB'}`;
  });

  onInput(e: Event): void {
    this.value.set((e.target as HTMLTextAreaElement).value);
    this.sync();
  }

  sync(): void {
    const t = this.ta().nativeElement;
    const h = this.hl().nativeElement;
    h.scrollTop = t.scrollTop;
    h.scrollLeft = t.scrollLeft;
    this.gutter().nativeElement.scrollTop = t.scrollTop;
  }

  onDragOver(e: DragEvent): void {
    if (this.readonly() || !this.allowUpload()) return;
    e.preventDefault();
    this.dragging.set(true);
  }

  onDrop(e: DragEvent): void {
    if (this.readonly() || !this.allowUpload()) return;
    e.preventDefault();
    this.dragging.set(false);
    const f = e.dataTransfer?.files?.[0];
    if (f) this.load(f);
  }

  onPick(e: Event): void {
    const el = e.target as HTMLInputElement;
    const f = el.files?.[0];
    if (f) this.load(f);
    el.value = '';
  }

  private load(f: File): void {
    if (!/\.(json|txt)$/i.test(f.name) && !/json|text\/plain/.test(f.type)) {
      this.toast.show('warning', 'Unsupported file', `${f.name} is not a JSON file. Choose a .json file.`);
      return;
    }
    if (f.size === 0) {
      this.toast.show('warning', 'Empty file', `${f.name} is empty.`);
      return;
    }
    if (f.size > this.maxFileMb() * 1024 * 1024) {
      this.toast.show('warning', 'File too large', `${f.name} is larger than ${this.maxFileMb()} MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '').replace(/^\uFEFF/, '');
      this.value.set(text);
      this.fileLoaded.emit(f.name);
    };
    reader.onerror = () => this.toast.show('error', 'Could not read the file', 'Try again or paste the JSON instead.');
    reader.readAsText(f);
  }
}
