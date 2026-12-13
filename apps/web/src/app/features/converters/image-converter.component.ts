import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import type { ImageOutputFormat, ProcessingProgress } from '@filesetu/shared-types';
import { BrowserImageEngineService } from '../../core/services/browser-image-engine.service';
import { FileProcessingApiService } from '../../core/services/file-processing-api.service';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ProcessedResultItem,
  QueuedFileItem,
  ToolWorkspaceComponent,
} from '../../shared/components/tool-workspace.component';
import { downloadEntriesAsZip } from '../../shared/utils/zip-download';

@Component({
  selector: 'app-image-converter',
  standalone: true,
  imports: [FormsModule, ToolWorkspaceComponent],
  template: `
    <app-tool-workspace
      [title]="pageTitle()"
      [subtitle]="pageSubtitle()"
      accept="image/jpeg,image/png,image/webp,image/avif,image/tiff,image/gif"
      acceptHint="Supports JPEG, PNG, WebP, AVIF, TIFF · Animated GIF/WebP inputs convert their primary frame"
      [multiple]="true"
      actionLabel="Convert Files"
      [executionMode]="executionMode()"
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
        <!-- Quick Visual Format Selector + Accessible Select Fallback -->
        <div class="space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <label for="fmtOut" class="fs-label !mb-0">Target Format</label>
            <span class="fs-tag uppercase tabular-nums !text-[var(--fs-text)]">
              .{{ targetFormat() }} · {{ executionMode() === 'server' ? 'Sharp' : 'Local' }}
            </span>
          </div>

          <div class="grid grid-cols-3 gap-1.5 sm:grid-cols-5" role="group" aria-label="Quick output format">
            <button
              type="button"
              (click)="targetFormat.set('jpeg')"
              [attr.aria-pressed]="targetFormat() === 'jpeg'"
              class="flex min-h-[44px] flex-col items-center justify-center rounded-[10px] border px-2 py-1.5 text-center transition-colors cursor-pointer"
              [style.border-color]="targetFormat() === 'jpeg' ? 'var(--fs-primary)' : 'var(--fs-border)'"
              [style.background-color]="targetFormat() === 'jpeg' ? 'var(--fs-primary-muted)' : 'var(--fs-bg)'"
              [style.color]="targetFormat() === 'jpeg' ? 'var(--fs-primary)' : 'var(--fs-text)'"
            >
              <span class="text-[12px] font-semibold">JPG</span>
              <span class="text-[10.5px] text-[var(--fs-text-muted)]">Local</span>
            </button>
            <button
              type="button"
              (click)="targetFormat.set('png')"
              [attr.aria-pressed]="targetFormat() === 'png'"
              class="flex min-h-[44px] flex-col items-center justify-center rounded-[10px] border px-2 py-1.5 text-center transition-colors cursor-pointer"
              [style.border-color]="targetFormat() === 'png' ? 'var(--fs-primary)' : 'var(--fs-border)'"
              [style.background-color]="targetFormat() === 'png' ? 'var(--fs-primary-muted)' : 'var(--fs-bg)'"
              [style.color]="targetFormat() === 'png' ? 'var(--fs-primary)' : 'var(--fs-text)'"
            >
              <span class="text-[12px] font-semibold">PNG</span>
              <span class="text-[10.5px] text-[var(--fs-text-muted)]">Local</span>
            </button>
            <button
              type="button"
              (click)="targetFormat.set('webp')"
              [attr.aria-pressed]="targetFormat() === 'webp'"
              class="flex min-h-[44px] flex-col items-center justify-center rounded-[10px] border px-2 py-1.5 text-center transition-colors cursor-pointer"
              [style.border-color]="targetFormat() === 'webp' ? 'var(--fs-primary)' : 'var(--fs-border)'"
              [style.background-color]="targetFormat() === 'webp' ? 'var(--fs-primary-muted)' : 'var(--fs-bg)'"
              [style.color]="targetFormat() === 'webp' ? 'var(--fs-primary)' : 'var(--fs-text)'"
            >
              <span class="text-[12px] font-semibold">WebP</span>
              <span class="text-[10.5px] text-[var(--fs-text-muted)]">Local</span>
            </button>
            <button
              type="button"
              (click)="targetFormat.set('avif')"
              [attr.aria-pressed]="targetFormat() === 'avif'"
              class="flex min-h-[44px] flex-col items-center justify-center rounded-[10px] border px-2 py-1.5 text-center transition-colors cursor-pointer"
              [style.border-color]="targetFormat() === 'avif' ? 'var(--fs-primary)' : 'var(--fs-border)'"
              [style.background-color]="targetFormat() === 'avif' ? 'var(--fs-primary-muted)' : 'var(--fs-bg)'"
              [style.color]="targetFormat() === 'avif' ? 'var(--fs-primary)' : 'var(--fs-text)'"
            >
              <span class="text-[12px] font-semibold">AVIF</span>
              <span class="text-[10.5px] text-[var(--fs-text-muted)]">Server</span>
            </button>
            <button
              type="button"
              (click)="targetFormat.set('tiff')"
              [attr.aria-pressed]="targetFormat() === 'tiff'"
              class="flex min-h-[44px] flex-col items-center justify-center rounded-[10px] border px-2 py-1.5 text-center transition-colors cursor-pointer"
              [style.border-color]="targetFormat() === 'tiff' ? 'var(--fs-primary)' : 'var(--fs-border)'"
              [style.background-color]="targetFormat() === 'tiff' ? 'var(--fs-primary-muted)' : 'var(--fs-bg)'"
              [style.color]="targetFormat() === 'tiff' ? 'var(--fs-primary)' : 'var(--fs-text)'"
            >
              <span class="text-[12px] font-semibold">TIFF</span>
              <span class="text-[10.5px] text-[var(--fs-text-muted)]">Server</span>
            </button>
          </div>

          <select
            id="fmtOut"
            [ngModel]="targetFormat()"
            (ngModelChange)="targetFormat.set($event)"
            class="fs-select"
            aria-label="Target Format Dropdown"
          >
            <option value="jpeg">JPEG (.jpg)</option>
            <option value="png">PNG (.png)</option>
            <option value="webp">WebP (.webp)</option>
            <option value="avif">AVIF (.avif · Server Sharp)</option>
            <option value="tiff">TIFF (.tiff · Server Sharp)</option>
          </select>
        </div>

        <div class="rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-bg)] p-3 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <label for="qOut" class="fs-label !mb-0">Output Quality</label>
            <span class="fs-tag tabular-nums !text-[var(--fs-text)]">{{ quality() }}%</span>
          </div>
          <input
            id="qOut"
            type="range"
            min="10"
            max="100"
            [ngModel]="quality()"
            (ngModelChange)="quality.set(+$event)"
            class="fs-range"
          />
          <div class="flex justify-between text-[11px] text-[var(--fs-text-muted)] tabular-nums">
            <span>10% Smaller file</span>
            <span>100% Max clarity</span>
          </div>
        </div>

        <label class="flex min-h-[44px] items-center gap-2.5 rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-bg)] px-3 py-2 text-[12.5px] font-medium text-[var(--fs-text)] cursor-pointer hover:border-[var(--fs-border-strong)] transition-colors">
          <input
            type="checkbox"
            [ngModel]="stripMetadata()"
            (ngModelChange)="stripMetadata.set($event)"
            class="h-4 w-4 rounded accent-[var(--fs-primary)]"
          />
          <span>Strip EXIF metadata during conversion</span>
        </label>

        <div class="rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface-subtle)] p-3 text-[12px] leading-relaxed text-[var(--fs-text-muted)]">
          Transparent PNG/WebP images converted to JPEG are flattened onto a white canvas. Animated GIF/WebP inputs export their primary frame.
        </div>
      </div>
    </app-tool-workspace>
  `,
})
export class ImageConverterComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);
  private readonly browserEngine = inject(BrowserImageEngineService);
  private readonly api = inject(FileProcessingApiService);
  private readonly toast = inject(ToastService);

  readonly pageTitle = signal('Image Format Converter');
  readonly pageSubtitle = signal('Convert single or batch images between JPEG, PNG, WebP, AVIF, and TIFF.');
  readonly targetFormat = signal<ImageOutputFormat>('jpeg');
  readonly quality = signal<number>(90);
  readonly stripMetadata = signal<boolean>(true);

  readonly files = signal<QueuedFileItem[]>([]);
  readonly results = signal<ProcessedResultItem[]>([]);
  readonly status = signal<'idle' | 'processing' | 'done' | 'error'>('idle');
  readonly progress = signal<ProcessingProgress | null>(null);
  readonly errorMessage = signal<string | null>(null);
  private abortController?: AbortController;

  readonly executionMode = computed<'browser' | 'server'>(() => {
    const fmt = this.targetFormat();
    if (fmt === 'avif' || fmt === 'tiff') return 'server';
    const hasSpecialInput = this.files().some(
      (f) => f.file.type === 'image/avif' || f.file.type === 'image/tiff',
    );
    return hasSpecialInput ? 'server' : 'browser';
  });

  ngOnInit(): void {
    const presetRoute = this.route.snapshot.data['presetRoute'] as string | undefined;
    if (presetRoute === 'png-to-jpg') {
      this.targetFormat.set('jpeg');
      this.pageTitle.set('PNG to JPG Converter');
      this.pageSubtitle.set('Convert PNG images into lightweight, universally compatible JPEG files.');
      this.seo.updatePageMeta({
        title: 'PNG to JPG Converter Online Free | FileZyro',
        description: 'Convert PNG files to JPG instantly in your browser.',
        path: '/png-to-jpg',
      });
    } else if (presetRoute === 'webp-to-jpg') {
      this.targetFormat.set('jpeg');
      this.pageTitle.set('WebP to JPG Converter');
      this.pageSubtitle.set('Convert WebP images into standard JPG files in seconds.');
      this.seo.updatePageMeta({
        title: 'WebP to JPG Converter Online Free | FileZyro',
        description: 'Convert WebP files to standard JPG images fast and privately.',
        path: '/webp-to-jpg',
      });
    } else {
      this.seo.updatePageMeta({
        title: 'Image Format Converter (JPEG, PNG, WebP, AVIF, TIFF) | FileZyro',
        description: 'Convert images across JPEG, PNG, WebP, AVIF, and TIFF formats.',
        path: '/convert-image',
      });
    }
  }

  ngOnDestroy(): void {
    this.revokeAll();
  }

  private revokeAll(): void {
    for (const f of this.files()) if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    for (const r of this.results()) if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
  }

  async onFilesAdded(newFiles: File[]): Promise<void> {
    const imgs = newFiles.filter((f) => f.type.startsWith('image/'));
    if (imgs.length === 0) return;
    const items: QueuedFileItem[] = imgs.map((file) => ({
      id: `${file.name}-${Date.now()}-${Math.random()}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    this.files.update((cur) => [...cur, ...items]);
  }

  onRemoveFile(id: string): void {
    this.files.update((list) => list.filter((i) => i.id !== id));
  }

  async processAll(): Promise<void> {
    const queue = this.files();
    if (queue.length === 0) return;
    this.abortController = new AbortController();
    this.status.set('processing');
    this.errorMessage.set(null);
    this.results.set([]);

    const out: ProcessedResultItem[] = [];
    const useServer = this.executionMode() === 'server';
    try {
      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        if (useServer) {
          const fd = new FormData();
          fd.append('file', item.file);
          fd.append('format', this.targetFormat());
          fd.append('quality', String(this.quality()));
          fd.append('stripMetadata', String(this.stripMetadata()));
          const res = await this.api.postMultipartBinary(
            '/image/convert',
            fd,
            (p) => this.progress.set({ ...p, message: `File ${i + 1}/${queue.length}: ${p.message}` }),
            this.abortController.signal,
          );
          out.push({
            id: item.id,
            sourceName: item.file.name,
            blob: res.blob,
            previewUrl: res.blob.type.startsWith('image/') ? URL.createObjectURL(res.blob) : null,
            metadata: res.metadata,
          });
        } else {
          const res = await this.browserEngine.processTransform(
            item.file,
            {
              operation: 'convert',
              format: this.targetFormat(),
              quality: this.quality(),
            },
            {
              signal: this.abortController.signal,
              onProgress: (p) =>
                this.progress.set({ ...p, message: `File ${i + 1}/${queue.length}: ${p.message}` }),
            },
          );
          const blob = new Blob([res.data as BlobPart], { type: res.metadata.mimeType });
          out.push({
            id: item.id,
            sourceName: item.file.name,
            blob,
            previewUrl: URL.createObjectURL(blob),
            metadata: res.metadata,
          });
        }
      }
      this.results.set(out);
      this.status.set('done');
      this.toast.show('success', 'Conversion complete', `Converted ${out.length} image(s).`);
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        this.status.set('idle');
      } else {
        this.status.set('error');
        this.errorMessage.set((err as Error).message || 'Conversion failed.');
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
    this.status.set('idle');
    this.progress.set(null);
    this.errorMessage.set(null);
  }

  async downloadZip(): Promise<void> {
    await downloadEntriesAsZip(
      this.results().map((r) => ({ fileName: r.metadata.fileName, data: r.blob })),
      'filezyro-converted-images.zip',
    );
  }
}
