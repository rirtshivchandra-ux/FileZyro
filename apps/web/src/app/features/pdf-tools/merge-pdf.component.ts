import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { ProcessingProgress } from '@filesetu/shared-types';
import { LucideGripVertical } from '../../shared/icons/lucide-icons';
import { BrowserPdfEngineService } from '../../core/services/browser-pdf-engine.service';
import { FileProcessingApiService } from '../../core/services/file-processing-api.service';
import { PendingFilesService } from '../../core/services/pending-files.service';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ProcessedResultItem,
  QueuedFileItem,
  ToolWorkspaceComponent,
} from '../../shared/components/tool-workspace.component';

@Component({
  selector: 'app-merge-pdf',
  standalone: true,
  imports: [FormsModule, CdkDropList, CdkDrag, ToolWorkspaceComponent, LucideGripVertical],
  template: `
    <app-tool-workspace
      title="Merge PDF"
      subtitle="Combine multiple PDFs into one clean document. Drag files below to reorder pages before merging."
      accept="application/pdf"
      acceptHint="Select 2 or more PDF files · Drag to reorder"
      [multiple]="true"
      actionLabel="Merge PDFs"
      [executionMode]="engineMode()"
      [showComparison]="false"
      [canProcess]="files().length >= 2"
      [files]="files()"
      [results]="results()"
      [status]="status()"
      [progress]="progress()"
      [errorMessage]="errorMessage()"
      (filesAdded)="onFilesAdded($event)"
      (removeFile)="onRemoveFile($event)"
      (processRequested)="merge()"
      (cancelRequested)="cancel()"
      (resetRequested)="reset()"
    >
      <div tool-preview class="space-y-2">
        <p class="text-[12px] font-medium text-[var(--fs-text-muted)] tabular-nums">
          Drag to set merge order ({{ files().length }} PDFs):
        </p>
        <div cdkDropList (cdkDropListDropped)="onDropOrder($event)" class="space-y-1.5">
          @for (item of files(); track item.id; let idx = $index) {
            <div
              cdkDrag
              class="flex items-center gap-2.5 rounded-[8px] border border-[var(--fs-border)] bg-[var(--fs-bg)] px-3 py-2 cursor-move hover:border-[var(--fs-border-strong)]"
            >
              <svg lucideGripVertical [size]="14" class="text-[var(--fs-text-subtle)]"></svg>
              <span class="flex h-5 w-5 items-center justify-center rounded-[5px] bg-[var(--fs-surface-subtle)] text-[11px] font-semibold tabular-nums text-[var(--fs-text)]">
                {{ idx + 1 }}
              </span>
              <span class="truncate text-[12.5px] font-medium text-[var(--fs-text)]">{{ item.file.name }}</span>
            </div>
          }
        </div>
      </div>

      <div tool-settings class="space-y-4">
        <div>
          <label class="fs-label">Processing Engine</label>
          <select [ngModel]="engineMode()" (ngModelChange)="engineMode.set($event)" class="fs-select">
            <option value="browser">Browser Local (pdf-lib · Private)</option>
            <option value="server">Server API (Large Files)</option>
          </select>
        </div>
        <p class="rounded-[8px] border border-[var(--fs-border)] bg-[var(--fs-bg)] p-3 text-[12px] text-[var(--fs-text-muted)]">
          Add at least two PDF files, drag them into the desired sequence, and click Merge PDFs.
        </p>
      </div>
    </app-tool-workspace>
  `,
})
export class MergePdfComponent implements OnInit {
  private readonly seo = inject(SeoService);
  private readonly pdfEngine = inject(BrowserPdfEngineService);
  private readonly api = inject(FileProcessingApiService);
  private readonly pendingFiles = inject(PendingFilesService);
  private readonly toast = inject(ToastService);

  readonly engineMode = signal<'browser' | 'server'>('browser');
  readonly files = signal<QueuedFileItem[]>([]);
  readonly results = signal<ProcessedResultItem[]>([]);
  readonly status = signal<'idle' | 'processing' | 'done' | 'error'>('idle');
  readonly progress = signal<ProcessingProgress | null>(null);
  readonly errorMessage = signal<string | null>(null);
  private abortController?: AbortController;

  ngOnInit(): void {
    this.seo.updatePageMeta({
      title: 'Merge PDF Files Online Free & Private | FileZyro',
      description: 'Combine multiple PDF documents in exact order locally in your browser.',
      path: '/merge-pdf',
    });
    const transferred = this.pendingFiles.consumeFiles();
    if (transferred.length > 0) this.onFilesAdded(transferred);
  }

  onFilesAdded(newFiles: File[]): void {
    const pdfs = newFiles.filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (pdfs.length === 0) return;
    const items = pdfs.map((file) => ({
      id: `${file.name}-${Date.now()}-${Math.random()}`,
      file,
      previewUrl: null,
    }));
    this.files.update((cur) => [...cur, ...items]);
  }

  onRemoveFile(id: string): void {
    this.files.update((list) => list.filter((i) => i.id !== id));
  }

  onDropOrder(event: CdkDragDrop<QueuedFileItem[]>): void {
    this.files.update((list) => {
      const copy = [...list];
      moveItemInArray(copy, event.previousIndex, event.currentIndex);
      return copy;
    });
  }

  async merge(): Promise<void> {
    const list = this.files();
    if (list.length < 2) return;
    this.abortController = new AbortController();
    this.status.set('processing');
    this.errorMessage.set(null);

    try {
      let outItem: ProcessedResultItem;
      if (this.engineMode() === 'server') {
        const fd = new FormData();
        for (const item of list) fd.append('files', item.file);
        const res = await this.api.postMultipartBinary(
          '/pdf/merge',
          fd,
          (p) => this.progress.set(p),
          this.abortController.signal,
        );
        outItem = {
          id: 'merged',
          sourceName: 'merged',
          blob: res.blob,
          previewUrl: null,
          metadata: res.metadata,
        };
      } else {
        const res = await this.pdfEngine.mergePdfs(
          list.map((i) => i.file),
          {
            signal: this.abortController.signal,
            onProgress: (p) => this.progress.set(p),
          },
        );
        outItem = {
          id: 'merged',
          sourceName: 'merged',
          blob: new Blob([res.data as BlobPart], { type: 'application/pdf' }),
          previewUrl: null,
          metadata: res.metadata,
        };
      }

      this.results.set([outItem]);
      this.status.set('done');
      this.toast.show('success', 'PDFs merged', `${outItem.metadata.pageCount} total pages.`);
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        this.status.set('idle');
      } else {
        this.status.set('error');
        this.errorMessage.set((err as Error).message || 'Merge failed.');
      }
    }
  }

  cancel(): void {
    this.abortController?.abort();
  }

  reset(): void {
    this.abortController?.abort();
    this.files.set([]);
    this.results.set([]);
    this.status.set('idle');
    this.progress.set(null);
    this.errorMessage.set(null);
  }
}
