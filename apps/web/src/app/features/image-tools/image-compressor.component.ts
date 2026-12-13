import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import type { ImageOutputFormat, MeasurementUnit, ProcessingProgress } from '@filesetu/shared-types';
import { BrowserImageEngineService } from '../../core/services/browser-image-engine.service';
import { FileProcessingApiService } from '../../core/services/file-processing-api.service';
import { PendingFilesService } from '../../core/services/pending-files.service';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ProcessedResultItem,
  QueuedFileItem,
  ToolWorkspaceComponent,
} from '../../shared/components/tool-workspace.component';
import { downloadEntriesAsZip } from '../../shared/utils/zip-download';

@Component({
  selector: 'app-image-compressor',
  standalone: true,
  imports: [FormsModule, ToolWorkspaceComponent],
  template: `
    <app-tool-workspace
      [title]="pageTitle()"
      [subtitle]="pageSubtitle()"
      accept="image/jpeg,image/png,image/webp,image/avif,image/tiff"
      acceptHint="Supports JPEG, PNG, WebP, AVIF, TIFF · Iterative Sharp optimization"
      [multiple]="true"
      actionLabel="Compress & Optimize"
      [executionMode]="compressionMode() === 'target' ? 'server' : 'browser'"
      [canProcess]="files().length > 0"
      [files]="files()"
      [results]="results()"
      [status]="status()"
      [progress]="progress()"
      [errorMessage]="errorMessage()"
      (filesAdded)="onFilesAdded($event)"
      (removeFile)="onRemoveFile($event)"
      (processRequested)="processAll()"
      (cancelRequested)="cancel()"
      (resetRequested)="reset()"
      (downloadAllZipRequested)="downloadZip()"
    >
      <div tool-settings class="space-y-4">
        <!-- Mode toggle -->
        <div class="fs-segmented grid-cols-2">
          <button
            type="button"
            (click)="compressionMode.set('target')"
            [attr.data-active]="compressionMode() === 'target'"
            class="fs-segmented-btn"
          >
            Target KB / MB (Exact)
          </button>
          <button
            type="button"
            (click)="compressionMode.set('quality')"
            [attr.data-active]="compressionMode() === 'quality'"
            class="fs-segmented-btn"
          >
            Quality Slider (Local)
          </button>
        </div>

        @if (compressionMode() === 'target') {
          <!-- Quick Presets -->
          <div>
            <span class="fs-label">Target Size Presets</span>
            <div class="grid grid-cols-5 gap-1.5">
              @for (p of presetsKb; track p.kb) {
                <button
                  type="button"
                  (click)="applyPreset(p.kb)"
                  class="rounded-[6px] border py-1.5 text-[11px] font-medium tabular-nums transition-colors"
                  [style.border-color]="maxSizeKb() === p.kb ? 'var(--fs-primary)' : 'var(--fs-border)'"
                  [style.background-color]="maxSizeKb() === p.kb ? 'var(--fs-primary-muted)' : 'var(--fs-surface)'"
                  [style.color]="maxSizeKb() === p.kb ? 'var(--fs-primary)' : 'var(--fs-text-muted)'"
                >
                  {{ p.label }}
                </button>
              }
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="minKb" class="fs-label">Min Size (KB)</label>
              <input
                id="minKb"
                type="number"
                min="1"
                [ngModel]="minSizeKb()"
                (ngModelChange)="minSizeKb.set($event ? +$event : null)"
                placeholder="Optional"
                class="fs-input tabular-nums"
              />
            </div>
            <div>
              <label for="maxKb" class="fs-label">Max Size (KB)</label>
              <input
                id="maxKb"
                type="number"
                min="1"
                [ngModel]="maxSizeKb()"
                (ngModelChange)="maxSizeKb.set(+$event)"
                class="fs-input tabular-nums"
              />
            </div>
          </div>

          <!-- Optional Dimension Overrides -->
          <div class="rounded-[8px] border border-[var(--fs-border)] bg-[var(--fs-bg)] p-3 space-y-2.5">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-[var(--fs-text-subtle)]">
              Optional Dimensions &amp; Format
            </p>
            <div class="grid grid-cols-3 gap-2">
              <input
                type="number"
                step="any"
                placeholder="Width"
                [ngModel]="optWidth()"
                (ngModelChange)="optWidth.set($event ? +$event : null)"
                class="fs-input !h-8 !text-[12px] tabular-nums"
              />
              <input
                type="number"
                step="any"
                placeholder="Height"
                [ngModel]="optHeight()"
                (ngModelChange)="optHeight.set($event ? +$event : null)"
                class="fs-input !h-8 !text-[12px] tabular-nums"
              />
              <select
                [ngModel]="unit()"
                (ngModelChange)="unit.set($event)"
                class="fs-select !h-8 !text-[12px]"
              >
                <option value="px">px</option>
                <option value="cm">cm</option>
                <option value="mm">mm</option>
                <option value="in">in</option>
              </select>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="DPI (e.g. 300)"
                [ngModel]="dpi()"
                (ngModelChange)="dpi.set($event ? +$event : null)"
                class="fs-input !h-8 !text-[12px] tabular-nums"
              />
              <select
                [ngModel]="format()"
                (ngModelChange)="format.set($event)"
                class="fs-select !h-8 !text-[12px]"
              >
                <option value="jpeg">JPEG</option>
                <option value="webp">WebP</option>
                <option value="png">PNG</option>
                <option value="avif">AVIF</option>
              </select>
            </div>
          </div>

          <div class="space-y-2">
            <label class="flex items-center gap-2 text-[12.5px] font-medium text-[var(--fs-text)] cursor-pointer">
              <input
                type="checkbox"
                [ngModel]="maintainAspectRatio()"
                (ngModelChange)="maintainAspectRatio.set($event)"
                class="h-4 w-4 rounded accent-[var(--fs-primary)]"
              />
              <span>Maintain aspect ratio</span>
            </label>
            <label class="flex items-center gap-2 text-[12.5px] font-medium text-[var(--fs-text)] cursor-pointer">
              <input
                type="checkbox"
                [ngModel]="allowDimensionReduction()"
                (ngModelChange)="allowDimensionReduction.set($event)"
                class="h-4 w-4 rounded accent-[var(--fs-primary)]"
              />
              <span>Allow dimension reduction if quality alone cannot reach target KB</span>
            </label>
          </div>
        } @else {
          <div>
            <label for="qSlide" class="fs-label tabular-nums">
              Image Quality ({{ quality() }}%)
            </label>
            <input
              id="qSlide"
              type="range"
              min="5"
              max="100"
              [ngModel]="quality()"
              (ngModelChange)="quality.set(+$event)"
              class="fs-range"
            />
          </div>
          <div>
            <label for="fmtLocal" class="fs-label">Output Format</label>
            <select
              id="fmtLocal"
              [ngModel]="format()"
              (ngModelChange)="format.set($event)"
              class="fs-select"
            >
              <option value="jpeg">JPEG</option>
              <option value="webp">WebP</option>
              <option value="png">PNG</option>
            </select>
          </div>
        }

        @if (lastDiagnostic(); as diag) {
          <div
            class="rounded-[8px] border p-3 text-[12px] tabular-nums"
            [style.border-color]="diag.targetAchieved ? 'rgba(22, 163, 74, 0.35)' : 'rgba(217, 119, 6, 0.35)'"
            [style.background-color]="diag.targetAchieved ? 'var(--fs-success-muted)' : 'var(--fs-warning-muted)'"
          >
            <p class="font-medium text-[var(--fs-text)]">
              Quality: {{ diag.chosenQuality }} · Iterations: {{ diag.iterations }}
              @if (diag.dimensionsReduced) { · Dimensions scaled }
            </p>
            @if (diag.explanation) {
              <p class="mt-1 text-[var(--fs-text-muted)]">{{ diag.explanation }}</p>
            }
          </div>
        }
      </div>
    </app-tool-workspace>
  `,
})
export class ImageCompressorComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);
  private readonly api = inject(FileProcessingApiService);
  private readonly browserEngine = inject(BrowserImageEngineService);
  private readonly pendingFiles = inject(PendingFilesService);
  private readonly toast = inject(ToastService);

  readonly presetsKb = [
    { label: '10 KB', kb: 10 },
    { label: '20 KB', kb: 20 },
    { label: '30 KB', kb: 30 },
    { label: '50 KB', kb: 50 },
    { label: '100 KB', kb: 100 },
    { label: '200 KB', kb: 200 },
    { label: '300 KB', kb: 300 },
    { label: '500 KB', kb: 500 },
    { label: '1 MB', kb: 1024 },
    { label: '2 MB', kb: 2048 },
  ];

  readonly pageTitle = signal('Smart Image Compressor');
  readonly pageSubtitle = signal(
    'Iterative Sharp binary search finds the highest practical quality within your target KB or MB limit.',
  );

  readonly compressionMode = signal<'target' | 'quality'>('target');
  readonly maxSizeKb = signal<number>(50);
  readonly minSizeKb = signal<number | null>(null);
  readonly optWidth = signal<number | null>(null);
  readonly optHeight = signal<number | null>(null);
  readonly unit = signal<MeasurementUnit>('px');
  readonly dpi = signal<number | null>(null);
  readonly format = signal<ImageOutputFormat>('jpeg');
  readonly quality = signal<number>(75);
  readonly maintainAspectRatio = signal<boolean>(true);
  readonly allowDimensionReduction = signal<boolean>(false);

  readonly files = signal<QueuedFileItem[]>([]);
  readonly results = signal<ProcessedResultItem[]>([]);
  readonly status = signal<'idle' | 'processing' | 'done' | 'error'>('idle');
  readonly progress = signal<ProcessingProgress | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly lastDiagnostic = signal<{
    targetAchieved: boolean;
    chosenQuality: number;
    iterations: number;
    dimensionsReduced: boolean;
    explanation?: string;
  } | null>(null);
  private abortController?: AbortController;

  ngOnInit(): void {
    const presetKb = this.route.snapshot.data['targetKb'] as number | undefined;
    if (presetKb) {
      this.maxSizeKb.set(presetKb);
      this.pageTitle.set(`Compress Image to ${presetKb} KB`);
      this.pageSubtitle.set(
        `Optimize photos cleanly under ${presetKb} KB without reducing dimensions unless you allow it.`,
      );
      this.seo.updatePageMeta({
        title: `Compress Image to ${presetKb} KB Online Free | FileZyro`,
        description: `Compress JPG, PNG, and WebP images accurately under ${presetKb} KB with iterative quality optimization.`,
        path: `/compress-image-to-${presetKb}kb`,
      });
    } else {
      this.seo.updatePageMeta({
        title: 'Smart Image Compressor – Compress to Exact KB or MB | FileZyro',
        description: 'Compress images to 20 KB, 50 KB, 100 KB, or any custom KB/MB size.',
        path: '/image-compressor',
      });
    }

    const transferred = this.pendingFiles.consumeFiles();
    if (transferred.length > 0) {
      void this.onFilesAdded(transferred);
    }
  }

  ngOnDestroy(): void {
    this.revokeAll();
  }

  private revokeAll(): void {
    for (const f of this.files()) if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    for (const r of this.results()) if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
  }

  applyPreset(kb: number): void {
    this.maxSizeKb.set(kb);
  }

  async onFilesAdded(newFiles: File[]): Promise<void> {
    const imgs = newFiles.filter((f) => f.type.startsWith('image/'));
    if (imgs.length === 0) {
      this.toast.show('warning', 'Unsupported file', 'Select JPEG, PNG, WebP, AVIF, or TIFF images.');
      return;
    }
    const items: QueuedFileItem[] = [];
    for (const file of imgs) {
      let dims = { width: 0, height: 0 };
      try {
        dims = await this.browserEngine.inspectImageDimensions(file);
      } catch {
        // non-browser-previewable format
      }
      items.push({
        id: `${file.name}-${Date.now()}-${Math.random()}`,
        file,
        previewUrl: URL.createObjectURL(file),
        width: dims.width || undefined,
        height: dims.height || undefined,
      });
    }
    this.files.update((cur) => [...cur, ...items]);
  }

  onRemoveFile(id: string): void {
    this.files.update((list) => {
      const found = list.find((i) => i.id === id);
      if (found?.previewUrl) URL.revokeObjectURL(found.previewUrl);
      return list.filter((i) => i.id !== id);
    });
  }

  async processAll(): Promise<void> {
    const queue = this.files();
    if (queue.length === 0) return;

    this.abortController = new AbortController();
    this.status.set('processing');
    this.errorMessage.set(null);
    this.lastDiagnostic.set(null);
    for (const r of this.results()) if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
    this.results.set([]);

    const outList: ProcessedResultItem[] = [];
    try {
      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        if (this.compressionMode() === 'target') {
          const fd = new FormData();
          fd.append('file', item.file);
          fd.append('maxSizeBytes', String(Math.max(1024, Math.round(this.maxSizeKb() * 1024))));
          if (this.minSizeKb()) {
            fd.append('minSizeBytes', String(Math.max(1024, Math.round(this.minSizeKb()! * 1024))));
          }
          if (this.optWidth()) fd.append('width', String(this.optWidth()));
          if (this.optHeight()) fd.append('height', String(this.optHeight()));
          fd.append('unit', this.unit());
          if (this.dpi()) fd.append('dpi', String(this.dpi()));
          fd.append('format', this.format());
          fd.append('maintainAspectRatio', String(this.maintainAspectRatio()));
          fd.append('allowDimensionReduction', String(this.allowDimensionReduction()));
          fd.append('stripMetadata', 'true');

          const res = await this.api.postMultipartBinary(
            '/image/compress',
            fd,
            (p) => this.progress.set({ ...p, message: `File ${i + 1}/${queue.length}: ${p.message}` }),
            this.abortController.signal,
          );
          if (res.diagnostics) this.lastDiagnostic.set(res.diagnostics);
          outList.push({
            id: item.id,
            sourceName: item.file.name,
            blob: res.blob,
            previewUrl: URL.createObjectURL(res.blob),
            metadata: res.metadata,
            diagnostics: res.diagnostics,
          });
        } else {
          const res = await this.browserEngine.processTransform(
            item.file,
            {
              operation: 'compress',
              format: this.format() === 'avif' || this.format() === 'tiff' ? 'jpeg' : this.format(),
              quality: this.quality(),
            },
            {
              signal: this.abortController.signal,
              onProgress: (p) =>
                this.progress.set({ ...p, message: `File ${i + 1}/${queue.length}: ${p.message}` }),
            },
          );
          const blob = new Blob([res.data as BlobPart], { type: res.metadata.mimeType });
          outList.push({
            id: item.id,
            sourceName: item.file.name,
            blob,
            previewUrl: URL.createObjectURL(blob),
            metadata: res.metadata,
          });
        }
      }

      this.results.set(outList);
      this.status.set('done');
      this.toast.show('success', 'Compression complete', `Optimized ${outList.length} image(s).`);
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        this.status.set('idle');
      } else {
        this.status.set('error');
        this.errorMessage.set((err as Error).message || 'Compression failed.');
        this.toast.show('error', 'Compression failed', this.errorMessage() ?? undefined);
      }
    }
  }

  cancel(): void {
    this.abortController?.abort();
  }

  reset(): void {
    this.abortController?.abort();
    this.revokeAll();
    this.files.set([]);
    this.results.set([]);
    this.lastDiagnostic.set(null);
    this.status.set('idle');
    this.progress.set(null);
    this.errorMessage.set(null);
  }

  async downloadZip(): Promise<void> {
    await downloadEntriesAsZip(
      this.results().map((r) => ({ fileName: r.metadata.fileName, data: r.blob })),
      'filezyro-compressed-images.zip',
    );
  }
}
