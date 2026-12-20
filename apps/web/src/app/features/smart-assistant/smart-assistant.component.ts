import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RuleBasedInstructionParser } from '@filesetu/processing-core';
import type {
  ProcessingProgress,
  SmartAssistantExtractedSettings,
} from '@filesetu/shared-types';
import { LucideCheckCircle2, LucideSparkles } from '../../shared/icons/lucide-icons';
import { FileProcessingApiService } from '../../core/services/file-processing-api.service';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ProcessedResultItem,
  QueuedFileItem,
  ToolWorkspaceComponent,
} from '../../shared/components/tool-workspace.component';

@Component({
  selector: 'app-smart-assistant',
  standalone: true,
  imports: [FormsModule, ToolWorkspaceComponent, LucideSparkles, LucideCheckCircle2],
  template: `
    <app-tool-workspace
      title="Smart File Assistant"
      subtitle="Describe what you need in plain English. FileZyro extracts the dimensions, DPI, format, and size limit for your confirmation before executing."
      accept="image/jpeg,image/png,image/webp,image/tiff"
      acceptHint="Upload an image and describe your exact requirements below"
      [multiple]="false"
      actionLabel="Confirm & Execute"
      executionMode="server"
      [canProcess]="files().length > 0 && confirmed()"
      [files]="files()"
      [results]="results()"
      [status]="status()"
      [progress]="progress()"
      [errorMessage]="errorMessage()"
      (filesAdded)="onFilesAdded($event)"
      (removeFile)="reset()"
      (processRequested)="execute()"
      (cancelRequested)="cancel()"
      (resetRequested)="reset()"
    >
      <div tool-extra-left class="fs-panel p-4 space-y-3">
        <div class="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--fs-text-subtle)]">
          <svg lucideSparkles [size]="14" class="text-[var(--fs-primary)]"></svg>
          <span>Natural Language Instruction (Rule-Based Parser v1)</span>
        </div>
        <textarea
          rows="3"
          [ngModel]="instruction()"
          (ngModelChange)="instruction.set($event)"
          placeholder="Example: Resize my photo to 3.5 cm by 4.5 cm, JPEG format, 300 DPI and maximum 100 KB."
          class="fs-textarea"
        ></textarea>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-1.5">
            @for (ex of examplePrompts; track ex) {
              <button
                type="button"
                (click)="useExample(ex)"
                class="fs-btn fs-btn-secondary fs-btn-sm !h-auto !py-1 !text-[11px] !whitespace-normal text-left"
              >
                {{ ex }}
              </button>
            }
          </div>
          <button
            type="button"
            (click)="analyzeInstruction()"
            class="fs-btn fs-btn-primary shrink-0"
          >
            Interpret Instruction
          </button>
        </div>
      </div>

      <div tool-settings class="space-y-4">
        @if (parsed(); as p) {
          <div class="rounded-[8px] border border-[var(--fs-border)] bg-[var(--fs-bg)] p-3.5 space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-[12.5px] font-semibold text-[var(--fs-text)]">Interpreted Settings</span>
              <span class="fs-tag tabular-nums !text-[var(--fs-primary)] !border-[var(--fs-primary-border)] !bg-[var(--fs-primary-muted)]">
                Confidence {{ Math.round(p.confidence * 100) }}%
              </span>
            </div>
            <p class="text-[12px] text-[var(--fs-text-muted)]">{{ p.summary }}</p>

            <div class="grid grid-cols-2 gap-2 pt-1 text-[12px] tabular-nums">
              <div class="rounded-[6px] border border-[var(--fs-border)] bg-[var(--fs-surface)] p-2">
                <span class="text-[var(--fs-text-subtle)]">Operation:</span>
                <strong class="ml-1 capitalize font-medium text-[var(--fs-text)]">{{ p.operation }}</strong>
              </div>
              <div class="rounded-[6px] border border-[var(--fs-border)] bg-[var(--fs-surface)] p-2">
                <span class="text-[var(--fs-text-subtle)]">Format:</span>
                <strong class="ml-1 uppercase font-medium text-[var(--fs-text)]">{{ p.format ?? 'jpeg' }}</strong>
              </div>
              @if (p.width && p.height) {
                <div class="rounded-[6px] border border-[var(--fs-border)] bg-[var(--fs-surface)] p-2">
                  <span class="text-[var(--fs-text-subtle)]">Size:</span>
                  <strong class="ml-1 font-medium text-[var(--fs-text)]">{{ p.width }} × {{ p.height }} {{ p.unit }}</strong>
                </div>
              }
              @if (p.dpi) {
                <div class="rounded-[6px] border border-[var(--fs-border)] bg-[var(--fs-surface)] p-2">
                  <span class="text-[var(--fs-text-subtle)]">DPI:</span>
                  <strong class="ml-1 font-medium text-[var(--fs-text)]">{{ p.dpi }}</strong>
                </div>
              }
              @if (p.targetMaxSizeKb) {
                <div class="rounded-[6px] border border-[var(--fs-border)] bg-[var(--fs-surface)] p-2">
                  <span class="text-[var(--fs-text-subtle)]">Max Size:</span>
                  <strong class="ml-1 font-medium text-[var(--fs-text)]">{{ p.targetMaxSizeKb }} KB</strong>
                </div>
              }
            </div>

            <label class="mt-2 flex items-center gap-2 text-[12.5px] font-medium text-[var(--fs-text)] cursor-pointer">
              <input
                type="checkbox"
                [ngModel]="confirmed()"
                (ngModelChange)="confirmed.set($event)"
                class="h-4 w-4 rounded accent-[var(--fs-primary)]"
              />
              <svg lucideCheckCircle2 [size]="14" class="text-[var(--fs-success)]"></svg>
              <span>Confirm extracted settings</span>
            </label>
          </div>
        } @else {
          <p class="text-[12.5px] text-[var(--fs-text-muted)]">
            Enter an instruction and click <strong>Interpret Instruction</strong> to preview extracted settings.
          </p>
        }
      </div>
    </app-tool-workspace>
  `,
})
export class SmartAssistantComponent implements OnInit, OnDestroy {
  private readonly seo = inject(SeoService);
  private readonly api = inject(FileProcessingApiService);
  private readonly toast = inject(ToastService);
  private readonly parser = new RuleBasedInstructionParser();

  readonly Math = Math;
  readonly examplePrompts = [
    'Resize my photo to 3.5 cm by 4.5 cm, JPEG format, 300 DPI and maximum 100 KB.',
    'Compress to under 50 KB in WebP format',
    'Resize to 800x600 px PNG',
  ];

  readonly instruction = signal(
    'Resize my photo to 3.5 cm by 4.5 cm, JPEG format, 300 DPI and maximum 100 KB.',
  );
  readonly parsed = signal<SmartAssistantExtractedSettings | null>(null);
  readonly confirmed = signal<boolean>(false);

  readonly files = signal<QueuedFileItem[]>([]);
  readonly results = signal<ProcessedResultItem[]>([]);
  readonly status = signal<'idle' | 'processing' | 'done' | 'error'>('idle');
  readonly progress = signal<ProcessingProgress | null>(null);
  readonly errorMessage = signal<string | null>(null);
  private abortController?: AbortController;

  ngOnInit(): void {
    this.seo.updatePageMeta({
      title: 'Smart File Assistant – Natural Language File Processing | FileZyro',
      description: 'Describe resize, DPI, format, and KB limits in plain English and process automatically.',
      path: '/smart-assistant',
    });
    void this.analyzeInstruction();
  }

  ngOnDestroy(): void {
    this.revokeAll();
  }

  private revokeAll(): void {
    for (const f of this.files()) if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    for (const r of this.results()) if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
  }

  useExample(text: string): void {
    this.instruction.set(text);
    void this.analyzeInstruction();
  }

  async analyzeInstruction(): Promise<void> {
    const res = await this.parser.parse(this.instruction());
    this.parsed.set(res);
    this.confirmed.set(res.confidence >= 0.4);
  }

  onFilesAdded(newFiles: File[]): void {
    const file = newFiles.find((f) => f.type.startsWith('image/'));
    if (!file) return;
    this.revokeAll();
    this.results.set([]);
    this.files.set([{ id: file.name + ":" + file.size, file, previewUrl: URL.createObjectURL(file) }]);
  }

  async execute(): Promise<void> {
    const item = this.files()[0];
    const p = this.parsed();
    if (!item || !p || !this.confirmed()) return;

    this.abortController = new AbortController();
    this.status.set('processing');
    this.errorMessage.set(null);

    try {
      const fd = new FormData();
      fd.append('file', item.file);

      let endpoint = '/image/compress';
      if (p.operation === 'rotate' && p.angle !== undefined) {
        endpoint = '/image/rotate';
        fd.append('angle', String(p.angle));
        if (p.format) fd.append('format', p.format);
      } else {
        // Compress endpoint supports width/height/unit/dpi/format + target byte bounds together!
        if (p.width) fd.append('width', String(p.width));
        if (p.height) fd.append('height', String(p.height));
        if (p.unit) fd.append('unit', p.unit);
        if (p.dpi) fd.append('dpi', String(p.dpi));
        fd.append('format', p.format ?? 'jpeg');
        if (p.targetMaxSizeKb) fd.append('maxSizeBytes', String(Math.round(p.targetMaxSizeKb * 1024)));
        if (p.targetMinSizeKb) fd.append('minSizeBytes', String(Math.round(p.targetMinSizeKb * 1024)));
        fd.append('maintainAspectRatio', String(!(p.width && p.height)));
      }

      const res = await this.api.postMultipartBinary(
        endpoint,
        fd,
        (prog) => this.progress.set(prog),
        this.abortController.signal,
      );

      this.results.set([
        {
          id: 'assistant-out',
          sourceName: item.file.name,
          blob: res.blob,
          previewUrl: URL.createObjectURL(res.blob),
          metadata: res.metadata,
          diagnostics: res.diagnostics,
        },
      ]);
      this.status.set('done');
      this.toast.show('success', 'Assistant task completed');
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        this.status.set('idle');
      } else {
        this.status.set('error');
        this.errorMessage.set((err as Error).message || 'Assistant execution failed.');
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
