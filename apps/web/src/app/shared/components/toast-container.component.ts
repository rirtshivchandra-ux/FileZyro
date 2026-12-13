import { Component, inject } from '@angular/core';
import { LucideAlertTriangle, LucideCheckCircle2, LucideInfo, LucideX, LucideXCircle } from '../icons/lucide-icons';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [LucideCheckCircle2, LucideAlertTriangle, LucideInfo, LucideX, LucideXCircle],
  template: `
    <div
      class="fixed top-16 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 pointer-events-none"
      aria-live="polite"
      aria-atomic="true"
    >
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="pointer-events-auto fs-popover flex items-start gap-2.5 p-3 animate-fs-enter"
          role="status"
        >
          <div class="mt-0.5 shrink-0">
            @switch (toast.type) {
              @case ('success') {
                <svg lucideCheckCircle2 [size]="16" class="text-[var(--fs-success)]"></svg>
              }
              @case ('error') {
                <svg lucideXCircle [size]="16" class="text-[var(--fs-danger)]"></svg>
              }
              @case ('warning') {
                <svg lucideAlertTriangle [size]="16" class="text-[var(--fs-warning)]"></svg>
              }
              @default {
                <svg lucideInfo [size]="16" class="text-[var(--fs-primary)]"></svg>
              }
            }
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-[13px] font-medium text-[var(--fs-text)]">{{ toast.title }}</p>
            @if (toast.detail) {
              <p class="mt-0.5 text-[12px] text-[var(--fs-text-muted)]">{{ toast.detail }}</p>
            }
          </div>
          <button
            type="button"
            (click)="toastService.dismiss(toast.id)"
            class="rounded-[6px] p-1 text-[var(--fs-text-subtle)] hover:bg-[var(--fs-surface-subtle)] hover:text-[var(--fs-text)] transition-colors"
            aria-label="Dismiss notification"
          >
            <svg lucideX [size]="14"></svg>
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);
}
