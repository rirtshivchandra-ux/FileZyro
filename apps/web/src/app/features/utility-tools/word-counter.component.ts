import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { analyzeText } from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent } from '../../shared/components/utility-shell.component';

@Component({
  selector: 'app-word-counter',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="word-counter">
      <div class="grid gap-4 lg:grid-cols-3">
        <div class="fs-panel p-4 lg:col-span-2">
          <label class="fs-label" for="wc-text">Your text</label>
          <textarea
            id="wc-text"
            class="fs-input min-h-[280px] w-full resize-y leading-6"
            placeholder="Type or paste your text here…"
            [ngModel]="text()"
            (ngModelChange)="text.set($event)"
          ></textarea>
          <div class="mt-3 flex flex-wrap gap-2">
            <app-copy-button [text]="summary()" label="Copy stats" [disabled]="!text()" />
            <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" [disabled]="!text()" (click)="text.set('')">Clear</button>
          </div>
        </div>

        <div class="space-y-4">
          <dl class="fs-panel grid grid-cols-2 gap-px overflow-hidden bg-[var(--fs-border)] p-0 text-center">
            @for (s of tiles(); track s.label) {
              <div class="bg-[var(--fs-surface)] px-3 py-4">
                <dd class="text-2xl font-semibold tabular-nums text-[var(--fs-text)]">{{ s.value }}</dd>
                <dt class="mt-0.5 text-[12px] text-[var(--fs-text-muted)]">{{ s.label }}</dt>
              </div>
            }
          </dl>
          <div class="fs-panel p-4 text-[13px] text-[var(--fs-text-muted)]">
            <p>Reading time: <strong class="text-[var(--fs-text)]">{{ readTime() }}</strong></p>
            <p class="mt-1">Speaking time: <strong class="text-[var(--fs-text)]">{{ speakTime() }}</strong></p>
          </div>
          @if (stats().topKeywords.length) {
            <div class="fs-panel p-4">
              <h2 class="text-[13px] font-semibold text-[var(--fs-text)]">Top keywords</h2>
              <ul class="mt-2 space-y-1 text-[13px]">
                @for (k of stats().topKeywords; track k.word) {
                  <li class="flex justify-between text-[var(--fs-text-muted)]">
                    <span>{{ k.word }}</span><span class="tabular-nums">{{ k.count }}</span>
                  </li>
                }
              </ul>
            </div>
          }
        </div>
      </div>
    </app-utility-shell>
  `,
})
export class WordCounterComponent {
  readonly text = signal('');
  readonly stats = computed(() => analyzeText(this.text()));
  readonly tiles = computed(() => {
    const s = this.stats();
    return [
      { label: 'Words', value: s.words.toLocaleString('en-US') },
      { label: 'Characters', value: s.characters.toLocaleString('en-US') },
      { label: 'Without spaces', value: s.charactersNoSpaces.toLocaleString('en-US') },
      { label: 'Sentences', value: s.sentences.toLocaleString('en-US') },
      { label: 'Paragraphs', value: s.paragraphs.toLocaleString('en-US') },
      { label: 'Lines', value: s.lines.toLocaleString('en-US') },
    ];
  });
  readonly readTime = computed(() => this.formatMinutes(this.stats().readingMinutes));
  readonly speakTime = computed(() => this.formatMinutes(this.stats().speakingMinutes));
  readonly summary = computed(() => {
    const s = this.stats();
    return `Words: ${s.words}\nCharacters: ${s.characters}\nCharacters (no spaces): ${s.charactersNoSpaces}\nSentences: ${s.sentences}\nParagraphs: ${s.paragraphs}\nLines: ${s.lines}`;
  });

  private formatMinutes(min: number): string {
    if (min <= 0) return '0 sec';
    const totalSec = Math.round(min * 60);
    if (totalSec < 60) return `${totalSec} sec`;
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return s ? `${m} min ${s} sec` : `${m} min`;
  }
}
