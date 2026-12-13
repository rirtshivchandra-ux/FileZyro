import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { computeCompressionRatioPercent } from '@filesetu/processing-core';
import type { ProcessingProgress } from '@filesetu/shared-types';
import { BrowserPdfEngineService } from '../../core/services/browser-pdf-engine.service';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ProcessedResultItem,
  QueuedFileItem,
  ToolWorkspaceComponent,
} from '../../shared/components/tool-workspace.component';
import { downloadEntriesAsZip } from '../../shared/utils/zip-download';

@Component({
  selector: 'app-pdf-to-image',
  standalone: true,
  imports: [FormsModule, ToolWorkspaceComponent],
  template: `
    <app-tool-workspace
      title="PDF to JPG / PNG"
      subtitle="Render every page of your PDF into crisp JPG or PNG images directly in your browser using PDF.js."
      accept="application/pdf"
      acceptHint="Supports standard PDF files · Runs 100% locally in your browser"
      [multiple]="false"
      actionLabel="Render PDF Pages"
      executionMode="browser"
      [showComparison]="false"
      [canProcess]="files().length > 0"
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
      <div tool-settings class="space-y-4">
        <div>
          <span class="fs-label">Output Format</span>
          <div class="fs-segmented grid-cols-2" role="group" aria-label="Output image format">
            <button
              type="button"
              (click)="format.set('jpeg')"
              [attr.data-active]="format() === 'jpeg'"
              [attr.aria-pressed]="format() === 'jpeg'"
              class="fs-segmented-btn min-h-[34px]"
            >
              JPG (.jpg)
            </button>
            <button
              type="button"
              (click)="format.set('png')"
              [attr.data-active]="format() === 'png'"
              [attr.aria-pressed]="format() === 'png'"
              class="fs-segmented-btn min-h-[34px]"
            >
              PNG (.png)
            </button>
          </div>
        </div>

        <div>
          <div class="mb-1.5 flex items-center justify-between gap-2">
            <label for="pdfRenderScale" class="fs-label !mb-0">Render Resolution</label>
            <span class="fs-tag tabular-nums !text-[var(--fs-text)]">{{ scale() }}×</span>
          </div>
          <div class="fs-segmented grid-cols-3 mb-2" role="group" aria-label="Render scale presets">
            <button
              type="button"
              (click)="scale.set(1.5)"
              [attr.data-active]="scale() === 1.5"
              [attr.aria-pressed]="scale() === 1.5"
              class="fs-segmented-btn min-h-[32px] tabular-nums"
            >
              1.5×
            </button>
            <button
              type="button"
              (click)="scale.set(2)"
              [attr.data-active]="scale() === 2"
              [attr.aria-pressed]="scale() === 2"
              class="fs-segmented-btn min-h-[32px] tabular-nums"
            >
              2.0×
            </button>
            <button
              type="button"
              (click)="scale.set(3)"
              [attr.data-active]="scale() === 3"
              [attr.aria-pressed]="scale() === 3"
              class="fs-segmented-btn min-h-[32px] tabular-nums"
            >
              3.0×
            </button>
          </div>
          <select id="pdfRenderScale" [ngModel]="scale()" (ngModelChange)="scale.set(+$event)" class="fs-select">
            <option [value]="1.5">1.5× (Screen)</option>
            <option [value]="2">2.0× (High Clarity)</option>
            <option [value]="3">3.0× (Print)</option>
          </select>
        </div>
      </div>
    </app-tool-workspace>
  `,
})
export class PdfToImageComponent implements OnInit, OnDestroy {
  private readonly seo = inject(SeoService);
  private readonly pdfEngine = inject(BrowserPdfEngineService);
  private readonly toast = inject(ToastService);

  readonly format = signal<'jpeg' | 'png'>('jpeg');
  readonly scale = signal<number>(2);

  readonly files = signal<QueuedFileItem[]>([]);
  readonly results = signal<ProcessedResultItem[]>([]);
  readonly status = signal<'idle' | 'processing' | 'done' | 'error'>('idle');
  readonly progress = signal<ProcessingProgress | null>(null);
  readonly errorMessage = signal<string | null>(null);
  private abortController?: AbortController;

  ngOnInit(): void {
    this.seo.updatePageMeta({
      title: 'PDF to JPG & PNG Converter Online Free | FileZyro',
      description: 'Convert PDF pages to high-resolution JPG or PNG images in your browser.',
      path: '/pdf-to-jpg',
    });
  }

  ngOnDestroy(): void {
    for (const r of this.results()) if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
  }

  onFilesAdded(newFiles: File[]): void {
    const pdf = newFiles.find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (!pdf) return;
    this.reset();
    this.files.set([{ id: pdf.name, file: pdf, previewUrl: null }]);
  }

  async process(): Promise<void> {
    const item = this.files()[0];
    if (!item) return;
    this.abortController = new AbortController();
    this.status.set('processing');
    this.errorMessage.set(null);
    const start = performance.now();

    try {
      const rendered = await this.pdfEngine.pdfToImages(
        item.file,
        this.format(),
        this.scale(),
        {
          signal: this.abortController.signal,
          onProgress: (p) => this.progress.set(p),
        },
      );
      const elapsed = Math.round(performance.now() - start);
      const out: ProcessedResultItem[] = rendered.map((page, idx) => {
        const blob = new Blob([page.data as BlobPart], { type: page.mimeType });
        return {
          id: `${idx}-${page.fileName}`,
          sourceName: item.file.name,
          blob,
          previewUrl: URL.createObjectURL(blob),
          metadata: {
            fileName: page.fileName,
            mimeType: page.mimeType,
            format: this.format(),
            originalSizeBytes: item.file.size,
            outputSizeBytes: page.data.length,
            compressionRatioPercent: computeCompressionRatioPercent(item.file.size, page.data.length),
            outputDimensions: { width: page.width, height: page.height },
            processingLocation: 'browser',
            processingTimeMs: elapsed,
          },
        };
      });
      this.results.set(out);
      this.status.set('done');
      this.toast.show('success', 'Rendered PDF pages', `Exported ${out.length} image(s).`);
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        this.status.set('idle');
      } else {
        this.status.set('error');
        this.errorMessage.set((err as Error).message || 'PDF rendering failed.');
      }
    }
  }

  cancel(): void {
    this.abortController?.abort();
  }

  reset(): void {
    this.abortController?.abort();
    for (const r of this.results()) if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
    this.files.set([]);
    this.results.set([]);
    this.status.set('idle');
    this.progress.set(null);
    this.errorMessage.set(null);
  }

  async downloadZip(): Promise<void> {
    await downloadEntriesAsZip(
      this.results().map((r) => ({ fileName: r.metadata.fileName, data: r.blob })),
      'filezyro-pdf-pages.zip',
    );
  }
}
