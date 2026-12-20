import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GOVERNMENT_DOCUMENT_PRESETS } from '@filesetu/processing-core';
import type { GovernmentDocumentPreset, ProcessingProgress } from '@filesetu/shared-types';
import { LucideExternalLink, LucideShieldAlert } from '../../shared/icons/lucide-icons';
import { FileProcessingApiService } from '../../core/services/file-processing-api.service';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ProcessedResultItem,
  QueuedFileItem,
  ToolWorkspaceComponent,
} from '../../shared/components/tool-workspace.component';

@Component({
  selector: 'app-passport-photo-maker',
  standalone: true,
  imports: [FormsModule, ToolWorkspaceComponent, LucideExternalLink, LucideShieldAlert],
  template: `
    <app-tool-workspace
      title="Passport & Exam Photo Maker"
      subtitle="Prepare passport-style photos with available size presets or create printable A4 photo sheets. Confirm current requirements with the destination organization."
      accept="image/jpeg,image/png,image/webp"
      acceptHint="Supports JPEG, PNG, WebP · White canvas background & exact KB validation"
      [multiple]="false"
      [actionLabel]="a4Sheet() ? 'Generate A4 Sheet' : 'Generate Passport Photo'"
      executionMode="server"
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
        <div>
          <label for="presetSel" class="fs-label">
            Portal / Exam Preset
          </label>
          <select
            id="presetSel"
            [ngModel]="selectedPresetId()"
            (ngModelChange)="onPresetChange($event)"
            class="fs-select"
          >
            @for (p of photoPresets; track p.id) {
              <option [value]="p.id">{{ p.name }}</option>
            }
            <option value="custom">Custom Dimensions &amp; KB</option>
          </select>
        </div>

        @if (activePreset(); as p) {
          <div class="rounded-[8px] border border-[var(--fs-border)] bg-[var(--fs-bg)] p-3 text-[12px] space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="font-semibold text-[var(--fs-text)]">{{ p.name }}</span>
              <span class="fs-tag tabular-nums !text-[var(--fs-success)] !bg-[var(--fs-success-muted)] !border-emerald-500/30">
                Preset reviewed {{ p.lastVerifiedDate }}
              </span>
            </div>
            <p class="text-[var(--fs-text-muted)] tabular-nums">
              {{ p.width }} × {{ p.height }} {{ p.unit }} &#64; {{ p.dpi }} DPI ·
              {{ p.minSizeKb ?? 0 }}–{{ p.maxSizeKb ?? '∞' }} KB {{ p.format.toUpperCase() }}
            </p>
            <p class="text-[var(--fs-text-muted)]">{{ p.notes }}</p>
            <p class="text-[11px] text-[var(--fs-text-subtle)]">
              Source:
              <a [href]="p.sourceUrl" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 font-medium text-[var(--fs-primary)] hover:underline">
                <span>{{ p.sourceName }}</span>
                <svg lucideExternalLink [size]="11"></svg>
              </a>
            </p>
            <p class="text-[11px] text-[var(--fs-text-subtle)]">{{ p.verificationNote }} Always confirm against the official source before submitting.</p>
          </div>
        }

        <div class="grid grid-cols-3 gap-2">
          <div>
            <label for="ppWidth" class="fs-label">Width</label>
            <input id="ppWidth" type="number" step="any" [ngModel]="width()" (ngModelChange)="width.set(+$event)" class="fs-input !h-8 !text-[12px] tabular-nums" />
          </div>
          <div>
            <label for="ppHeight" class="fs-label">Height</label>
            <input id="ppHeight" type="number" step="any" [ngModel]="height()" (ngModelChange)="height.set(+$event)" class="fs-input !h-8 !text-[12px] tabular-nums" />
          </div>
          <div>
            <label for="ppUnit" class="fs-label">Unit</label>
            <select id="ppUnit" [ngModel]="unit()" (ngModelChange)="unit.set($event)" class="fs-select !h-8 !text-[12px]">
              <option value="cm">cm</option>
              <option value="mm">mm</option>
              <option value="in">in</option>
              <option value="px">px</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-2">
          <div>
            <label for="ppDpi" class="fs-label">DPI</label>
            <input id="ppDpi" type="number" [ngModel]="dpi()" (ngModelChange)="dpi.set(+$event)" class="fs-input !h-8 !text-[12px] tabular-nums" />
          </div>
          <div>
            <label for="ppMin" class="fs-label">Min KB</label>
            <input id="ppMin" type="number" [ngModel]="minKb()" (ngModelChange)="minKb.set($event ? +$event : null)" class="fs-input !h-8 !text-[12px] tabular-nums" />
          </div>
          <div>
            <label for="ppMax" class="fs-label">Max KB</label>
            <input id="ppMax" type="number" [ngModel]="maxKb()" (ngModelChange)="maxKb.set($event ? +$event : null)" class="fs-input !h-8 !text-[12px] tabular-nums" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="ppFit" class="fs-label">Canvas Fit</label>
            <select id="ppFit" [ngModel]="fit()" (ngModelChange)="fit.set($event)" class="fs-select !h-8 !text-[12px]">
              <option value="cover">Fill Frame (Crop Edges)</option>
              <option value="contain">Fit Inside White Canvas</option>
            </select>
          </div>
          <div>
            <label for="ppBg" class="fs-label">Background</label>
            <input id="ppBg" type="text" [ngModel]="backgroundColor()" (ngModelChange)="backgroundColor.set($event)" class="fs-input !h-8 !text-[12px] font-mono" />
          </div>
        </div>

        <div class="rounded-[8px] border border-[var(--fs-border)] bg-[var(--fs-bg)] p-3 space-y-2">
          <label class="flex items-center gap-2 text-[12.5px] font-medium text-[var(--fs-text)] cursor-pointer">
            <input type="checkbox" [ngModel]="a4Sheet()" (ngModelChange)="a4Sheet.set($event)" class="h-4 w-4 rounded accent-[var(--fs-primary)]" />
            <span>Create printable A4 sheet with multiple copies</span>
          </label>
          @if (a4Sheet()) {
            <div class="flex items-center gap-2.5">
              <label for="ppCopies" class="text-[12px] text-[var(--fs-text-muted)]">Copies:</label>
              <input id="ppCopies" type="number" min="2" max="20" [ngModel]="sheetCopies()" (ngModelChange)="sheetCopies.set(+$event)" class="fs-input !h-8 !w-20 !text-[12px] tabular-nums" />
            </div>
          }
        </div>

        <div class="flex items-start gap-2 rounded-[8px] border border-amber-500/30 bg-[var(--fs-warning-muted)] p-2.5 text-[11.5px] text-[var(--fs-warning)]">
          <svg lucideShieldAlert [size]="14" class="mt-0.5 shrink-0"></svg>
          <span>Adjusts dimensions, white canvas padding, and file size only—never alters facial identity or document content.</span>
        </div>
      </div>
    </app-tool-workspace>
  `,
})
export class PassportPhotoMakerComponent implements OnInit, OnDestroy {
  private readonly seo = inject(SeoService);
  private readonly api = inject(FileProcessingApiService);
  private readonly toast = inject(ToastService);

  readonly photoPresets: GovernmentDocumentPreset[] = GOVERNMENT_DOCUMENT_PRESETS.filter(
    (p) => p.documentType === 'photo',
  );

  readonly selectedPresetId = signal<string>('passport-india-photo');
  readonly activePreset = computed<GovernmentDocumentPreset | null>(
    () => this.photoPresets.find((p) => p.id === this.selectedPresetId()) ?? null,
  );

  readonly width = signal<number>(630);
  readonly height = signal<number>(810);
  readonly unit = signal<'px' | 'cm' | 'mm' | 'in'>('px');
  readonly dpi = signal<number>(300);
  readonly minKb = signal<number | null>(10);
  readonly maxKb = signal<number | null>(250);
  readonly fit = signal<'cover' | 'contain'>('cover');
  readonly backgroundColor = signal<string>('#ffffff');
  readonly a4Sheet = signal<boolean>(false);
  readonly sheetCopies = signal<number>(8);

  readonly files = signal<QueuedFileItem[]>([]);
  readonly results = signal<ProcessedResultItem[]>([]);
  readonly status = signal<'idle' | 'processing' | 'done' | 'error'>('idle');
  readonly progress = signal<ProcessingProgress | null>(null);
  readonly errorMessage = signal<string | null>(null);
  private abortController?: AbortController;

  ngOnInit(): void {
    this.seo.updatePageMeta({
      title: 'Indian Passport & Exam Photo Maker (SSC, UPSC, NEET, JEE, PAN) | FileZyro',
      description:
        'Prepare passport-style photos, printable sheets, and images using editable size presets. Confirm current requirements with the destination organization.',
      path: '/passport-photo-maker',
    });
    this.onPresetChange('passport-india-photo');
  }

  ngOnDestroy(): void {
    this.revokeAll();
  }

  private revokeAll(): void {
    for (const f of this.files()) if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    for (const r of this.results()) if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
  }

  onPresetChange(id: string): void {
    this.selectedPresetId.set(id);
    const preset = this.photoPresets.find((p) => p.id === id);
    if (!preset) return;
    this.width.set(preset.width);
    this.height.set(preset.height);
    this.unit.set(preset.unit);
    this.dpi.set(preset.dpi);
    this.minKb.set(preset.minSizeKb ?? null);
    this.maxKb.set(preset.maxSizeKb ?? null);
    this.backgroundColor.set(preset.backgroundColor ?? '#ffffff');
  }

  onFilesAdded(newFiles: File[]): void {
    const file = newFiles.find((f) => f.type.startsWith('image/'));
    if (!file) return;
    this.reset();
    this.files.set([
      {
        id: file.name + ":" + file.size,
        file,
        previewUrl: URL.createObjectURL(file),
      },
    ]);
  }

  async process(): Promise<void> {
    const item = this.files()[0];
    if (!item) return;
    const problem = this.validate();
    if (problem) {
      this.status.set('error');
      this.errorMessage.set(problem);
      return;
    }
    this.abortController = new AbortController();
    this.status.set('processing');
    this.errorMessage.set(null);

    try {
      const fd = new FormData();
      fd.append('file', item.file);
      if (this.selectedPresetId() !== 'custom') {
        fd.append('presetId', this.selectedPresetId());
      }
      fd.append('width', String(this.width()));
      fd.append('height', String(this.height()));
      fd.append('unit', this.unit());
      fd.append('dpi', String(this.dpi()));
      if (this.minKb()) fd.append('minSizeKb', String(this.minKb()));
      if (this.maxKb()) fd.append('maxSizeKb', String(this.maxKb()));
      fd.append('fit', this.fit());
      fd.append('backgroundColor', this.backgroundColor());
      fd.append('a4Sheet', String(this.a4Sheet()));
      fd.append('sheetCopies', String(this.sheetCopies()));

      const res = await this.api.postMultipartBinary(
        '/document/passport-photo',
        fd,
        (p) => this.progress.set(p),
        this.abortController.signal,
      );

      this.results.set([
        {
          id: 'passport-out',
          sourceName: item.file.name,
          blob: res.blob,
          previewUrl: URL.createObjectURL(res.blob),
          metadata: res.metadata,
          diagnostics: res.diagnostics,
        },
      ]);
      this.status.set('done');
      this.toast.show('success', 'Passport photo ready');
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        this.status.set('idle');
      } else {
        this.status.set('error');
        this.errorMessage.set((err as Error).message || 'Processing failed.');
      }
    }
  }

  /** Checks the settings before uploading so mistakes are explained instead of failing on the server. */
  private validate(): string | null {
    if (!(this.width() > 0) || !(this.height() > 0)) return 'Enter a width and height greater than 0.';
    if (!(this.dpi() >= 72 && this.dpi() <= 1200)) return 'DPI should be between 72 and 1200.';
    const mn = this.minKb();
    const mx = this.maxKb();
    if (mn !== null && mx !== null && mn > mx) return 'Minimum KB cannot be larger than maximum KB.';
    if (!/^#[0-9a-fA-F]{6}$/.test(this.backgroundColor())) return 'Background must be a colour like #ffffff.';
    if (this.a4Sheet() && !(this.sheetCopies() >= 2 && this.sheetCopies() <= 20)) return 'Copies on the A4 sheet must be between 2 and 20.';
    return null;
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
