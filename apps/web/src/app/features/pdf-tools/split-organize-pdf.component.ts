import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { computeCompressionRatioPercent } from '@filesetu/processing-core';
import type { PdfPageSizeName, ProcessingProgress } from '@filesetu/shared-types';
import {
  LucideCopyPlus,
  LucideEye,
  LucideRedo2,
  LucideRotateCw,
  LucideTrash2,
  LucideUndo2,
  LucideX,
} from '../../shared/icons/lucide-icons';
import {
  BrowserPdfEngineService,
  RenderedPdfPageThumb,
} from '../../core/services/browser-pdf-engine.service';
import { PendingFilesService } from '../../core/services/pending-files.service';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ProcessedResultItem,
  QueuedFileItem,
  ToolWorkspaceComponent,
} from '../../shared/components/tool-workspace.component';
import { downloadEntriesAsZip } from '../../shared/utils/zip-download';

interface OrganizerPageState extends RenderedPdfPageThumb {
  uid: string;
  selected: boolean;
}

@Component({
  selector: 'app-split-organize-pdf',
  standalone: true,
  imports: [
    FormsModule,
    CdkDropList,
    CdkDrag,
    ToolWorkspaceComponent,
    LucideRotateCw,
    LucideTrash2,
    LucideCopyPlus,
    LucideEye,
    LucideUndo2,
    LucideRedo2,
    LucideX,
  ],
  template: `
    <app-tool-workspace
      title="Split & Organize PDF"
      subtitle="Visually reorder, rotate, delete, duplicate, extract, resize, number, watermark, or split PDF pages locally."
      accept="application/pdf"
      acceptHint="Upload a PDF to view page thumbnails and organize visually"
      [multiple]="false"
      [actionLabel]="actionLabel()"
      executionMode="browser"
      [showComparison]="false"
      [canProcess]="files().length > 0 && pages().length > 0"
      [files]="files()"
      [results]="results()"
      [status]="status()"
      [progress]="progress()"
      [errorMessage]="errorMessage()"
      (filesAdded)="onFilesAdded($event)"
      (removeFile)="reset()"
      (processRequested)="process()"
      (cancelRequested)="cancel()"
      (resetRequested)="reset()"
      (downloadAllZipRequested)="downloadZip()"
    >
      <div tool-preview class="space-y-3">
        <!-- Organizer Toolbar -->
        <div class="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--fs-border)] bg-[var(--fs-bg)] px-3 py-2">
          <div class="flex items-center gap-2 text-[12px] font-medium text-[var(--fs-text)] tabular-nums">
            <span>{{ pages().length }} Pages</span>
            @if (selectedCount() > 0) {
              <span class="fs-tag !text-[var(--fs-primary)] !border-[var(--fs-primary-border)] !bg-[var(--fs-primary-muted)]">
                {{ selectedCount() }} selected
              </span>
            }
          </div>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              [disabled]="undoStack().length === 0"
              (click)="undo()"
              class="fs-btn fs-btn-secondary fs-btn-sm"
              aria-label="Undo page edit"
            >
              <svg lucideUndo2 [size]="12"></svg>
              <span>Undo</span>
            </button>
            <button
              type="button"
              [disabled]="redoStack().length === 0"
              (click)="redo()"
              class="fs-btn fs-btn-secondary fs-btn-sm"
              aria-label="Redo page edit"
            >
              <svg lucideRedo2 [size]="12"></svg>
              <span>Redo</span>
            </button>
          </div>
        </div>

        @if (loadingThumbs()) {
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            @for (sk of [1, 2, 3]; track sk) {
              <div class="h-44 animate-pulse rounded-[8px] bg-[var(--fs-surface-subtle)]"></div>
            }
          </div>
        } @else {
          <div
            cdkDropList
            cdkDropListOrientation="mixed"
            (cdkDropListDropped)="onDropPage($event)"
            class="grid grid-cols-2 gap-3 sm:grid-cols-3"
          >
            @for (p of pages(); track p.uid; let idx = $index) {
              <div
                cdkDrag
                class="group relative flex flex-col rounded-[8px] border bg-[var(--fs-surface)] p-2 transition-colors cursor-move"
                [style.border-color]="p.selected ? 'var(--fs-primary)' : 'var(--fs-border)'"
                [style.background-color]="p.selected ? 'var(--fs-primary-muted)' : 'var(--fs-surface)'"
              >
                <div class="mb-1.5 flex items-center justify-between">
                  <label class="inline-flex items-center gap-1.5 text-[11px] font-medium tabular-nums text-[var(--fs-text)] cursor-pointer">
                    <input
                      type="checkbox"
                      [checked]="p.selected"
                      (change)="toggleSelect(p.uid)"
                      class="h-3.5 w-3.5 rounded accent-[var(--fs-primary)]"
                    />
                    <span>#{{ idx + 1 }} (p.{{ p.pageNumber }})</span>
                  </label>
                  <button
                    type="button"
                    (click)="previewPage.set(p)"
                    class="rounded-[5px] p-1 text-[var(--fs-text-subtle)] hover:bg-[var(--fs-surface-subtle)] hover:text-[var(--fs-text)]"
                    aria-label="Preview page"
                  >
                    <svg lucideEye [size]="13"></svg>
                  </button>
                </div>

                <div class="flex h-36 items-center justify-center overflow-hidden rounded-[6px] bg-[var(--fs-canvas)]">
                  <img
                    [src]="p.dataUrl"
                    [alt]="'Page ' + p.pageNumber"
                    class="max-h-full max-w-full object-contain transition-transform duration-150"
                    [style.transform]="'rotate(' + p.rotation + 'deg)'"
                  />
                </div>

                <div class="mt-2 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    (click)="rotatePage(p.uid)"
                    class="fs-btn fs-btn-secondary !h-7 flex-1 !px-0"
                    aria-label="Rotate page 90 degrees"
                  >
                    <svg lucideRotateCw [size]="12"></svg>
                  </button>
                  <button
                    type="button"
                    (click)="duplicatePage(p.uid)"
                    class="fs-btn fs-btn-secondary !h-7 flex-1 !px-0"
                    aria-label="Duplicate page"
                  >
                    <svg lucideCopyPlus [size]="12"></svg>
                  </button>
                  <button
                    type="button"
                    (click)="deletePage(p.uid)"
                    class="fs-btn fs-btn-secondary !h-7 flex-1 !px-0 hover:!text-[var(--fs-danger)]"
                    aria-label="Delete page"
                  >
                    <svg lucideTrash2 [size]="12"></svg>
                  </button>
                </div>
              </div>
            }
          </div>
        }
      </div>

      <div tool-settings class="space-y-4">
        <div>
          <label class="fs-label">Action Mode</label>
          <select [ngModel]="operationMode()" (ngModelChange)="operationMode.set($event)" class="fs-select">
            <option value="organize">Save Organized PDF (Order / Rotate / Delete / Resize)</option>
            <option value="extract-selected">Extract Selected Pages Only</option>
            <option value="split-ranges">Split by Ranges (e.g. 1-2; 3-4)</option>
            <option value="split-every-n">Split Every N Pages</option>
            <option value="split-single">Split into Individual Page PDFs</option>
          </select>
        </div>

        @if (operationMode() === 'split-ranges') {
          <div>
            <label class="fs-label">Page Ranges (semicolon-separated parts)</label>
            <input type="text" [ngModel]="splitRanges()" (ngModelChange)="splitRanges.set($event)" placeholder="1-2; 3-5" class="fs-input tabular-nums" />
          </div>
        } @else if (operationMode() === 'split-every-n') {
          <div>
            <label class="fs-label">Pages per Split File</label>
            <input type="number" min="1" [ngModel]="everyN()" (ngModelChange)="everyN.set(+$event)" class="fs-input tabular-nums" />
          </div>
        }

        @if (operationMode() === 'organize' || operationMode() === 'extract-selected') {
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="fs-label">Resize Page Size</label>
              <select [ngModel]="resizePageSize()" (ngModelChange)="resizePageSize.set($event)" class="fs-select">
                <option value="keep">Keep Original</option>
                <option value="A3">A3</option>
                <option value="A4">A4</option>
                <option value="A5">A5</option>
                <option value="Letter">Letter</option>
                <option value="Legal">Legal</option>
                <option value="Custom">Custom (pt)</option>
              </select>
            </div>
            <div>
              <label class="fs-label">Page Numbers</label>
              <select [ngModel]="pageNumberPos()" (ngModelChange)="pageNumberPos.set($event)" class="fs-select">
                <option value="none">None</option>
                <option value="bottom-center">Bottom Center</option>
                <option value="bottom-right">Bottom Right</option>
                <option value="top-right">Top Right</option>
              </select>
            </div>
          </div>

          @if (resizePageSize() === 'Custom') {
            <div class="grid grid-cols-2 gap-2">
              <input type="number" [ngModel]="customW()" (ngModelChange)="customW.set(+$event)" placeholder="Width (pt)" class="fs-input !h-8 !text-[12px] tabular-nums" />
              <input type="number" [ngModel]="customH()" (ngModelChange)="customH.set(+$event)" placeholder="Height (pt)" class="fs-input !h-8 !text-[12px] tabular-nums" />
            </div>
          }

          <div>
            <label class="fs-label">Optional Watermark Text</label>
            <input type="text" [ngModel]="watermarkText()" (ngModelChange)="watermarkText.set($event)" placeholder="e.g. CONFIDENTIAL" class="fs-input" />
          </div>
        }

        <p class="rounded-[8px] border border-[var(--fs-border)] bg-[var(--fs-bg)] p-3 text-[11.5px] leading-relaxed text-[var(--fs-text-muted)]">
          Powered by pdf-lib &amp; PDF.js. Advanced deep PDF compression, encryption, and Office conversions are designed behind extensible adapters for a future phase.
        </p>
      </div>
    </app-tool-workspace>

    <!-- Page Preview Modal -->
    @if (previewPage(); as p) {
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" (click)="previewPage.set(null)">
        <div class="fs-popover max-w-2xl w-full p-4 space-y-3 animate-fs-enter" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between border-b border-[var(--fs-border)] pb-2.5">
            <p class="text-[13px] font-semibold text-[var(--fs-text)]">Page {{ p.pageNumber }} Preview</p>
            <button type="button" (click)="previewPage.set(null)" class="rounded-[6px] p-1 text-[var(--fs-text-subtle)] hover:bg-[var(--fs-surface-subtle)]">
              <svg lucideX [size]="16"></svg>
            </button>
          </div>
          <div class="flex max-h-[70vh] items-center justify-center overflow-auto rounded-[8px] bg-[var(--fs-canvas)] p-4">
            <img [src]="p.dataUrl" [alt]="'Preview page ' + p.pageNumber" class="max-h-[62vh] object-contain" [style.transform]="'rotate(' + p.rotation + 'deg)'" />
          </div>
        </div>
      </div>
    }
  `,
})
export class SplitOrganizePdfComponent implements OnInit {
  private readonly seo = inject(SeoService);
  private readonly pdfEngine = inject(BrowserPdfEngineService);
  private readonly pendingFiles = inject(PendingFilesService);
  private readonly toast = inject(ToastService);

  readonly operationMode = signal<
    'organize' | 'extract-selected' | 'split-ranges' | 'split-every-n' | 'split-single'
  >('organize');
  readonly splitRanges = signal('1-1');
  readonly everyN = signal(1);
  readonly resizePageSize = signal<'keep' | PdfPageSizeName>('keep');
  readonly customW = signal(595);
  readonly customH = signal(842);
  readonly pageNumberPos = signal<'none' | 'bottom-center' | 'bottom-right' | 'top-right'>('none');
  readonly watermarkText = signal('');

  readonly files = signal<QueuedFileItem[]>([]);
  readonly pages = signal<OrganizerPageState[]>([]);
  readonly undoStack = signal<OrganizerPageState[][]>([]);
  readonly redoStack = signal<OrganizerPageState[][]>([]);
  readonly loadingThumbs = signal(false);
  readonly previewPage = signal<OrganizerPageState | null>(null);

  readonly results = signal<ProcessedResultItem[]>([]);
  readonly status = signal<'idle' | 'processing' | 'done' | 'error'>('idle');
  readonly progress = signal<ProcessingProgress | null>(null);
  readonly errorMessage = signal<string | null>(null);
  private abortController?: AbortController;

  readonly selectedCount = computed(() => this.pages().filter((p) => p.selected).length);
  readonly actionLabel = computed(() => {
    switch (this.operationMode()) {
      case 'extract-selected':
        return 'Extract Selected Pages';
      case 'split-ranges':
      case 'split-every-n':
      case 'split-single':
        return 'Split PDF';
      default:
        return 'Export Organized PDF';
    }
  });

  ngOnInit(): void {
    this.seo.updatePageMeta({
      title: 'Split & Organize PDF Pages Visually | FileZyro',
      description: 'Reorder, rotate, delete, duplicate, split, resize, number, and watermark PDF pages in your browser.',
      path: '/split-pdf',
    });
    const transferred = this.pendingFiles.consumeFiles();
    if (transferred.length > 0) void this.onFilesAdded(transferred);
  }

  async onFilesAdded(newFiles: File[]): Promise<void> {
    const pdf = newFiles.find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (!pdf) return;
    this.reset();
    this.files.set([{ id: pdf.name, file: pdf, previewUrl: null }]);
    this.loadingThumbs.set(true);
    try {
      const thumbs = await this.pdfEngine.renderThumbnails(pdf, 0.4);
      this.pages.set(
        thumbs.map((t, i) => ({
          ...t,
          uid: `${t.pageIndex}-${i}-${Date.now()}`,
          selected: false,
        })),
      );
      if (thumbs.length >= 2) {
        this.splitRanges.set(`1-1; 2-${thumbs.length}`);
      }
    } catch (err) {
      this.toast.show('error', 'Could not render PDF', (err as Error).message);
    } finally {
      this.loadingThumbs.set(false);
    }
  }

  private pushHistory(): void {
    this.undoStack.update((s) => [...s.slice(-19), this.pages().map((p) => ({ ...p }))]);
    this.redoStack.set([]);
  }

  undo(): void {
    const stack = this.undoStack();
    if (stack.length === 0) return;
    const prev = stack[stack.length - 1];
    this.redoStack.update((r) => [...r, this.pages().map((p) => ({ ...p }))]);
    this.undoStack.set(stack.slice(0, -1));
    this.pages.set(prev);
  }

  redo(): void {
    const stack = this.redoStack();
    if (stack.length === 0) return;
    const next = stack[stack.length - 1];
    this.undoStack.update((u) => [...u, this.pages().map((p) => ({ ...p }))]);
    this.redoStack.set(stack.slice(0, -1));
    this.pages.set(next);
  }

  onDropPage(event: CdkDragDrop<OrganizerPageState[]>): void {
    if (event.previousIndex === event.currentIndex) return;
    this.pushHistory();
    this.pages.update((list) => {
      const copy = [...list];
      moveItemInArray(copy, event.previousIndex, event.currentIndex);
      return copy;
    });
  }

  toggleSelect(uid: string): void {
    this.pages.update((list) =>
      list.map((p) => (p.uid === uid ? { ...p, selected: !p.selected } : p)),
    );
  }

  rotatePage(uid: string): void {
    this.pushHistory();
    this.pages.update((list) =>
      list.map((p) => (p.uid === uid ? { ...p, rotation: (p.rotation + 90) % 360 } : p)),
    );
  }

  duplicatePage(uid: string): void {
    this.pushHistory();
    this.pages.update((list) => {
      const idx = list.findIndex((p) => p.uid === uid);
      if (idx === -1) return list;
      const clone: OrganizerPageState = {
        ...list[idx],
        uid: `${list[idx].pageIndex}-dup-${Date.now()}-${Math.random()}`,
        selected: false,
      };
      const copy = [...list];
      copy.splice(idx + 1, 0, clone);
      return copy;
    });
  }

  deletePage(uid: string): void {
    if (this.pages().length <= 1) {
      this.toast.show('warning', 'Cannot delete last page', 'A PDF must retain at least 1 page.');
      return;
    }
    this.pushHistory();
    this.pages.update((list) => list.filter((p) => p.uid !== uid));
  }

  async process(): Promise<void> {
    const item = this.files()[0];
    if (!item) return;
    this.abortController = new AbortController();
    this.status.set('processing');
    this.errorMessage.set(null);
    const start = performance.now();

    try {
      const mode = this.operationMode();
      if (mode === 'split-ranges' || mode === 'split-every-n' || mode === 'split-single') {
        const splitMode =
          mode === 'split-ranges'
            ? 'ranges'
            : mode === 'split-every-n'
              ? 'every-n-pages'
              : 'single-pages';
        const parts = await this.pdfEngine.splitByRanges(
          item.file,
          this.splitRanges(),
          splitMode,
          this.everyN(),
        );
        const elapsed = Math.round(performance.now() - start);
        this.results.set(
          parts.map((part, idx) => ({
            id: `${idx}-${part.fileName}`,
            sourceName: item.file.name,
            blob: new Blob([part.data as BlobPart], { type: 'application/pdf' }),
            previewUrl: null,
            metadata: {
              fileName: part.fileName,
              mimeType: 'application/pdf',
              format: 'pdf',
              originalSizeBytes: item.file.size,
              outputSizeBytes: part.data.length,
              compressionRatioPercent: computeCompressionRatioPercent(item.file.size, part.data.length),
              pageCount: part.pageCount,
              processingLocation: 'browser',
              processingTimeMs: elapsed,
            },
          })),
        );
      } else {
        const chosenPages =
          mode === 'extract-selected'
            ? this.pages().filter((p) => p.selected)
            : this.pages();

        if (chosenPages.length === 0) {
          throw new Error('Select at least one page checkbox to extract.');
        }

        const resizeTo =
          this.resizePageSize() === 'keep'
            ? undefined
            : {
                pageSize: this.resizePageSize() as PdfPageSizeName,
                customW: this.customW(),
                customH: this.customH(),
              };

        const res = await this.pdfEngine.extractOrOrganizePdf(
          item.file,
          {
            pages: chosenPages.map((p) => ({
              sourcePageIndex: p.pageIndex,
              rotation: (p.rotation as 0 | 90 | 180 | 270) || 0,
            })),
            addPageNumbers: this.pageNumberPos() !== 'none',
            pageNumberPosition:
              this.pageNumberPos() === 'none'
                ? undefined
                : (this.pageNumberPos() as 'bottom-center' | 'bottom-right' | 'top-right'),
            watermarkText: this.watermarkText() || undefined,
          },
          resizeTo,
          {
            signal: this.abortController.signal,
            onProgress: (p) => this.progress.set(p),
          },
        );
        this.results.set([
          {
            id: 'organized',
            sourceName: item.file.name,
            blob: new Blob([res.data as BlobPart], { type: 'application/pdf' }),
            previewUrl: null,
            metadata: res.metadata,
          },
        ]);
      }

      this.status.set('done');
      this.toast.show('success', 'PDF processing complete');
    } catch (err) {
      this.status.set('error');
      this.errorMessage.set((err as Error).message || 'PDF operation failed.');
    }
  }

  cancel(): void {
    this.abortController?.abort();
  }

  reset(): void {
    this.abortController?.abort();
    this.files.set([]);
    this.pages.set([]);
    this.undoStack.set([]);
    this.redoStack.set([]);
    this.results.set([]);
    this.status.set('idle');
    this.progress.set(null);
    this.errorMessage.set(null);
  }

  async downloadZip(): Promise<void> {
    await downloadEntriesAsZip(
      this.results().map((r) => ({ fileName: r.metadata.fileName, data: r.blob })),
      'filezyro-split-pdfs.zip',
    );
  }
}
