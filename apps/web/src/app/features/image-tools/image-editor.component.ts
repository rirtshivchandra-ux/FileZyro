import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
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

@Component({
  selector: 'app-image-editor',
  standalone: true,
  imports: [FormsModule, ToolWorkspaceComponent],
  template: `
    <app-tool-workspace
      title="Crop, Rotate, Adjust & Watermark"
      subtitle="Crop coordinates, rotate/flip, tune brightness/contrast/saturation/sharpen, strip EXIF, or add watermarks."
      accept="image/jpeg,image/png,image/webp,image/avif,image/tiff"
      acceptHint="Supports JPEG, PNG, WebP, AVIF, TIFF"
      [multiple]="false"
      actionLabel="Apply Edit"
      [executionMode]="mode() === 'watermark' || sharpen() > 0 ? 'server' : 'browser'"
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
    >
      <div tool-settings class="space-y-4">
        <!-- Operation Tabs -->
        <div class="fs-segmented grid-cols-4">
          @for (tab of tabs; track tab.key) {
            <button
              type="button"
              (click)="mode.set(tab.key)"
              [attr.data-active]="mode() === tab.key"
              class="fs-segmented-btn"
            >
              {{ tab.label }}
            </button>
          }
        </div>

        @if (mode() === 'crop') {
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="fs-label">Left (px)</label>
              <input type="number" min="0" [ngModel]="cropLeft()" (ngModelChange)="cropLeft.set(+$event)" class="fs-input tabular-nums" />
            </div>
            <div>
              <label class="fs-label">Top (px)</label>
              <input type="number" min="0" [ngModel]="cropTop()" (ngModelChange)="cropTop.set(+$event)" class="fs-input tabular-nums" />
            </div>
            <div>
              <label class="fs-label">Width (px)</label>
              <input type="number" min="1" [ngModel]="cropWidth()" (ngModelChange)="cropWidth.set(+$event)" class="fs-input tabular-nums" />
            </div>
            <div>
              <label class="fs-label">Height (px)</label>
              <input type="number" min="1" [ngModel]="cropHeight()" (ngModelChange)="cropHeight.set(+$event)" class="fs-input tabular-nums" />
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" (click)="applyCropRatio(1, 1)" class="fs-btn fs-btn-secondary fs-btn-sm">1:1 Square</button>
            <button type="button" (click)="applyCropRatio(4, 3)" class="fs-btn fs-btn-secondary fs-btn-sm">4:3 Standard</button>
            <button type="button" (click)="applyCropRatio(16, 9)" class="fs-btn fs-btn-secondary fs-btn-sm">16:9 Wide</button>
          </div>
        } @else if (mode() === 'rotate') {
          <div>
            <label class="fs-label tabular-nums">Angle ({{ angle() }}°)</label>
            <div class="fs-segmented grid-cols-4 mb-2.5">
              @for (deg of [0, 90, 180, 270]; track deg) {
                <button
                  type="button"
                  (click)="angle.set(deg)"
                  [attr.data-active]="angle() === deg"
                  class="fs-segmented-btn tabular-nums"
                >
                  {{ deg }}°
                </button>
              }
            </div>
            <input type="range" min="-180" max="180" [ngModel]="angle()" (ngModelChange)="angle.set(+$event)" class="fs-range" />
          </div>
          <div class="flex gap-4">
            <label class="flex items-center gap-2 text-[12.5px] font-medium text-[var(--fs-text)] cursor-pointer">
              <input type="checkbox" [ngModel]="flipH()" (ngModelChange)="flipH.set($event)" class="h-4 w-4 rounded accent-[var(--fs-primary)]" />
              <span>Flip Horizontal</span>
            </label>
            <label class="flex items-center gap-2 text-[12.5px] font-medium text-[var(--fs-text)] cursor-pointer">
              <input type="checkbox" [ngModel]="flipV()" (ngModelChange)="flipV.set($event)" class="h-4 w-4 rounded accent-[var(--fs-primary)]" />
              <span>Flip Vertical</span>
            </label>
          </div>
        } @else if (mode() === 'adjust') {
          <div class="space-y-3">
            <div>
              <label class="fs-label flex justify-between tabular-nums">
                <span>Brightness</span><span>{{ brightness() }}×</span>
              </label>
              <input type="range" min="0.4" max="2" step="0.05" [ngModel]="brightness()" (ngModelChange)="brightness.set(+$event)" class="fs-range" />
            </div>
            <div>
              <label class="fs-label flex justify-between tabular-nums">
                <span>Contrast</span><span>{{ contrast() }}×</span>
              </label>
              <input type="range" min="0.4" max="2" step="0.05" [ngModel]="contrast()" (ngModelChange)="contrast.set(+$event)" class="fs-range" />
            </div>
            <div>
              <label class="fs-label flex justify-between tabular-nums">
                <span>Saturation</span><span>{{ saturation() }}×</span>
              </label>
              <input type="range" min="0" max="2" step="0.05" [ngModel]="saturation()" (ngModelChange)="saturation.set(+$event)" class="fs-range" />
            </div>
            <div>
              <label class="fs-label flex justify-between tabular-nums">
                <span>Sharpen (Server Sharp)</span><span>{{ sharpen() }}</span>
              </label>
              <input type="range" min="0" max="5" step="0.5" [ngModel]="sharpen()" (ngModelChange)="sharpen.set(+$event)" class="fs-range" />
            </div>
            <label class="flex items-center gap-2 text-[12.5px] font-medium text-[var(--fs-text)] cursor-pointer">
              <input type="checkbox" [ngModel]="stripMetadata()" (ngModelChange)="stripMetadata.set($event)" class="h-4 w-4 rounded accent-[var(--fs-primary)]" />
              <span>Remove EXIF / Camera Metadata</span>
            </label>
          </div>
        } @else {
          <div class="space-y-3">
            <div>
              <label class="fs-label">Watermark Text</label>
              <input type="text" [ngModel]="watermarkText()" (ngModelChange)="watermarkText.set($event)" class="fs-input" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="fs-label">Position</label>
                <select [ngModel]="watermarkPosition()" (ngModelChange)="watermarkPosition.set($event)" class="fs-select">
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="top-right">Top Right</option>
                  <option value="top-left">Top Left</option>
                  <option value="center">Center</option>
                  <option value="tile">Tiled Pattern</option>
                </select>
              </div>
              <div>
                <label class="fs-label tabular-nums">Opacity ({{ watermarkOpacity() }})</label>
                <input type="range" min="0.1" max="1" step="0.05" [ngModel]="watermarkOpacity()" (ngModelChange)="watermarkOpacity.set(+$event)" class="fs-range mt-2.5" />
              </div>
            </div>
          </div>
        }

        <div class="border-t border-[var(--fs-border)] pt-3.5">
          <label class="fs-label">Output Format</label>
          <select [ngModel]="format()" (ngModelChange)="format.set($event)" class="fs-select">
            <option value="jpeg">JPEG</option>
            <option value="png">PNG</option>
            <option value="webp">WebP</option>
          </select>
        </div>
      </div>
    </app-tool-workspace>
  `,
})
export class ImageEditorComponent implements OnInit, OnDestroy {
  private readonly seo = inject(SeoService);
  private readonly browserEngine = inject(BrowserImageEngineService);
  private readonly api = inject(FileProcessingApiService);
  private readonly toast = inject(ToastService);

  readonly tabs: Array<{ key: 'crop' | 'rotate' | 'adjust' | 'watermark'; label: string }> = [
    { key: 'crop', label: 'Crop' },
    { key: 'rotate', label: 'Rotate' },
    { key: 'adjust', label: 'Adjust' },
    { key: 'watermark', label: 'Watermark' },
  ];

  readonly mode = signal<'crop' | 'rotate' | 'adjust' | 'watermark'>('crop');
  readonly cropLeft = signal(0);
  readonly cropTop = signal(0);
  readonly cropWidth = signal(400);
  readonly cropHeight = signal(400);
  readonly angle = signal(90);
  readonly flipH = signal(false);
  readonly flipV = signal(false);
  readonly brightness = signal(1);
  readonly contrast = signal(1);
  readonly saturation = signal(1);
  readonly sharpen = signal(0);
  readonly stripMetadata = signal(true);
  readonly watermarkText = signal('FileZyro');
  readonly watermarkPosition = signal<'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'tile'>('bottom-right');
  readonly watermarkOpacity = signal(0.35);
  readonly format = signal<ImageOutputFormat>('jpeg');

  readonly files = signal<QueuedFileItem[]>([]);
  readonly results = signal<ProcessedResultItem[]>([]);
  readonly status = signal<'idle' | 'processing' | 'done' | 'error'>('idle');
  readonly progress = signal<ProcessingProgress | null>(null);
  readonly errorMessage = signal<string | null>(null);
  private abortController?: AbortController;

  ngOnInit(): void {
    this.seo.updatePageMeta({
      title: 'Crop, Rotate, Adjust & Watermark Image Online | FileZyro',
      description: 'Crop, rotate, flip, sharpen, adjust brightness/contrast/saturation, strip EXIF metadata, and watermark images.',
      path: '/crop-image',
    });
  }

  ngOnDestroy(): void {
    this.revokeAll();
  }

  private revokeAll(): void {
    for (const f of this.files()) if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    for (const r of this.results()) if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
  }

  async onFilesAdded(newFiles: File[]): Promise<void> {
    const file = newFiles.find((f) => f.type.startsWith('image/'));
    if (!file) return;
    this.reset();
    let dims = { width: 800, height: 600 };
    try {
      dims = await this.browserEngine.inspectImageDimensions(file);
    } catch {
      // ignore
    }
    this.cropWidth.set(Math.max(1, Math.round(dims.width * 0.8)));
    this.cropHeight.set(Math.max(1, Math.round(dims.height * 0.8)));
    this.cropLeft.set(Math.round(dims.width * 0.1));
    this.cropTop.set(Math.round(dims.height * 0.1));
    this.files.set([
      {
        id: `${file.name}-${Date.now()}`,
        file,
        previewUrl: URL.createObjectURL(file),
        width: dims.width,
        height: dims.height,
      },
    ]);
  }

  applyCropRatio(rw: number, rh: number): void {
    const f = this.files()[0];
    if (!f?.width || !f?.height) return;
    const targetH = Math.min(f.height, Math.round((f.width * rh) / rw));
    const targetW = Math.min(f.width, Math.round((targetH * rw) / rh));
    this.cropWidth.set(targetW);
    this.cropHeight.set(targetH);
    this.cropLeft.set(Math.max(0, Math.round((f.width - targetW) / 2)));
    this.cropTop.set(Math.max(0, Math.round((f.height - targetH) / 2)));
  }

  async process(): Promise<void> {
    const item = this.files()[0];
    if (!item) return;
    this.abortController = new AbortController();
    this.status.set('processing');
    this.errorMessage.set(null);

    try {
      let result: ProcessedResultItem;
      if (this.mode() === 'watermark' || (this.mode() === 'adjust' && this.sharpen() > 0)) {
        const fd = new FormData();
        fd.append('file', item.file);
        fd.append('format', this.format());
        let endpoint = '/image/watermark';
        if (this.mode() === 'watermark') {
          fd.append('text', this.watermarkText() || 'FileZyro');
          fd.append('position', this.watermarkPosition());
          fd.append('opacity', String(this.watermarkOpacity()));
        } else {
          endpoint = '/image/adjust';
          fd.append('brightness', String(this.brightness()));
          fd.append('contrast', String(this.contrast()));
          fd.append('saturation', String(this.saturation()));
          fd.append('sharpen', String(this.sharpen()));
          fd.append('stripMetadata', String(this.stripMetadata()));
        }
        const res = await this.api.postMultipartBinary(
          endpoint,
          fd,
          (p) => this.progress.set(p),
          this.abortController.signal,
        );
        result = {
          id: item.id,
          sourceName: item.file.name,
          blob: res.blob,
          previewUrl: URL.createObjectURL(res.blob),
          metadata: res.metadata,
        };
      } else {
        const res = await this.browserEngine.processTransform(
          item.file,
          {
            operation: this.mode() as 'crop' | 'rotate' | 'adjust',
            crop: {
              left: this.cropLeft(),
              top: this.cropTop(),
              width: this.cropWidth(),
              height: this.cropHeight(),
            },
            angle: this.angle(),
            flipHorizontal: this.flipH(),
            flipVertical: this.flipV(),
            brightness: this.brightness(),
            contrast: this.contrast(),
            saturation: this.saturation(),
            format: this.format(),
            quality: 90,
          },
          {
            signal: this.abortController.signal,
            onProgress: (p) => this.progress.set(p),
          },
        );
        const blob = new Blob([res.data as BlobPart], { type: res.metadata.mimeType });
        result = {
          id: item.id,
          sourceName: item.file.name,
          blob,
          previewUrl: URL.createObjectURL(blob),
          metadata: res.metadata,
        };
      }

      this.results.set([result]);
      this.status.set('done');
      this.toast.show('success', 'Image edit complete');
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        this.status.set('idle');
      } else {
        this.status.set('error');
        this.errorMessage.set((err as Error).message || 'Edit failed.');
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
}
