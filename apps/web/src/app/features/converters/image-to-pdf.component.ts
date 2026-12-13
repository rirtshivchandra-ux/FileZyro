import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { PdfPageSizeName, ProcessingProgress } from '@filesetu/shared-types';
import { BrowserPdfEngineService } from '../../core/services/browser-pdf-engine.service';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ProcessedResultItem,
  QueuedFileItem,
  ToolWorkspaceComponent,
} from '../../shared/components/tool-workspace.component';

@Component({
  selector: 'app-image-to-pdf',
  standalone: true,
  imports: [FormsModule, ToolWorkspaceComponent],
  template: `
    <app-tool-workspace
      title="Images to PDF (JPG / PNG to PDF)"
      subtitle="Combine single or multiple JPG, PNG, or WebP images into a clean, print-ready PDF directly in your browser."
      accept="image/jpeg,image/png,image/webp"
      acceptHint="Supports JPG, PNG, WebP · Multiple images become ordered PDF pages"
      [multiple]="true"
      actionLabel="Create PDF"
      executionMode="browser"
      [showComparison]="false"
      [canProcess]="files().length > 0"
      [files]="files()"
      [results]="results()"
      [status]="status()"
      [progress]="progress()"
      [errorMessage]="errorMessage()"
      (filesAdded)="onFilesAdded($event)"
      (removeFile)="onRemoveFile($event)"
      (processRequested)="process()"
      (cancelRequested)="cancel()"
      (resetRequested)="reset()"
    >
      <div tool-settings class="space-y-4">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label for="pdfPageSize" class="fs-label">Page Size</label>
            <select id="pdfPageSize" [ngModel]="pageSize()" (ngModelChange)="pageSize.set($event)" class="fs-select">
              <option value="A4">A4</option>
              <option value="A3">A3</option>
              <option value="A5">A5</option>
              <option value="Letter">Letter</option>
              <option value="Legal">Legal</option>
              <option value="Custom">Custom (pt)</option>
            </select>
          </div>
          <div>
            <span class="fs-label">Orientation</span>
            <div class="fs-segmented grid-cols-2" role="group" aria-label="Page orientation">
              <button
                type="button"
                (click)="orientation.set('portrait')"
                [attr.data-active]="orientation() === 'portrait'"
                [attr.aria-pressed]="orientation() === 'portrait'"
                class="fs-segmented-btn min-h-[32px]"
              >
                Portrait
              </button>
              <button
                type="button"
                (click)="orientation.set('landscape')"
                [attr.data-active]="orientation() === 'landscape'"
                [attr.aria-pressed]="orientation() === 'landscape'"
                class="fs-segmented-btn min-h-[32px]"
              >
                Landscape
              </button>
            </div>
          </div>
        </div>

        @if (pageSize() === 'Custom') {
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="pdfCustomW" class="fs-label">Width (pt)</label>
              <input id="pdfCustomW" type="number" [ngModel]="customW()" (ngModelChange)="customW.set(+$event)" placeholder="Width (pt)" class="fs-input tabular-nums" />
            </div>
            <div>
              <label for="pdfCustomH" class="fs-label">Height (pt)</label>
              <input id="pdfCustomH" type="number" [ngModel]="customH()" (ngModelChange)="customH.set(+$event)" placeholder="Height (pt)" class="fs-input tabular-nums" />
            </div>
          </div>
        }

        <div class="rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-bg)] p-3 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <label for="pdfMarginPt" class="fs-label !mb-0">Page Margin</label>
            <span class="fs-tag tabular-nums !text-[var(--fs-text)]">{{ marginPt() }} pt</span>
          </div>
          <input id="pdfMarginPt" type="range" min="0" max="72" [ngModel]="marginPt()" (ngModelChange)="marginPt.set(+$event)" class="fs-range" />
          <div class="flex justify-between text-[11px] text-[var(--fs-text-muted)] tabular-nums">
            <span>0 pt (Full bleed)</span>
            <span>72 pt (1 inch)</span>
          </div>
        </div>
      </div>
    </app-tool-workspace>
  `,
})
export class ImageToPdfComponent implements OnInit, OnDestroy {
  private readonly seo = inject(SeoService);
  private readonly pdfEngine = inject(BrowserPdfEngineService);
  private readonly toast = inject(ToastService);

  readonly pageSize = signal<PdfPageSizeName>('A4');
  readonly orientation = signal<'portrait' | 'landscape'>('portrait');
  readonly marginPt = signal<number>(24);
  readonly customW = signal<number>(595);
  readonly customH = signal<number>(842);

  readonly files = signal<QueuedFileItem[]>([]);
  readonly results = signal<ProcessedResultItem[]>([]);
  readonly status = signal<'idle' | 'processing' | 'done' | 'error'>('idle');
  readonly progress = signal<ProcessingProgress | null>(null);
  readonly errorMessage = signal<string | null>(null);
  private abortController?: AbortController;

  ngOnInit(): void {
    this.seo.updatePageMeta({
      title: 'JPG & PNG to PDF Converter Online Free | FileZyro',
      description: 'Convert single or multiple JPG and PNG images into A4, A3, Letter, or custom PDFs locally.',
      path: '/jpg-to-pdf',
    });
  }

  ngOnDestroy(): void {
    for (const f of this.files()) if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
  }

  onFilesAdded(newFiles: File[]): void {
    const imgs = newFiles.filter((f) => f.type.startsWith('image/'));
    if (imgs.length === 0) return;
    const items = imgs.map((file) => ({
      id: `${file.name}-${Date.now()}-${Math.random()}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    this.files.update((cur) => [...cur, ...items]);
  }

  onRemoveFile(id: string): void {
    this.files.update((list) => list.filter((i) => i.id !== id));
  }

  async process(): Promise<void> {
    if (this.files().length === 0) return;
    this.abortController = new AbortController();
    this.status.set('processing');
    this.errorMessage.set(null);

    try {
      const res = await this.pdfEngine.imagesToPdf(
        this.files().map((f) => f.file),
        {
          pageSize: this.pageSize(),
          orientation: this.orientation(),
          marginPt: this.marginPt(),
          customWidthPt: this.customW(),
          customHeightPt: this.customH(),
        },
        {
          signal: this.abortController.signal,
          onProgress: (p) => this.progress.set(p),
        },
      );
      const blob = new Blob([res.data as BlobPart], { type: 'application/pdf' });
      this.results.set([
        {
          id: 'pdf-out',
          sourceName: 'images',
          blob,
          previewUrl: null,
          metadata: res.metadata,
        },
      ]);
      this.status.set('done');
      this.toast.show('success', 'PDF created', `${res.metadata.pageCount} page(s) generated locally.`);
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        this.status.set('idle');
      } else {
        this.status.set('error');
        this.errorMessage.set((err as Error).message || 'PDF creation failed.');
      }
    }
  }

  cancel(): void {
    this.abortController?.abort();
  }

  reset(): void {
    this.abortController?.abort();
    for (const f of this.files()) if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    this.files.set([]);
    this.results.set([]);
    this.status.set('idle');
    this.progress.set(null);
    this.errorMessage.set(null);
  }
}
