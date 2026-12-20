import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { convertCase, type TextCase } from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent, downloadBlob } from '../../shared/components/utility-shell.component';

@Component({
  selector: 'app-text-case-converter',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="text-case-converter">
      <div class="fs-panel p-4">
        <label class="fs-label" for="tc-input">Your text</label>
        <textarea
          id="tc-input"
          class="fs-input min-h-[160px] w-full resize-y leading-6"
          placeholder="Type or paste text, then choose a case…"
          [ngModel]="text()"
          (ngModelChange)="text.set($event)"
        ></textarea>

        <div class="mt-3 flex flex-wrap gap-2" role="group" aria-label="Choose a case">
          @for (m of modes; track m.id) {
            <button
              type="button"
              class="fs-btn fs-btn-sm"
              [class.fs-btn-primary]="mode() === m.id"
              [class.fs-btn-secondary]="mode() !== m.id"
              [attr.aria-pressed]="mode() === m.id"
              (click)="mode.set(m.id)"
            >{{ m.label }}</button>
          }
        </div>

        <label class="fs-label mt-4" for="tc-output">Result</label>
        <textarea
          id="tc-output"
          class="fs-input min-h-[160px] w-full resize-y leading-6"
          readonly
          [value]="output()"
          placeholder="Converted text appears here"
        ></textarea>
        <div class="mt-3 flex flex-wrap gap-2">
          <app-copy-button [text]="output()" label="Copy result" />
          <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" [disabled]="!output()" (click)="download()">Download .txt</button>
          <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" [disabled]="!text()" (click)="text.set('')">Clear</button>
        </div>
      </div>
    </app-utility-shell>
  `,
})
export class TextCaseConverterComponent {
  readonly text = signal('');
  readonly mode = signal<TextCase>('title');
  readonly modes: Array<{ id: TextCase; label: string }> = [
    { id: 'upper', label: 'UPPERCASE' },
    { id: 'lower', label: 'lowercase' },
    { id: 'title', label: 'Title Case' },
    { id: 'sentence', label: 'Sentence case' },
    { id: 'camel', label: 'camelCase' },
    { id: 'pascal', label: 'PascalCase' },
    { id: 'snake', label: 'snake_case' },
    { id: 'kebab', label: 'kebab-case' },
    { id: 'constant', label: 'CONSTANT_CASE' },
    { id: 'alternating', label: 'aLtErNaTiNg' },
    { id: 'inverse', label: 'iNVERSE' },
  ];
  readonly output = computed(() => convertCase(this.text(), this.mode()));

  download(): void {
    downloadBlob(new Blob([this.output()], { type: 'text/plain;charset=utf-8' }), `filezyro-${this.mode()}.txt`);
  }
}
