import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GOVERNMENT_DOCUMENT_PRESETS } from '@filesetu/processing-core';
import type { GovernmentDocumentPreset, ProcessingProgress } from '@filesetu/shared-types';
import { LucideDownload, LucideExternalLink, LucideFilePlus2, LucideShieldAlert } from '../../shared/icons/lucide-icons';
import { AnalyticsService } from '../../core/services/analytics.service';
import { FileProcessingApiService } from '../../core/services/file-processing-api.service';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ProcessedResultItem,
  QueuedFileItem,
  ToolWorkspaceComponent,
} from '../../shared/components/tool-workspace.component';

@Component({
  selector: 'app-signature-document-tool',
  standalone: true,
  imports: [
    FormsModule,
    ToolWorkspaceComponent,
    LucideExternalLink,
    LucideShieldAlert,
    LucideFilePlus2,
    LucideDownload,
  ],
  template: `
    <div class="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
      <div class="fs-segmented inline-grid grid-cols-2">
        <button
          type="button"
          (click)="activeTool.set('signature')"
          [attr.data-active]="activeTool() === 'signature'"
          class="fs-segmented-btn px-4"
        >
          Signature Resizer
        </button>
        <button
          type="button"
          (click)="activeTool.set('front-back')"
          [attr.data-active]="activeTool() === 'front-back'"
          class="fs-segmented-btn px-4"
        >
          Front &amp; Back ID on A4 PDF
        </button>
      </div>
    </div>

    @if (activeTool() === 'signature') {
      <app-tool-workspace
        title="Signature Resizer"
        subtitle="Resize and optimize scanned signatures to exact exam portal dimensions and KB ranges without altering signature strokes."
        accept="image/jpeg,image/png,image/webp"
        acceptHint="Supports JPEG, PNG, WebP · Preserves authentic signature geometry"
        [multiple]="false"
        actionLabel="Resize Signature"
        executionMode="server"
        [canProcess]="files().length > 0"
        [files]="files()"
        [results]="results()"
        [status]="status()"
        [progress]="progress()"
        [errorMessage]="errorMessage()"
        (filesAdded)="onFilesAdded($event)"
        (removeFile)="reset()"
        (processRequested)="processSignature()"
        (cancelRequested)="cancel()"
        (resetRequested)="reset()"
      >
        <div tool-settings class="space-y-4">
          <div>
            <label class="fs-label">Signature Preset</label>
            <select
              [ngModel]="selectedPresetId()"
              (ngModelChange)="onPresetChange($event)"
              class="fs-select"
            >
              @for (p of signaturePresets; track p.id) {
                <option [value]="p.id">{{ p.name }}</option>
              }
              <option value="custom">Custom Dimensions</option>
            </select>
          </div>

          @if (activePreset(); as p) {
            <div class="rounded-[8px] border border-[var(--fs-border)] bg-[var(--fs-bg)] p-3 text-[12px] space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-[var(--fs-text)]">{{ p.name }}</span>
                <span class="fs-tag tabular-nums !text-[var(--fs-success)] !bg-[var(--fs-success-muted)] !border-emerald-500/30">
                  Verified {{ p.lastVerifiedDate }}
                </span>
              </div>
              <p class="text-[var(--fs-text-muted)] tabular-nums">
                {{ p.width }} × {{ p.height }} {{ p.unit }} &#64; {{ p.dpi }} DPI ·
                {{ p.minSizeKb ?? 0 }}–{{ p.maxSizeKb ?? '∞' }} KB JPEG
              </p>
              <p class="text-[var(--fs-text-muted)]">{{ p.notes }}</p>
              <p class="text-[11px] text-[var(--fs-text-subtle)]">
                Source:
                <a [href]="p.sourceUrl" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 font-medium text-[var(--fs-primary)] hover:underline">
                  <span>{{ p.sourceName }}</span>
                  <svg lucideExternalLink [size]="11"></svg>
                </a>
              </p>
            </div>
          }

          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="fs-label">Width</label>
              <input type="number" step="any" [ngModel]="width()" (ngModelChange)="width.set(+$event)" class="fs-input !h-8 !text-[12px] tabular-nums" />
            </div>
            <div>
              <label class="fs-label">Height</label>
              <input type="number" step="any" [ngModel]="height()" (ngModelChange)="height.set(+$event)" class="fs-input !h-8 !text-[12px] tabular-nums" />
            </div>
            <div>
              <label class="fs-label">Unit</label>
              <select [ngModel]="unit()" (ngModelChange)="unit.set($event)" class="fs-select !h-8 !text-[12px]">
                <option value="px">px</option>
                <option value="cm">cm</option>
                <option value="mm">mm</option>
                <option value="in">in</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="fs-label">DPI</label>
              <input type="number" [ngModel]="dpi()" (ngModelChange)="dpi.set(+$event)" class="fs-input !h-8 !text-[12px] tabular-nums" />
            </div>
            <div>
              <label class="fs-label">Min KB</label>
              <input type="number" [ngModel]="minKb()" (ngModelChange)="minKb.set($event ? +$event : null)" class="fs-input !h-8 !text-[12px] tabular-nums" />
            </div>
            <div>
              <label class="fs-label">Max KB</label>
              <input type="number" [ngModel]="maxKb()" (ngModelChange)="maxKb.set($event ? +$event : null)" class="fs-input !h-8 !text-[12px] tabular-nums" />
            </div>
          </div>

          <div class="flex items-start gap-2 rounded-[8px] border border-amber-500/30 bg-[var(--fs-warning-muted)] p-2.5 text-[11.5px] text-[var(--fs-warning)]">
            <svg lucideShieldAlert [size]="14" class="mt-0.5 shrink-0"></svg>
            <span>Signatures are never synthesized or altered—only resized and compressed cleanly on a white canvas.</span>
          </div>
        </div>
      </app-tool-workspace>
    } @else {
      <!-- Front & Back Document on One A4 PDF Page -->
      <div class="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        <div class="border-b border-[var(--fs-border)] pb-4">
          <h1 class="text-xl font-semibold text-[var(--fs-text)] sm:text-2xl">Front &amp; Back Document on One PDF Page</h1>
          <p class="mt-1 text-[13px] text-[var(--fs-text-muted)]">
            Upload front and back images of an identity or certificate card to arrange both cleanly onto one A4 PDF page.
          </p>
        </div>

        <div class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label class="fs-panel flex min-h-[220px] cursor-pointer flex-col items-center justify-center border-dashed p-6 text-center hover:border-[var(--fs-primary)] transition-colors">
            <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" (change)="onFrontPick($event)" />
            @if (frontPreview()) {
              <img [src]="frontPreview()!" alt="Front side" class="max-h-40 rounded-[6px] object-contain" />
              <span class="mt-2.5 text-[12px] font-medium text-[var(--fs-text)]">Front: {{ frontFile()?.name }}</span>
            } @else {
              <svg lucideFilePlus2 [size]="24" class="text-[var(--fs-text-muted)]"></svg>
              <span class="mt-2 text-[13px] font-medium text-[var(--fs-text)]">Upload Front Side</span>
            }
          </label>

          <label class="fs-panel flex min-h-[220px] cursor-pointer flex-col items-center justify-center border-dashed p-6 text-center hover:border-[var(--fs-primary)] transition-colors">
            <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" (change)="onBackPick($event)" />
            @if (backPreview()) {
              <img [src]="backPreview()!" alt="Back side" class="max-h-40 rounded-[6px] object-contain" />
              <span class="mt-2.5 text-[12px] font-medium text-[var(--fs-text)]">Back: {{ backFile()?.name }}</span>
            } @else {
              <svg lucideFilePlus2 [size]="24" class="text-[var(--fs-text-muted)]"></svg>
              <span class="mt-2 text-[13px] font-medium text-[var(--fs-text)]">Upload Back Side</span>
            }
          </label>
        </div>

        <div class="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            [disabled]="!frontFile() || !backFile() || fbLoading()"
            (click)="combineFrontBack()"
            class="fs-btn fs-btn-lg fs-btn-primary"
          >
            {{ fbLoading() ? 'Generating A4 PDF...' : 'Combine onto Single A4 PDF' }}
          </button>

          @if (fbPdfBlob()) {
            <button
              type="button"
              (click)="downloadFrontBack()"
              class="fs-btn fs-btn-lg fs-btn-secondary"
            >
              <svg lucideDownload [size]="15"></svg>
              <span>Download A4 PDF</span>
            </button>
          }
        </div>
      </div>
    }
  `,
})
export class SignatureDocumentToolComponent implements OnInit, OnDestroy {
  private readonly analytics = inject(AnalyticsService);
  private readonly seo = inject(SeoService);
  private readonly api = inject(FileProcessingApiService);
  private readonly toast = inject(ToastService);

  readonly activeTool = signal<'signature' | 'front-back'>('signature');
  readonly signaturePresets: GovernmentDocumentPreset[] = GOVERNMENT_DOCUMENT_PRESETS.filter(
    (p) => p.documentType === 'signature',
  );

  readonly selectedPresetId = signal('ssc-signature');
  readonly activePreset = computed<GovernmentDocumentPreset | null>(
    () => this.signaturePresets.find((p) => p.id === this.selectedPresetId()) ?? null,
  );

  readonly width = signal(4.0);
  readonly height = signal(2.0);
  readonly unit = signal<'px' | 'cm' | 'mm' | 'in'>('cm');
  readonly dpi = signal(300);
  readonly minKb = signal<number | null>(10);
  readonly maxKb = signal<number | null>(20);

  readonly files = signal<QueuedFileItem[]>([]);
  readonly results = signal<ProcessedResultItem[]>([]);
  readonly status = signal<'idle' | 'processing' | 'done' | 'error'>('idle');
  readonly progress = signal<ProcessingProgress | null>(null);
  readonly errorMessage = signal<string | null>(null);
  private abortController?: AbortController;

  // Front & back PDF state
  readonly frontFile = signal<File | null>(null);
  readonly backFile = signal<File | null>(null);
  readonly frontPreview = signal<string | null>(null);
  readonly backPreview = signal<string | null>(null);
  readonly fbLoading = signal(false);
  readonly fbPdfBlob = signal<Blob | null>(null);

  ngOnInit(): void {
    this.seo.updatePageMeta({
      title: 'Signature Resizer & Front-Back Document PDF Tool | FileZyro',
      description: 'Resize signatures for SSC, UPSC, RRB, IBPS, JEE, PAN, and combine front/back documents onto one PDF page.',
      path: '/signature-resizer',
    });
    this.onPresetChange('ssc-signature');
  }

  ngOnDestroy(): void {
    this.revokeAll();
    if (this.frontPreview()) URL.revokeObjectURL(this.frontPreview()!);
    if (this.backPreview()) URL.revokeObjectURL(this.backPreview()!);
  }

  private revokeAll(): void {
    for (const f of this.files()) if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    for (const r of this.results()) if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
  }

  onPresetChange(id: string): void {
    this.selectedPresetId.set(id);
    const p = this.signaturePresets.find((item) => item.id === id);
    if (!p) return;
    this.width.set(p.width);
    this.height.set(p.height);
    this.unit.set(p.unit);
    this.dpi.set(p.dpi);
    this.minKb.set(p.minSizeKb ?? null);
    this.maxKb.set(p.maxSizeKb ?? null);
  }

  onFilesAdded(newFiles: File[]): void {
    const file = newFiles.find((f) => f.type.startsWith('image/'));
    if (!file) return;
    this.reset();
    this.files.set([{ id: file.name + ":" + file.size, file, previewUrl: URL.createObjectURL(file) }]);
  }

  async processSignature(): Promise<void> {
    const item = this.files()[0];
    if (!item) return;
    this.abortController = new AbortController();
    this.status.set('processing');
    this.errorMessage.set(null);
    try {
      const fd = new FormData();
      fd.append('file', item.file);
      if (this.selectedPresetId() !== 'custom') fd.append('presetId', this.selectedPresetId());
      fd.append('width', String(this.width()));
      fd.append('height', String(this.height()));
      fd.append('unit', this.unit());
      fd.append('dpi', String(this.dpi()));
      if (this.minKb()) fd.append('minSizeKb', String(this.minKb()));
      if (this.maxKb()) fd.append('maxSizeKb', String(this.maxKb()));

      const res = await this.api.postMultipartBinary(
        '/document/signature-resize',
        fd,
        (p) => this.progress.set(p),
        this.abortController.signal,
      );
      this.results.set([
        {
          id: 'sig-out',
          sourceName: item.file.name,
          blob: res.blob,
          previewUrl: URL.createObjectURL(res.blob),
          metadata: res.metadata,
          diagnostics: res.diagnostics,
        },
      ]);
      this.status.set('done');
      this.toast.show('success', 'Signature resized');
    } catch (err) {
      this.status.set('error');
      this.errorMessage.set((err as Error).message || 'Signature resize failed.');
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

  onFrontPick(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (this.frontPreview()) URL.revokeObjectURL(this.frontPreview()!);
    this.frontFile.set(file);
    this.frontPreview.set(URL.createObjectURL(file));
    this.fbPdfBlob.set(null);
  }

  onBackPick(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (this.backPreview()) URL.revokeObjectURL(this.backPreview()!);
    this.backFile.set(file);
    this.backPreview.set(URL.createObjectURL(file));
    this.fbPdfBlob.set(null);
  }

  async combineFrontBack(): Promise<void> {
    if (!this.frontFile() || !this.backFile()) return;
    this.fbLoading.set(true);
    this.analytics.trackToolEvent('tool_processing_started', 'Front and back document PDF');
    try {
      const fd = new FormData();
      fd.append('front', this.frontFile()!);
      fd.append('back', this.backFile()!);
      const res = await this.api.postMultipartBinary('/document/front-back-pdf', fd);
      this.fbPdfBlob.set(res.blob);
      this.analytics.trackToolEvent('tool_processing_success', 'Front and back document PDF');
      this.toast.show('success', 'Combined PDF ready', 'Front and back placed onto one A4 page.');
    } catch (err) {
      this.analytics.trackToolEvent('tool_processing_failure', 'Front and back document PDF');
      this.toast.show('error', 'Failed to generate PDF', (err as Error).message);
    } finally {
      this.fbLoading.set(false);
    }
  }

  downloadFrontBack(): void {
    const blob = this.fbPdfBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'filezyro-front-back-document.pdf';
    a.click();
    this.analytics.trackToolEvent('tool_download_started', 'Front and back document PDF');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
