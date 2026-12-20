import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CsvParseError, csvToJson, detectCsvDelimiter, jsonToCsv, parseCsv, type CsvDelimiter } from '@filesetu/processing-core';
import { FileDropComponent } from '../../shared/components/file-drop.component';
import { CopyButtonComponent, UtilityShellComponent, downloadBlob } from '../../shared/components/utility-shell.component';

const MAX_CHARS = 5_000_000;

@Component({
  selector: 'app-csv-to-json',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent, FileDropComponent],
  template: `
    <app-utility-shell slug="csv-to-json">
      <div class="mb-3 flex flex-wrap gap-2" role="group" aria-label="Conversion direction">
        <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="dir() === 'csv'" [class.fs-btn-secondary]="dir() !== 'csv'" [attr.aria-pressed]="dir() === 'csv'" (click)="setDir('csv')">CSV → JSON</button>
        <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="dir() === 'json'" [class.fs-btn-secondary]="dir() !== 'json'" [attr.aria-pressed]="dir() === 'json'" (click)="setDir('json')">JSON → CSV</button>
      </div>

      <div class="fs-panel p-4">
        <app-file-drop [accept]="dir() === 'csv' ? '.csv,.tsv,.txt,text/csv,text/plain' : '.json,application/json,text/plain'" [maxSizeMb]="5"[label]="dir() === 'csv' ? 'Choose a CSV file or paste below' : 'Choose a JSON file or paste below'" hint="Up to 5 MB. The file is read in your browser and never uploaded." (filesSelected)="onFile($event)" />

        <label class="fs-label mt-4" for="cj-input">{{ dir() === 'csv' ? 'CSV input' : 'JSON input (an array of objects)' }}</label>
        <textarea id="cj-input" class="fs-input !h-48 font-mono text-[13px]" spellcheck="false" [placeholder]="dir() === 'csv' ? 'name,age,city\nAsha,29,Pune' : '[{&quot;name&quot;:&quot;Asha&quot;,&quot;age&quot;:29}]'"
          [ngModel]="input()" (ngModelChange)="input.set($event)"></textarea>

        <div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
          @if (dir() === 'csv') {
            <label class="flex items-center gap-1.5"><input type="checkbox" [ngModel]="hasHeader()" (ngModelChange)="hasHeader.set($event)" /> First row is the header</label>
            <label class="flex items-center gap-1.5"><input type="checkbox" [ngModel]="infer()" (ngModelChange)="infer.set($event)" /> Detect numbers, true/false and empty values</label>
            <label class="flex items-center gap-1.5"><input type="checkbox" [ngModel]="trim()" (ngModelChange)="trim.set($event)" /> Trim spaces</label>
          }
          <label class="flex items-center gap-1.5">Delimiter
            <select class="fs-select !h-8 !w-auto" aria-label="Delimiter" [ngModel]="delimiter()" (ngModelChange)="delimiter.set($event)">
              @if (dir() === 'csv') { <option value="auto">Auto-detect</option> }
              <option value=",">Comma</option><option value=";">Semicolon</option><option value="&#9;">Tab</option><option value="|">Pipe</option>
            </select>
          </label>
          @if (dir() === 'csv') {
            <label class="flex items-center gap-1.5">Indent
              <select class="fs-select !h-8 !w-auto" aria-label="JSON indent" [ngModel]="indent()" (ngModelChange)="indent.set($event)">
                <option value="2">2 spaces</option><option value="4">4 spaces</option><option value="0">Minified</option>
              </select>
            </label>
          }
        </div>
      </div>

      <div class="fs-panel mt-4 p-4" aria-live="polite">
        @if (outcome().error) {
          <p class="text-[13px] text-[var(--fs-danger,#dc2626)]" role="alert">{{ outcome().error }}</p>
        } @else if (outcome().text) {
          <div class="mb-2 flex flex-wrap items-center gap-2">
            <h2 class="text-[13px] font-semibold">{{ dir() === 'csv' ? 'JSON output' : 'CSV output' }}</h2>
            <span class="text-[12px] text-[var(--fs-text-muted)]">{{ outcome().info }}</span>
            <div class="ml-auto flex gap-2">
              <app-copy-button [text]="outcome().text" label="Copy" />
              <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" (click)="download()">Download</button>
            </div>
          </div>
          @for (w of outcome().warnings; track w) { <p class="mb-1 text-[12px] text-amber-700">{{ w }}</p> }
          <pre class="max-h-96 overflow-auto rounded-[10px] bg-[var(--fs-surface-subtle)] p-3 text-[12.5px]" data-testid="cj-output">{{ preview() }}</pre>
        } @else {
          <p class="text-[13px] text-[var(--fs-text-muted)]">Paste or upload data to convert it instantly.</p>
        }
      </div>
    </app-utility-shell>
  `,
})
export class CsvToJsonComponent {
  readonly dir = signal<'csv' | 'json'>('csv');
  readonly input = signal('');
  readonly hasHeader = signal(true);
  readonly infer = signal(true);
  readonly trim = signal(true);
  readonly delimiter = signal<string>('auto');
  readonly indent = signal('2');
  private fileBase = 'data';

  setDir(d: 'csv' | 'json'): void {
    this.dir.set(d);
    this.delimiter.set(d === 'csv' ? 'auto' : ',');
    this.input.set('');
  }

  onFile(files: File[]): void {
    const f = files[0];
    this.fileBase = f.name.replace(/\.[^.]+$/, '') || 'data';
    const reader = new FileReader();
    reader.onload = () => this.input.set(String(reader.result ?? '').replace(/^\uFEFF/, ''));
    reader.onerror = () => this.input.set('');
    reader.readAsText(f);
  }

  readonly outcome = computed<{ text: string; error: string; info: string; warnings: string[] }>(() => {
    const raw = this.input();
    const empty = { text: '', error: '', info: '', warnings: [] as string[] };
    if (raw.trim() === '') return empty;
    if (raw.length > MAX_CHARS) return { ...empty, error: 'The input is too large. Please keep it under 5 MB.' };
    try {
      if (this.dir() === 'csv') {
        const d = (this.delimiter() === 'auto' ? detectCsvDelimiter(raw) : this.delimiter()) as CsvDelimiter;
        const rows = parseCsv(raw, d);
        const res = csvToJson(rows, { hasHeader: this.hasHeader(), inferTypes: this.infer(), trim: this.trim() });
        const text = JSON.stringify(res.data, null, Number(this.indent()) || undefined);
        return { text, error: '', info: `${res.rowCount} row${res.rowCount === 1 ? '' : 's'}, ${res.headers.length || (res.data[0] as unknown[] | undefined)?.length || 0} columns`, warnings: res.warnings };
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch (e) {
        return { ...empty, error: `Invalid JSON: ${(e as Error).message}` };
      }
      const text = jsonToCsv(parsed, (this.delimiter() === 'auto' ? ',' : this.delimiter()) as CsvDelimiter);
      return { text, error: '', info: `${(parsed as unknown[]).length} rows`, warnings: [] };
    } catch (e) {
      return { ...empty, error: e instanceof CsvParseError || e instanceof RangeError ? e.message : 'Could not convert this input.' };
    }
  });

  /** Large outputs are truncated on screen only; copy and download always use the full text. */
  readonly preview = computed(() => {
    const t = this.outcome().text;
    return t.length > 200_000 ? t.slice(0, 200_000) + '\n… (preview truncated – use Copy or Download for the full output)' : t;
  });

  download(): void {
    const isCsv = this.dir() === 'csv';
    downloadBlob(new Blob([this.outcome().text], { type: isCsv ? 'application/json' : 'text/csv;charset=utf-8' }), `${this.fileBase}.${isCsv ? 'json' : 'csv'}`);
  }
}
