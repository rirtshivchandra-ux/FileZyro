import { Component, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';
import { LucideUpload } from '../icons/lucide-icons';

/**
 * Drag-and-drop / click-to-choose file picker with client-side type and size validation.
 * Emits only the files that pass; rejected files are explained in a toast.
 */
@Component({
  selector: 'app-file-drop',
  standalone: true,
  imports: [LucideUpload],
  template: `
    <label
      class="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[12px] border-2 border-dashed px-4 py-8 text-center transition-colors focus-within:ring-2 focus-within:ring-[var(--fs-primary)]"
      [style.border-color]="dragging() ? 'var(--fs-primary)' : 'var(--fs-border-strong)'"
      [style.background-color]="dragging() ? 'var(--fs-primary-muted)' : 'var(--fs-bg)'"
      (dragover)="onDragOver($event)"
      (dragleave)="dragging.set(false)"
      (drop)="onDrop($event)"
    >
      <input #input type="file" class="sr-only" [attr.accept]="accept()" [multiple]="multiple()" (change)="onPick($event)" />
      <svg lucideUpload [size]="22" class="text-[var(--fs-primary)]"></svg>
      <span class="text-[13.5px] font-semibold text-[var(--fs-text)]">{{ label() }}</span>
      <span class="text-[12px] text-[var(--fs-text-muted)]">{{ hint() }}</span>
    </label>
  `,
})
export class FileDropComponent {
  private readonly toast = inject(ToastService);
  private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('input');

  /** Comma-separated MIME types and/or extensions, as for <input accept>. */
  readonly accept = input<string>('');
  readonly multiple = input<boolean>(false);
  readonly maxSizeMb = input<number>(50);
  readonly maxFiles = input<number>(50);
  readonly label = input<string>('Drop files here or click to choose');
  readonly hint = input<string>('');
  readonly filesSelected = output<File[]>();
  readonly dragging = signal(false);

  onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.dragging.set(true);
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.dragging.set(false);
    this.handle(Array.from(e.dataTransfer?.files ?? []));
  }

  onPick(e: Event): void {
    const el = e.target as HTMLInputElement;
    this.handle(Array.from(el.files ?? []));
    el.value = ''; // allow choosing the same file again
  }

  private matches(file: File): boolean {
    const rules = this.accept().split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
    if (rules.length === 0) return true;
    const name = file.name.toLowerCase();
    const type = file.type.toLowerCase();
    return rules.some((r) => (r.startsWith('.') ? name.endsWith(r) : r.endsWith('/*') ? type.startsWith(r.slice(0, -1)) : type === r));
  }

  private handle(files: File[]): void {
    if (files.length === 0) return;
    const maxBytes = this.maxSizeMb() * 1024 * 1024;
    const accepted: File[] = [];
    const problems: string[] = [];
    for (const f of files) {
      if (!this.matches(f)) problems.push(`${f.name}: unsupported file type`);
      else if (f.size === 0) problems.push(`${f.name}: the file is empty`);
      else if (f.size > maxBytes) problems.push(`${f.name}: larger than ${this.maxSizeMb()} MB`);
      else accepted.push(f);
    }
    let result = this.multiple() ? accepted : accepted.slice(0, 1);
    if (result.length > this.maxFiles()) {
      problems.push(`Only the first ${this.maxFiles()} files were added`);
      result = result.slice(0, this.maxFiles());
    }
    if (problems.length) this.toast.show('warning', 'Some files were skipped', problems.slice(0, 4).join('; '));
    if (result.length) this.filesSelected.emit(result);
  }
}
