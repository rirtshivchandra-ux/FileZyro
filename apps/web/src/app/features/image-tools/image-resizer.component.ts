import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { convertToPixels } from '@filesetu/processing-core';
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
  selector: 'app-image-resizer',
  standalone: true,
  imports: [FormsModule, ToolWorkspaceComponent],
  template: `
    <app-tool-workspace
      [title]="pageTitle()"
      [subtitle]="pageSubtitle()"
      accept="image/jpeg,image/png,image/webp,image/avif,image/tiff,image/gif"
      acceptHint="Supports JPEG, PNG, WebP, AVIF, TIFF (static frame for animated inputs)"
      [multiple]="true"
      actionLabel="Resize Images"
      [executionMode]="effectiveExecutionMode()"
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
        <!-- Unit selector -->
        <div>
          <span class="fs-label">Measurement Unit</span>
          <div class="fs-segmented grid-cols-5">
            @for (u of units; track u.value) {
              <button
                type="button"
                (click)="unit.set(u.value)"
                [attr.data-active]="unit() === u.value"
                class="fs-segmented-btn"
              >
                {{ u.label }}
              </button>
            }
          </div>
        </div>

        @if (unit() === 'percent') {
          <div>
            <label for="pctInput" class="fs-label">
              Scale Percentage ({{ percentage() }}%)
            </label>
            <input
              id="pctInput"
              type="number"
              min="1"
              max="500"
              [ngModel]="percentage()"
              (ngModelChange)="percentage.set(+$event)"
              class="fs-input tabular-nums"
            />
          </div>
        } @else {
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="wInput" class="fs-label">
                Width ({{ unit() }})
              </label>
              <input
                id="wInput"
                type="number"
                step="any"
                min="0.1"
                [ngModel]="width()"
                (ngModelChange)="onWidthChange(+$event)"
                class="fs-input tabular-nums"
              />
            </div>
            <div>
              <label for="hInput" class="fs-label">
                Height ({{ unit() }})
              </label>
              <input
                id="hInput"
                type="number"
                step="any"
                min="0.1"
                [ngModel]="height()"
                (ngModelChange)="onHeightChange(+$event)"
                class="fs-input tabular-nums"
              />
            </div>
          </div>
        }

        @if (unit() === 'cm' || unit() === 'mm' || unit() === 'in') {
          <div>
            <label for="dpiSelect" class="fs-label">
              Print / Document DPI
            </label>
            <select
              id="dpiSelect"
              [ngModel]="dpi()"
              (ngModelChange)="dpi.set(+$event)"
              class="fs-select"
            >
              <option [value]="96">96 DPI (Screen)</option>
              <option [value]="150">150 DPI (Standard)</option>
              <option [value]="200">200 DPI (Exam Portals)</option>
              <option [value]="300">300 DPI (Print / Passport)</option>
              <option [value]="600">600 DPI (High-Res Scan)</option>
            </select>
            @if (pixelPreview(); as px) {
              <p class="mt-1.5 text-[11.5px] font-medium text-[var(--fs-primary)] tabular-nums">
                Target: {{ px.w }} × {{ px.h }} px &#64; {{ dpi() }} DPI
              </p>
            }
          </div>
        }

        <label class="flex items-center gap-2 text-[12.5px] font-medium text-[var(--fs-text)] cursor-pointer">
          <input
            type="checkbox"
            [ngModel]="maintainAspectRatio()"
            (ngModelChange)="maintainAspectRatio.set($event)"
            class="h-4 w-4 rounded border-[var(--fs-border)] accent-[var(--fs-primary)]"
          />
          <span>Maintain aspect ratio</span>
        </label>

        <div class="grid grid-cols-2 gap-3 border-t border-[var(--fs-border)] pt-3.5">
          <div>
            <label for="fmtSelect" class="fs-label">Output Format</label>
            <select
              id="fmtSelect"
              [ngModel]="format()"
              (ngModelChange)="format.set($event)"
              class="fs-select"
            >
              <option value="auto">Keep Original</option>
              <option value="jpeg">JPEG</option>
              <option value="png">PNG</option>
              <option value="webp">WebP</option>
              <option value="avif">AVIF (Server)</option>
              <option value="tiff">TIFF (Server)</option>
            </select>
          </div>
          <div>
            <label for="qRange" class="fs-label tabular-nums">
              Quality ({{ quality() }}%)
            </label>
            <input
              id="qRange"
              type="range"
              min="10"
              max="100"
              [ngModel]="quality()"
              (ngModelChange)="quality.set(+$event)"
              class="fs-range mt-2.5"
            />
          </div>
        </div>
      </div>
    </app-tool-workspace>
  `,
})
export class ImageResizerComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);
  private readonly browserEngine = inject(BrowserImageEngineService);
  private readonly api = inject(FileProcessingApiService);
  private readonly pendingFiles = inject(PendingFilesService);
  private readonly toast = inject(ToastService);

  readonly units: Array<{ value: MeasurementUnit; label: string }> = [
    { value: 'px', label: 'PX' },
    { value: 'percent', label: '%' },
    { value: 'cm', label: 'CM' },
    { value: 'mm', label: 'MM' },
    { value: 'in', label: 'IN' },
  ];

  readonly pageTitle = signal('Image Resizer');
  readonly pageSubtitle = signal('Resize single or batch images by pixels, percentage, cm, mm, or inches.');
  readonly unit = signal<MeasurementUnit>('px');
  readonly width = signal<number>(800);
  readonly height = signal<number>(600);
  readonly percentage = signal<number>(50);
  readonly dpi = signal<number>(300);
  readonly maintainAspectRatio = signal<boolean>(true);
  readonly format = signal<'auto' | ImageOutputFormat>('auto');
  readonly quality = signal<number>(88);

  readonly files = signal<QueuedFileItem[]>([]);
  readonly results = signal<ProcessedResultItem[]>([]);
  readonly status = signal<'idle' | 'processing' | 'done' | 'error'>('idle');
  readonly progress = signal<ProcessingProgress | null>(null);
  readonly errorMessage = signal<string | null>(null);
  private abortController?: AbortController;

  readonly effectiveExecutionMode = computed<'browser' | 'server'>(() => {
    const fmt = this.format();
    const u = this.unit();
    // Physical units with DPI header embedding or AVIF/TIFF use Sharp on server
    if (fmt === 'avif' || fmt === 'tiff' || u === 'cm' || u === 'mm' || u === 'in') {
      return 'server';
    }
    return 'browser';
  });

  readonly pixelPreview = computed(() => {
    const u = this.unit();
    if (u !== 'cm' && u !== 'mm' && u !== 'in') return null;
    try {
      return {
        w: convertToPixels(this.width() || 1, u, this.dpi()),
        h: convertToPixels(this.height() || 1, u, this.dpi()),
      };
    } catch {
      return null;
    }
  });

  ngOnInit(): void {
    const presetUnit = this.route.snapshot.data['defaultUnit'] as MeasurementUnit | undefined;
    if (presetUnit === 'cm') {
      this.unit.set('cm');
      this.width.set(3.5);
      this.height.set(4.5);
      this.dpi.set(300);
      this.pageTitle.set('Resize Image in CM, MM & Inches');
      this.pageSubtitle.set('Convert physical print dimensions accurately with 200–300 DPI metadata embedding.');
      this.seo.updatePageMeta({
        title: 'Resize Image in CM, MM & Inches at Custom DPI | FileZyro',
        description: 'Resize photos to 3.5 cm x 4.5 cm or any physical dimension at 300 DPI.',
        path: '/resize-image-in-cm',
      });
    } else {
      this.seo.updatePageMeta({
        title: 'Free Online Image Resizer (PX, %, CM, MM, Inches) | FileZyro',
        description: 'Resize JPEG, PNG, WebP, AVIF, and TIFF images individually or in batch.',
        path: '/image-resizer',
      });
    }

    const transferred = this.pendingFiles.consumeFiles();
    if (transferred.length > 0) {
      void this.onFilesAdded(transferred);
    }
  }

  ngOnDestroy(): void {
    this.revokeAllUrls();
  }

  private revokeAllUrls(): void {
    for (const f of this.files()) if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    for (const r of this.results()) if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
  }

  async onFilesAdded(newFiles: File[]): Promise<void> {
    const imageFiles = newFiles.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      this.toast.show('warning', 'No supported images selected', 'Please choose JPEG, PNG, WebP, AVIF, or TIFF files.');
      return;
    }

    const items: QueuedFileItem[] = [];
    for (const file of imageFiles) {
      const previewUrl = URL.createObjectURL(file);
      let dims = { width: 0, height: 0 };
      try {
        dims = await this.browserEngine.inspectImageDimensions(file);
      } catch {
        // fallback for AVIF/TIFF if browser cannot decode preview
      }
      items.push({
        id: `${file.name}-${Date.now()}-${Math.random()}`,
        file,
        previewUrl,
        width: dims.width || undefined,
        height: dims.height || undefined,
      });
    }

    this.files.update((cur) => [...cur, ...items]);
    if (this.unit() === 'px' && items[0]?.width && items[0]?.height && this.files().length === items.length) {
      this.width.set(items[0].width);
      this.height.set(items[0].height);
    }
  }

  onWidthChange(newW: number): void {
    this.width.set(newW);
    const first = this.files()[0];
    if (this.maintainAspectRatio() && this.unit() === 'px' && first?.width && first?.height && newW > 0) {
      this.height.set(Math.max(1, Math.round((newW * first.height) / first.width)));
    }
  }

  onHeightChange(newH: number): void {
    this.height.set(newH);
    const first = this.files()[0];
    if (this.maintainAspectRatio() && this.unit() === 'px' && first?.width && first?.height && newH > 0) {
      this.width.set(Math.max(1, Math.round((newH * first.width) / first.height)));
    }
  }

  onRemoveFile(id: string): void {
    this.files.update((list) => {
      const target = list.find((i) => i.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return list.filter((i) => i.id !== id);
    });
  }

  async processAll(): Promise<void> {
    const queue = this.files();
    if (queue.length === 0) return;

    this.abortController = new AbortController();
    this.status.set('processing');
    this.errorMessage.set(null);
    for (const r of this.results()) if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
    this.results.set([]);

    const outFormat = this.format() === 'auto' ? undefined : (this.format() as ImageOutputFormat);
    const useServer = this.effectiveExecutionMode() === 'server';
    const processed: ProcessedResultItem[] = [];

    try {
      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        if (useServer || item.file.type === 'image/avif' || item.file.type === 'image/tiff') {
          const fd = new FormData();
          fd.append('file', item.file);
          fd.append('unit', this.unit());
          if (this.unit() === 'percent') {
            fd.append('percentage', String(this.percentage()));
          } else {
            fd.append('width', String(this.width()));
            fd.append('height', String(this.height()));
          }
          fd.append('dpi', String(this.dpi()));
          fd.append('maintainAspectRatio', String(this.maintainAspectRatio()));
          fd.append('quality', String(this.quality()));
          if (outFormat) fd.append('format', outFormat);

          const res = await this.api.postMultipartBinary(
            '/image/resize',
            fd,
            (p) => this.progress.set({ ...p, message: `File ${i + 1}/${queue.length}: ${p.message}` }),
            this.abortController.signal,
          );
          processed.push({
            id: item.id,
            sourceName: item.file.name,
            blob: res.blob,
            previewUrl: res.blob.type.startsWith('image/') ? URL.createObjectURL(res.blob) : null,
            metadata: res.metadata,
          });
        } else {
          const res = await this.browserEngine.resize(
            item.file,
            {
              unit: this.unit(),
              width: this.unit() === 'percent' ? undefined : this.width(),
              height: this.unit() === 'percent' ? undefined : this.height(),
              percentage: this.unit() === 'percent' ? this.percentage() : undefined,
              dpi: this.dpi(),
              maintainAspectRatio: this.maintainAspectRatio(),
              format: outFormat,
              quality: this.quality(),
            },
            {
              signal: this.abortController.signal,
              onProgress: (p) =>
                this.progress.set({ ...p, message: `File ${i + 1}/${queue.length}: ${p.message}` }),
            },
          );
          const blob = new Blob([res.data as BlobPart], { type: res.metadata.mimeType });
          processed.push({
            id: item.id,
            sourceName: item.file.name,
            blob,
            previewUrl: URL.createObjectURL(blob),
            metadata: res.metadata,
          });
        }
      }

      this.results.set(processed);
      this.status.set('done');
      this.toast.show('success', 'Resize complete', `Processed ${processed.length} image(s).`);
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        this.status.set('idle');
        this.toast.show('info', 'Cancelled', 'Image resizing was cancelled.');
      } else {
        this.status.set('error');
        this.errorMessage.set((err as Error).message || 'Resize failed.');
        this.toast.show('error', 'Resize failed', this.errorMessage() ?? undefined);
      }
    }
  }

  cancel(): void {
    this.abortController?.abort();
  }

  reset(): void {
    this.abortController?.abort();
    this.revokeAllUrls();
    this.files.set([]);
    this.results.set([]);
    this.status.set('idle');
    this.progress.set(null);
    this.errorMessage.set(null);
  }

  async downloadZip(): Promise<void> {
    await downloadEntriesAsZip(
      this.results().map((r) => ({ fileName: r.metadata.fileName, data: r.blob })),
      'filezyro-resized-images.zip',
    );
  }
}
