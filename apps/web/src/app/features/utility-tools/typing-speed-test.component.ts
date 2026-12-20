import { Component, ElementRef, OnDestroy, computed, signal, viewChild } from '@angular/core';
import { typingStats } from '@filesetu/processing-core';
import { CopyButtonComponent, UtilityShellComponent } from '../../shared/components/utility-shell.component';

const PASSAGES = [
  'The quick brown fox jumps over the lazy dog while the sun sets slowly behind the distant hills and the evening air grows cool.',
  'Good typing is a habit built with patience. Keep your eyes on the text, rest your fingers on the home row and let accuracy come before speed.',
  'A small team can build great things when everyone knows the goal. Clear writing, honest feedback and steady practice make hard work feel lighter.',
  'Rain tapped softly on the window as she opened her laptop, sipped her tea and began to write the first page of a story she had carried for years.',
  'Every journey starts with a single step. Learn a little each day, review what you have done and share what you know with the people around you.',
];
const BEST_KEY = 'filezyro-typing-best';

@Component({
  selector: 'app-typing-speed-test',
  standalone: true,
  imports: [UtilityShellComponent, CopyButtonComponent],
  template: `
    <app-utility-shell slug="typing-speed-test" note="Everything you type stays in your browser. Your best score is saved only on this device.">
      <div class="fs-panel p-4">
        <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Test duration">
          <span class="text-[13px] text-[var(--fs-text-muted)]">Duration:</span>
          @for (d of durations; track d) {
            <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="duration() === d" [class.fs-btn-secondary]="duration() !== d" [attr.aria-pressed]="duration() === d" (click)="setDuration(d)">{{ d }}s</button>
          }
          <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm ml-auto" (click)="newText()">New text</button>
          <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" (click)="reset()">Restart</button>
        </div>

        <dl class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-live="off">
          <div class="rounded-[10px] bg-[var(--fs-surface-subtle)] p-3"><dt class="text-[12px] text-[var(--fs-text-muted)]">Time left</dt><dd class="text-2xl font-semibold tabular-nums" data-testid="typing-time">{{ remaining() }}s</dd></div>
          <div class="rounded-[10px] bg-[var(--fs-surface-subtle)] p-3"><dt class="text-[12px] text-[var(--fs-text-muted)]">Speed (WPM)</dt><dd class="text-2xl font-semibold tabular-nums" data-testid="typing-wpm">{{ stats().netWpm }}</dd></div>
          <div class="rounded-[10px] bg-[var(--fs-surface-subtle)] p-3"><dt class="text-[12px] text-[var(--fs-text-muted)]">Accuracy</dt><dd class="text-2xl font-semibold tabular-nums">{{ stats().accuracy }}%</dd></div>
          <div class="rounded-[10px] bg-[var(--fs-surface-subtle)] p-3"><dt class="text-[12px] text-[var(--fs-text-muted)]">Best WPM</dt><dd class="text-2xl font-semibold tabular-nums">{{ best() ?? '–' }}</dd></div>
        </dl>

        <div class="mt-4 rounded-[10px] border border-[var(--fs-border)] p-4 font-mono text-[16px] leading-8 break-words" aria-label="Text to type" data-testid="typing-target">
          @for (c of chars(); track $index) {
            <span [class]="c.cls">{{ c.ch }}</span>
          }
        </div>

        <label class="fs-label mt-4" for="typing-input">{{ state() === 'done' ? 'Test finished' : 'Start typing here – the timer begins with your first key' }}</label>
        <textarea #box id="typing-input" class="fs-input !h-24 font-mono" autocomplete="off" autocapitalize="off" spellcheck="false"
          [disabled]="state() === 'done'" [value]="typed()" (input)="onInput($event)" (paste)="$event.preventDefault()" (drop)="$event.preventDefault()"></textarea>

        @if (state() === 'done') {
          <div class="mt-4 rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface-subtle)] p-4" role="status" data-testid="typing-result">
            <p class="text-lg font-semibold">{{ stats().netWpm }} WPM · {{ stats().accuracy }}% accuracy</p>
            <p class="text-[13px] text-[var(--fs-text-muted)]">Gross speed {{ stats().grossWpm }} WPM · {{ stats().correctChars }} correct and {{ stats().incorrectChars }} incorrect characters in {{ stats().elapsedSeconds }} s.</p>
            @if (newBest()) { <p class="mt-1 text-[13px] font-semibold text-[var(--fs-primary)]">New personal best!</p> }
            <div class="mt-3 flex gap-2"><app-copy-button [text]="shareText()" label="Copy result" /><button type="button" class="fs-btn fs-btn-primary fs-btn-sm" (click)="reset()">Try again</button></div>
          </div>
        }
      </div>
    </app-utility-shell>
  `,
})
export class TypingSpeedTestComponent implements OnDestroy {
  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');
  readonly durations = [30, 60, 120];
  readonly duration = signal(60);
  readonly passageIndex = signal(0);
  readonly typed = signal('');
  readonly state = signal<'idle' | 'running' | 'done'>('idle');
  readonly elapsedMs = signal(0);
  readonly best = signal<number | null>(null);
  readonly newBest = signal(false);
  private startedAt = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly target = computed(() => PASSAGES[this.passageIndex()]);
  readonly remaining = computed(() => Math.max(0, Math.ceil(this.duration() - this.elapsedMs() / 1000)));
  readonly stats = computed(() => typingStats(this.target(), this.typed(), this.elapsedMs()));
  readonly chars = computed(() => {
    const t = Array.from(this.target());
    const u = Array.from(this.typed());
    return t.map((ch, i) => ({
      ch,
      cls: i < u.length ? (u[i] === ch ? 'text-emerald-600' : 'bg-red-100 text-red-600') : i === u.length ? 'border-b-2 border-[var(--fs-primary)]' : 'text-[var(--fs-text-muted)]',
    }));
  });
  readonly shareText = computed(() => `I typed ${this.stats().netWpm} WPM with ${this.stats().accuracy}% accuracy on Filezyro's typing speed test.`);

  constructor() {
    try {
      const v = Number(localStorage.getItem(BEST_KEY));
      if (v > 0) this.best.set(v);
    } catch { /* storage unavailable */ }
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  setDuration(d: number): void {
    this.duration.set(d);
    this.reset();
  }

  newText(): void {
    this.passageIndex.update((i) => (i + 1 + Math.floor(Math.random() * (PASSAGES.length - 1))) % PASSAGES.length);
    this.reset();
  }

  reset(): void {
    this.stopTimer();
    this.typed.set('');
    this.elapsedMs.set(0);
    this.state.set('idle');
    this.newBest.set(false);
    setTimeout(() => this.box()?.nativeElement.focus());
  }

  onInput(e: Event): void {
    if (this.state() === 'done') return;
    const el = e.target as HTMLTextAreaElement;
    const value = Array.from(el.value).slice(0, Array.from(this.target()).length).join('');
    if (value !== el.value) el.value = value;
    this.typed.set(value);
    if (this.state() === 'idle' && value.length > 0) {
      this.state.set('running');
      this.startedAt = performance.now();
      this.timer = setInterval(() => this.tick(), 100);
    }
    if (this.state() === 'running') {
      this.elapsedMs.set(performance.now() - this.startedAt);
      if (Array.from(value).length >= Array.from(this.target()).length) this.finish();
    }
  }

  private tick(): void {
    const ms = performance.now() - this.startedAt;
    if (ms >= this.duration() * 1000) {
      this.elapsedMs.set(this.duration() * 1000);
      this.finish();
    } else {
      this.elapsedMs.set(ms);
    }
  }

  private finish(): void {
    this.stopTimer();
    this.state.set('done');
    const wpm = this.stats().netWpm;
    const prev = this.best();
    if (wpm > 0 && (prev === null || wpm > prev)) {
      this.best.set(wpm);
      this.newBest.set(true);
      try { localStorage.setItem(BEST_KEY, String(wpm)); } catch { /* ignore */ }
    }
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
