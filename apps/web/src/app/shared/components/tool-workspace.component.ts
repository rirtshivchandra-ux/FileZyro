import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatBytes } from '@filesetu/processing-core';
import type {
  FileOutputMetadata,
  ImageCompressDiagnostics,
  ProcessingProgress,
} from '@filesetu/shared-types';
import { AnalyticsService } from '../../core/services/analytics.service';
import { ToastService } from '../../core/services/toast.service';
import {
  LucideArchive,
  LucideArrowLeft,
  LucideCheckCircle2,
  LucideCpu,
  LucideDownload,
  LucideFile,
  LucidePlus,
  LucideRefreshCw,
  LucideRotateCcw,
  LucideServer,
  LucideTrash2,
  LucideUpload,
  LucideX,
} from '../icons/lucide-icons';
import { FsTooltipDirective } from '../ui/tooltip.directive';
import { ComparisonSliderComponent } from './comparison-slider.component';
import { ProcessingIndicatorComponent } from './processing-indicator.component';

export interface QueuedFileItem {
  id: string;
  file: File;
  previewUrl: string | null;
  width?: number;
  height?: number;
}

export interface ProcessedResultItem {
  id: string;
  sourceName: string;
  blob: Blob;
  previewUrl: string | null;
  metadata: FileOutputMetadata;
  diagnostics?: ImageCompressDiagnostics;
}

@Component({
  selector: 'app-tool-workspace',
  standalone: true,
  imports: [
    RouterLink,
    ComparisonSliderComponent,
    ProcessingIndicatorComponent,
    FsTooltipDirective,
    LucideArrowLeft,
    LucideUpload,
    LucideFile,
    LucideTrash2,
    LucidePlus,
    LucideDownload,
    LucideArchive,
    LucideCheckCircle2,
    LucideRotateCcw,
    LucideRefreshCw,
    LucideX,
    LucideCpu,
    LucideServer,
  ],
  template: `
    <div
      class="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 pb-24 lg:pb-10"
      [attr.aria-busy]="status() === 'processing'"
    >
      <!-- Compact Workspace Header Bar -->
      <div class="mb-5 flex flex-col gap-3 border-b border-[var(--fs-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="min-w-0">
          <div class="flex items-center gap-2 text-[12px] text-[var(--fs-text-muted)]">
            <a routerLink="/all-tools" class="inline-flex min-h-[32px] items-center gap-1 hover:text-[var(--fs-text)] transition-colors">
              <svg lucideArrowLeft [size]="12" aria-hidden="true"></svg>
              <span>All Tools</span>
            </a>
            <span aria-hidden="true">/</span>
            <span class="text-[var(--fs-text)]">{{ title() }}</span>
          </div>
          <h1 class="mt-0.5 text-xl font-semibold text-[var(--fs-text)] sm:text-2xl">
            {{ title() }}
          </h1>
          <p class="mt-0.5 text-[13px] text-[var(--fs-text-muted)]">
            {{ subtitle() }}
          </p>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <span
            class="fs-tag !text-[var(--fs-text)]"
            [fsTooltip]="executionMode() === 'browser' ? 'Runs locally in your browser without uploading' : 'Processed in server memory and purged immediately'"
          >
            @if (executionMode() === 'browser') {
              <svg lucideCpu [size]="13" class="text-[var(--fs-primary)]" aria-hidden="true"></svg>
              <span>Local Browser</span>
            } @else {
              <svg lucideServer [size]="13" class="text-[var(--fs-primary)]" aria-hidden="true"></svg>
              <span>Server Engine</span>
            }
          </span>
        </div>
      </div>

      <!-- Main Workspace Split Layout -->
      <div class="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <!-- Left / Upload & Preview Stage (7 cols) -->
        <div class="space-y-4 lg:col-span-7">
          <div
            class="fs-panel p-4 transition-colors"
            [style.border-color]="dragOver() ? 'var(--fs-primary)' : 'var(--fs-border)'"
            [style.background-color]="dragOver() ? 'var(--fs-primary-muted)' : 'var(--fs-surface)'"
            (dragover)="onDragOver($event)"
            (dragleave)="dragOver.set(false)"
            (drop)="onDrop($event)"
          >
            @if (files().length === 0) {
              <!-- Clear, High-Contrast Drag-and-Drop Dropzone -->
              <label
                class="group flex min-h-[290px] sm:min-h-[310px] cursor-pointer flex-col items-center justify-center rounded-[10px] border-2 border-dashed px-6 py-10 text-center transition-all duration-200 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--fs-primary)] hover:border-[var(--fs-primary)] hover:bg-[var(--fs-primary-muted)]/35"
                [class.scale-[0.99]]="dragOver()"
                [style.border-color]="dragOver() ? 'var(--fs-primary)' : 'var(--fs-border-strong)'"
                [style.background-color]="dragOver() ? 'var(--fs-primary-muted)' : 'var(--fs-bg)'"
              >
                <input
                  type="file"
                  class="sr-only"
                  [accept]="accept()"
                  [multiple]="multiple()"
                  (change)="onFileInput($event)"
                />
                <div class="mb-3.5 flex h-12 w-12 items-center justify-center rounded-[12px] border border-[var(--fs-border)] bg-[var(--fs-surface)] text-[var(--fs-primary)] shadow-xs transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105">
                  <svg lucideUpload [size]="20" aria-hidden="true"></svg>
                </div>
                <p class="text-[14.5px] font-semibold text-[var(--fs-text)]">
                  @if (dragOver()) {
                    Drop {{ multiple() ? 'files' : 'file' }} here to queue
                  } @else {
                    Select or drop {{ multiple() ? 'files' : 'a file' }} to begin
                  }
                </p>
                <p class="mt-1 max-w-md text-[12.5px] leading-relaxed text-[var(--fs-text-muted)]">
                  {{ acceptHint() }}
                </p>
                <div class="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <span class="fs-btn fs-btn-secondary min-h-[40px] px-4">
                    Browse Files
                  </span>
                  <span class="fs-tag !text-[var(--fs-text-muted)]">
                    {{ executionMode() === 'browser' ? 'Zero upload · Web Worker' : 'In-memory Sharp engine' }}
                  </span>
                </div>
              </label>
            } @else {
              <div class="space-y-3.5">
                <!-- File Queue Header -->
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h2 class="text-[13px] font-semibold text-[var(--fs-text)] tabular-nums">
                    Selected {{ files().length }} {{ files().length === 1 ? 'file' : 'files' }}
                  </h2>
                  <div class="flex items-center gap-1.5">
                    @if (multiple()) {
                      <label class="fs-btn fs-btn-secondary min-h-[38px] sm:min-h-[32px] sm:fs-btn-sm cursor-pointer">
                        <input
                          type="file"
                          class="sr-only"
                          [accept]="accept()"
                          multiple
                          (change)="onFileInput($event)"
                        />
                        <svg lucidePlus [size]="13" aria-hidden="true"></svg>
                        <span>Add More</span>
                      </label>
                    }
                    <button
                      type="button"
                      (click)="resetRequested.emit()"
                      class="fs-btn fs-btn-ghost min-h-[38px] sm:min-h-[32px] sm:fs-btn-sm hover:!text-[var(--fs-danger)]"
                    >
                      <svg lucideTrash2 [size]="13" aria-hidden="true"></svg>
                      <span>Clear</span>
                    </button>
                  </div>
                </div>

                <!-- Keyboard-Accessible File Queue Cards -->
                <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  @for (item of files(); track item.id) {
                    <div
                      role="button"
                      tabindex="0"
                      class="animate-fs-pop flex min-h-[56px] items-center gap-2.5 rounded-[10px] border px-2.5 py-2 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fs-primary)]"
                      [style.border-color]="activeFileId() === item.id ? 'var(--fs-primary)' : 'var(--fs-border)'"
                      [style.background-color]="activeFileId() === item.id ? 'var(--fs-primary-muted)' : 'var(--fs-bg)'"
                      (click)="selectActiveFile(item.id)"
                      (keydown.enter)="selectActiveFile(item.id)"
                      (keydown.space)="$event.preventDefault(); selectActiveFile(item.id)"
                    >
                      @if (item.previewUrl) {
                        <img
                          [src]="item.previewUrl"
                          [alt]="item.file.name"
                          class="h-10 w-10 shrink-0 rounded-[7px] border border-[var(--fs-border)] object-cover"
                        />
                      } @else {
                        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-[7px] border border-[var(--fs-border)] bg-[var(--fs-surface)] text-[var(--fs-text-muted)]">
                          <svg lucideFile [size]="16" aria-hidden="true"></svg>
                        </div>
                      }
                      <div class="min-w-0 flex-1">
                        <p class="truncate text-[12.5px] font-medium text-[var(--fs-text)]">{{ item.file.name }}</p>
                        <p class="text-[11.5px] text-[var(--fs-text-muted)] tabular-nums">
                          {{ formatSize(item.file.size) }}
                          @if (item.width && item.height) {
                            · {{ item.width }} × {{ item.height }} px
                          }
                        </p>
                      </div>
                      <button
                        type="button"
                        (click)="$event.stopPropagation(); removeFile.emit(item.id)"
                        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] text-[var(--fs-text-muted)] hover:bg-[var(--fs-surface-subtle)] hover:text-[var(--fs-danger)] cursor-pointer sm:h-8 sm:w-8"
                        [attr.aria-label]="'Remove ' + item.file.name"
                      >
                        <svg lucideX [size]="14" aria-hidden="true"></svg>
                      </button>
                    </div>
                  }
                </div>

                <!-- Image Comparison Preview -->
                @if (showComparison() && activeFile()?.previewUrl) {
                  <app-comparison-slider
                    [beforeUrl]="activeFile()?.previewUrl ?? null"
                    [afterUrl]="activeResult()?.previewUrl ?? null"
                    [originalLabel]="originalPreviewLabel()"
                    [outputLabel]="outputPreviewLabel()"
                  />
                }

                <!-- Custom Preview Slot -->
                <ng-content select="[tool-preview]"></ng-content>
              </div>
            }
          </div>

          <ng-content select="[tool-extra-left]"></ng-content>
        </div>

        <!-- Right / Inspector Panel (5 cols) -->
        <div class="space-y-4 lg:col-span-5">
          <div class="fs-panel p-4 sm:p-5 space-y-4">
            <div class="flex items-center justify-between border-b border-[var(--fs-border)] pb-3">
              <h2 class="text-[13.5px] font-semibold text-[var(--fs-text)]">
                Settings
              </h2>
              <span class="text-[11.5px] font-medium text-[var(--fs-text-muted)]">
                {{ executionMode() === 'browser' ? 'Browser Engine' : 'Sharp / Server' }}
              </span>
            </div>

            <ng-content select="[tool-settings]"></ng-content>

            <!-- Desktop Action Bar -->
            <div class="hidden lg:flex items-center gap-2 border-t border-[var(--fs-border)] pt-4">
              @if (status() === 'processing') {
                <button
                  type="button"
                  (click)="cancelRequested.emit()"
                  class="fs-btn fs-btn-lg fs-btn-danger flex-1"
                >
                  <svg lucideX [size]="15" aria-hidden="true"></svg>
                  <span>Cancel</span>
                </button>
              } @else {
                <button
                  type="button"
                  [disabled]="!canProcess()"
                  (click)="requestProcessing()"
                  class="fs-btn fs-btn-lg fs-btn-primary flex-1"
                >
                  <span>{{ actionLabel() }}</span>
                </button>
              }
              <button
                type="button"
                (click)="resetRequested.emit()"
                fsTooltip="Reset tool"
                class="fs-btn fs-btn-lg fs-btn-secondary !px-3"
                aria-label="Reset tool"
              >
                <svg lucideRotateCcw [size]="15" aria-hidden="true"></svg>
              </button>
            </div>
          </div>

          <app-processing-indicator
            [status]="status()"
            [progress]="progress()"
            [errorMessage]="errorMessage()"
          />
        </div>
      </div>

      <!-- Output & Download Actions Panel -->
      @if (results().length > 0) {
        <section
          class="mt-5 fs-panel p-4 sm:p-5 animate-fs-enter"
          aria-label="Processed output results"
        >
          <div class="flex flex-col gap-3 border-b border-[var(--fs-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex items-start gap-2.5">
              <div class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-500/30 bg-[var(--fs-success-muted)] text-[var(--fs-success)]">
                <svg lucideCheckCircle2 [size]="16" aria-hidden="true"></svg>
              </div>
              <div>
                <h2 class="text-[14px] font-semibold text-[var(--fs-text)] tabular-nums">
                  Output ({{ results().length }} {{ results().length === 1 ? 'file' : 'files' }})
                </h2>
                <p class="text-[12px] text-[var(--fs-text-muted)]">
                  {{ results()[0].metadata.processingLocation === 'browser' ? 'Processed locally in your browser' : 'Processed on server in memory (not stored permanently)' }}
                </p>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              @if (results().length > 1) {
                <button
                  type="button"
                  (click)="requestZipDownload()"
                  class="fs-btn fs-btn-primary min-h-[42px] sm:min-h-[36px]"
                >
                  <svg lucideArchive [size]="15" aria-hidden="true"></svg>
                  <span>Download All as ZIP</span>
                </button>
              }
              <button
                type="button"
                (click)="resetRequested.emit()"
                class="fs-btn fs-btn-secondary min-h-[42px] sm:min-h-[36px]"
              >
                <svg lucideRefreshCw [size]="14" aria-hidden="true"></svg>
                <span>Process Another File</span>
              </button>
            </div>
          </div>

          <div class="mt-3 divide-y divide-[var(--fs-border)]">
            @for (res of results(); track res.id) {
              <div class="flex flex-col gap-3 py-3.5 first:pt-1.5 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <div class="min-w-0 space-y-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="truncate text-[13px] font-semibold text-[var(--fs-text)]">{{ res.metadata.fileName }}</span>
                    <span class="fs-tag uppercase !text-[var(--fs-text)]">{{ res.metadata.format }}</span>
                    <span
                      class="inline-flex items-center rounded-[6px] border px-2 py-0.5 text-[11.5px] font-semibold tabular-nums"
                      [style.border-color]="res.metadata.compressionRatioPercent >= 0 ? 'rgba(22, 163, 74, 0.35)' : 'var(--fs-border)'"
                      [style.background-color]="res.metadata.compressionRatioPercent >= 0 ? 'var(--fs-success-muted)' : 'var(--fs-surface-subtle)'"
                      [style.color]="res.metadata.compressionRatioPercent >= 0 ? 'var(--fs-success)' : 'var(--fs-text-muted)'"
                    >
                      {{ res.metadata.compressionRatioPercent >= 0 ? res.metadata.compressionRatioPercent + '% smaller' : Math.abs(res.metadata.compressionRatioPercent) + '% larger' }}
                    </span>
                  </div>

                  <p class="text-[12.5px] text-[var(--fs-text-muted)] tabular-nums">
                    {{ formatSize(res.metadata.originalSizeBytes) }}
                    @if (res.metadata.originalDimensions) {
                      ({{ res.metadata.originalDimensions.width }}×{{ res.metadata.originalDimensions.height }})
                    }
                    → <strong class="font-semibold text-[var(--fs-text)]">{{ formatSize(res.metadata.outputSizeBytes) }}</strong>
                    @if (res.metadata.outputDimensions) {
                      ({{ res.metadata.outputDimensions.width }}×{{ res.metadata.outputDimensions.height }} px
                      @if (res.metadata.outputDimensions.dpi) {
                        &#64; {{ res.metadata.outputDimensions.dpi }} DPI
                      })
                    }
                    @if (res.metadata.pageCount) {
                      · {{ res.metadata.pageCount }} {{ res.metadata.pageCount === 1 ? 'page' : 'pages' }}
                    }
                    · {{ res.metadata.processingTimeMs }} ms
                  </p>

                  @if (res.metadata.warnings?.length) {
                    @for (warn of res.metadata.warnings; track warn) {
                      <p class="mt-1 rounded-[8px] border border-amber-500/40 bg-[var(--fs-warning-muted)] px-3 py-1.5 text-[12px] font-medium text-[var(--fs-warning)]">
                        {{ warn }}
                      </p>
                    }
                  }
                </div>

                <button
                  type="button"
                  (click)="downloadOne(res)"
                  class="fs-btn fs-btn-primary min-h-[44px] sm:min-h-[38px] shrink-0"
                >
                  <svg lucideDownload [size]="15" aria-hidden="true"></svg>
                  <span>Download</span>
                </button>
              </div>
            }
          </div>
        </section>
      }

      <!-- Mobile Sticky Action Dock -->
      <div class="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--fs-border)] fs-glass-bar px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] lg:hidden">
        <div class="mx-auto flex max-w-xl items-center gap-2">
          @if (status() === 'processing') {
            <button
              type="button"
              (click)="cancelRequested.emit()"
              class="fs-btn fs-btn-lg min-h-[44px] fs-btn-danger flex-1"
            >
              Cancel Processing
            </button>
          } @else {
            <button
              type="button"
              [disabled]="!canProcess()"
              (click)="requestProcessing()"
              class="fs-btn fs-btn-lg min-h-[44px] fs-btn-primary flex-1"
            >
              {{ actionLabel() }}
            </button>
          }
          <button
            type="button"
            (click)="resetRequested.emit()"
            class="fs-btn fs-btn-lg min-h-[44px] min-w-[44px] fs-btn-secondary !px-3"
            aria-label="Reset"
          >
            <svg lucideRotateCcw [size]="16" aria-hidden="true"></svg>
          </button>
        </div>
      </div>
    </div>
  `,
})
export class ToolWorkspaceComponent {
  private readonly analytics = inject(AnalyticsService);
  private readonly toast = inject(ToastService);
  readonly title = input.required<string>();
  readonly subtitle = input.required<string>();
  readonly accept = input<string>('image/*');
  readonly acceptHint = input<string>('Supports JPEG, PNG, WebP, AVIF, TIFF');
  readonly multiple = input<boolean>(false);
  readonly actionLabel = input<string>('Process File');
  readonly executionMode = input<'browser' | 'server'>('browser');
  readonly showComparison = input<boolean>(true);
  readonly canProcess = input<boolean>(false);

  readonly files = input<QueuedFileItem[]>([]);
  readonly results = input<ProcessedResultItem[]>([]);
  readonly status = input<'idle' | 'processing' | 'done' | 'error'>('idle');
  readonly progress = input<ProcessingProgress | null>(null);
  readonly errorMessage = input<string | null>(null);

  readonly filesAdded = output<File[]>();
  readonly removeFile = output<string>();
  readonly processRequested = output<void>();
  readonly cancelRequested = output<void>();
  readonly resetRequested = output<void>();
  readonly downloadAllZipRequested = output<void>();

  readonly dragOver = signal<boolean>(false);
  readonly activeFileId = signal<string | null>(null);
  readonly Math = Math;
  private previousStatus: 'idle' | 'processing' | 'done' | 'error' = 'idle';

  constructor() {
    effect(() => {
      const currentStatus = this.status();
      if (this.previousStatus === 'processing' && currentStatus === 'done') {
        this.analytics.trackToolEvent('tool_processing_success', this.title());
      } else if (this.previousStatus === 'processing' && currentStatus === 'error') {
        this.analytics.trackToolEvent('tool_processing_failure', this.title());
      }
      this.previousStatus = currentStatus;
    });
  }

  readonly activeFile = computed(() => {
    const list = this.files();
    if (list.length === 0) return null;
    const id = this.activeFileId();
    return list.find((f) => f.id === id) ?? list[0];
  });

  readonly activeResult = computed(() => {
    const resList = this.results();
    if (resList.length === 0) return null;
    const af = this.activeFile();
    if (!af) return resList[0];
    return resList.find((r) => r.sourceName === af.file.name) ?? resList[0];
  });

  readonly originalPreviewLabel = computed(() => {
    const f = this.activeFile();
    return f ? this.formatSize(f.file.size) : 'Original';
  });

  readonly outputPreviewLabel = computed(() => {
    const r = this.activeResult();
    return r ? this.formatSize(r.metadata.outputSizeBytes) : 'Processed';
  });

  selectActiveFile(id: string): void {
    this.activeFileId.set(id);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    const list = event.dataTransfer?.files;
    if (list && list.length > 0) {
      this.emitValid(Array.from(list));
    }
  }

  onFileInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    if (inputEl.files && inputEl.files.length > 0) {
      this.emitValid(Array.from(inputEl.files));
      inputEl.value = '';
    }
  }

  /** Rejects files the tool cannot use (wrong type, empty) with a clear message, instead of ignoring them silently. */
  private emitValid(files: File[]): void {
    const rules = this.accept().split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
    const ok = (f: File): boolean => {
      if (rules.length === 0) return true;
      const name = f.name.toLowerCase();
      const type = f.type.toLowerCase();
      return rules.some((r) => (r.startsWith('.') ? name.endsWith(r) : r.endsWith('/*') ? type.startsWith(r.slice(0, -1)) : type === r));
    };
    const accepted: File[] = [];
    const problems: string[] = [];
    for (const f of files) {
      if (!ok(f)) problems.push(f.name + ': this file type is not supported here');
      else if (f.size === 0) problems.push(f.name + ': the file is empty');
      else accepted.push(f);
    }
    if (problems.length) {
      this.toast.show('warning', 'Some files were skipped', problems.slice(0, 3).join('; ') + '. ' + this.acceptHint());
    }
    if (accepted.length) this.filesAdded.emit(accepted);
  }

  formatSize(bytes: number): string {
    return formatBytes(bytes);
  }

  requestProcessing(): void {
    this.analytics.trackToolEvent('tool_processing_started', this.title());
    this.processRequested.emit();
  }

  requestZipDownload(): void {
    this.analytics.trackToolEvent('tool_download_started', this.title());
    this.downloadAllZipRequested.emit();
  }

  downloadOne(res: ProcessedResultItem): void {
    const url = URL.createObjectURL(res.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = res.metadata.fileName;
    a.click();
    this.analytics.trackToolEvent('tool_download_started', this.title());
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
