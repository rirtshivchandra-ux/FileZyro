import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class PendingFilesService {
  private readonly pending = signal<File[]>([]);

  setFiles(files: File[]): void {
    this.pending.set(files);
  }

  consumeFiles(): File[] {
    const files = this.pending();
    if (files.length > 0) {
      this.pending.set([]);
    }
    return files;
  }
}
