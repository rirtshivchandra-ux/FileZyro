import { Component, computed, input } from '@angular/core';
import type { ProcessingProgress } from '@filesetu/shared-types';
import { LucideAlertCircle } from '../icons/lucide-icons';

@Component({
  selector: 'app-processing-indicator',
  standalone: true,
  imports: [LucideAlertCircle],
  template: `
    @if (status() !== 'idle') {
      <div
        class="rounded-[12px] border p-4 transition-colors duration-200 animate-fs-pop"
        [class.animate-fs-shake]="status() === 'error'"
        [style.border-color]="
          status() === 'error'
            ? 'rgba(220, 38, 38, 0.45)'
            : status() === 'done'
              ? 'rgba(22, 163, 74, 0.45)'
              : 'var(--fs-primary-border)'
        "
        [style.background-color]="
          status() === 'error'
            ? 'var(--fs-danger-muted)'
            : status() === 'done'
              ? 'var(--fs-success-muted)'
              : 'var(--fs-surface)'
        "
        [attr.role]="status() === 'error' ? 'alert' : 'status'"
        [attr.aria-live]="status() === 'error' ? 'assertive' : 'polite'"
        [attr.aria-busy]="status() === 'processing'"
      >
        <div class="flex items-start gap-3">
          @if (status() === 'processing') {
            <div class="relative h-10 w-10 shrink-0">
              @if (progress()?.percent !== null && progress()?.percent !== undefined) {
                <svg viewBox="0 0 36 36" class="h-10 w-10 -rotate-90" aria-hidden="true">
                  <circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" stroke-width="3" class="text-[var(--fs-border)]" />
                  <circle
                    cx="18"
                    cy="18"
                    r="14"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="3"
                    stroke-linecap="round"
                    class="text-[var(--fs-primary)] transition-all duration-200"
                    [attr.stroke-dasharray]="circumference"
                    [attr.stroke-dashoffset]="dashOffset()"
                  />
                </svg>
                <span class="absolute inset-0 flex items-center justify-center text-[10px] font-semibold tabular-nums text-[var(--fs-text)]">
                  {{ progress()?.percent }}%
                </span>
              } @else {
                <svg viewBox="0 0 36 36" class="h-10 w-10 animate-fs-spin" aria-hidden="true">
                  <circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" stroke-width="3" class="text-[var(--fs-border)]" />
                  <path d="M18 4a14 14 0 0 1 14 14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" class="text-[var(--fs-primary)]" />
                </svg>
              }
            </div>
          } @else if (status() === 'done') {
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-500/30 bg-[var(--fs-success)]/15 text-[var(--fs-success)]">
              <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 13l4 4L19 7" class="animate-fs-check" />
              </svg>
            </div>
          } @else if (status() === 'error') {
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-red-500/30 bg-[var(--fs-danger)]/15 text-[var(--fs-danger)]">
              <svg lucideAlertCircle [size]="18" aria-hidden="true"></svg>
            </div>
          }

          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-[13px] font-semibold text-[var(--fs-text)]">
                @switch (status()) {
                  @case ('processing') { {{ progress()?.message || 'Processing...' }} }
                  @case ('done') { Processing complete }
                  @case ('error') { Processing failed }
                }
              </p>
              @if (status() === 'processing' && progress()?.stage) {
                <span class="fs-tag uppercase tracking-wider text-[10.5px] !text-[var(--fs-text)]">
                  {{ progress()?.stage }}
                </span>
              }
            </div>

            @if (status() === 'done') {
              <p class="mt-0.5 text-[12px] text-[var(--fs-text-muted)]">
                Output validated and ready to download below.
              </p>
            }

            @if (status() === 'error' && errorMessage()) {
              <p class="mt-1 text-[12.5px] font-medium text-[var(--fs-danger)]">{{ errorMessage() }}</p>
            }

            @if (status() === 'processing') {
              <div class="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--fs-surface-subtle)]">
                @if (progress()?.percent !== null && progress()?.percent !== undefined) {
                  <div
                    class="h-full rounded-full transition-all duration-200"
                    style="background: linear-gradient(90deg, var(--fs-primary), var(--fs-secondary));"
                    [style.width.%]="progress()?.percent"
                  ></div>
                } @else {
                  <div
                    class="h-full w-2/5 rounded-full animate-fs-shimmer"
                    style="background: linear-gradient(90deg, var(--fs-primary), var(--fs-secondary));"
                  ></div>
                }
              </div>

              <!-- High-Contrast Stage Tracker -->
              <div class="mt-2.5 flex flex-wrap items-center gap-3 text-[11.5px] text-[var(--fs-text-muted)]">
                @for (st of stages; track st.key) {
                  <span
                    class="inline-flex items-center gap-1.5 transition-colors"
                    [class.text-[var(--fs-primary)]]="progress()?.stage === st.key"
                    [class.font-semibold]="progress()?.stage === st.key"
                  >
                    <span
                      class="h-2 w-2 rounded-full transition-colors"
                      [style.background-color]="progress()?.stage === st.key ? 'var(--fs-primary)' : 'var(--fs-border-strong)'"
                    ></span>
                    <span>{{ st.label }}</span>
                  </span>
                }
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class ProcessingIndicatorComponent {
  readonly status = input<'idle' | 'processing' | 'done' | 'error'>('idle');
  readonly progress = input<ProcessingProgress | null>(null);
  readonly errorMessage = input<string | null>(null);

  readonly stages = [
    { key: 'preparing', label: 'Prepare' },
    { key: 'processing', label: 'Process' },
    { key: 'optimizing', label: 'Optimize' },
  ];

  readonly circumference = 2 * Math.PI * 14;
  readonly dashOffset = computed(() => {
    const pct = this.progress()?.percent ?? 0;
    return this.circumference * (1 - pct / 100);
  });
}
