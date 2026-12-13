import { Component, input, signal } from '@angular/core';
import { LucideMoveHorizontal, LucideRotateCcw, LucideZoomIn, LucideZoomOut } from '../icons/lucide-icons';
import { FsTooltipDirective } from '../ui/tooltip.directive';

@Component({
  selector: 'app-comparison-slider',
  standalone: true,
  imports: [LucideMoveHorizontal, LucideZoomIn, LucideZoomOut, LucideRotateCcw, FsTooltipDirective],
  template: `
    <div class="overflow-hidden rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface)]">
      <!-- Precision Canvas Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--fs-border)] px-3 py-2">
        <div class="flex items-center gap-2 text-[12px] tabular-nums">
          <span class="fs-tag">Original · {{ originalLabel() }}</span>
          @if (afterUrl()) {
            <span class="inline-flex items-center gap-1 rounded-[6px] border border-[var(--fs-primary-border)] bg-[var(--fs-primary-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--fs-primary)]">
              Output · {{ outputLabel() }}
            </span>
          }
        </div>

        <div class="flex items-center gap-1">
          @if (afterUrl()) {
            <span class="mr-2 hidden sm:inline text-[11px] text-[var(--fs-text-subtle)] tabular-nums">
              Split {{ sliderPercent() }}%
            </span>
          }
          <button
            type="button"
            (click)="zoomOut()"
            fsTooltip="Zoom out"
            class="fs-btn fs-btn-ghost fs-btn-sm !px-1.5"
            aria-label="Zoom out preview"
          >
            <svg lucideZoomOut [size]="14"></svg>
          </button>
          <span class="w-11 text-center font-mono text-[11px] tabular-nums text-[var(--fs-text-muted)]">{{ zoomPercent() }}%</span>
          <button
            type="button"
            (click)="zoomIn()"
            fsTooltip="Zoom in"
            class="fs-btn fs-btn-ghost fs-btn-sm !px-1.5"
            aria-label="Zoom in preview"
          >
            <svg lucideZoomIn [size]="14"></svg>
          </button>
          <button
            type="button"
            (click)="resetZoom()"
            fsTooltip="Reset zoom (100%)"
            class="fs-btn fs-btn-ghost fs-btn-sm !px-1.5"
            aria-label="Reset zoom"
          >
            <svg lucideRotateCcw [size]="13"></svg>
          </button>
        </div>
      </div>

      <!-- Canvas Viewport -->
      <div
        class="fs-checkerboard relative h-72 sm:h-[360px] w-full overflow-hidden select-none"
        (pointerdown)="onPointerDown($event)"
        (pointermove)="onPointerMove($event)"
        (pointerup)="dragging.set(false)"
        (pointerleave)="dragging.set(false)"
      >
        <div
          class="relative flex h-full w-full items-center justify-center p-4 transition-transform duration-150"
          [style.transform]="'scale(' + zoomPercent() / 100 + ')'"
        >
          @if (beforeUrl()) {
            <img
              [src]="beforeUrl()"
              alt="Original image preview"
              class="max-h-full max-w-full object-contain pointer-events-none"
            />
          }

          @if (afterUrl()) {
            <div
              class="absolute inset-0 flex items-center justify-center overflow-hidden p-4 pointer-events-none"
              [style.clip-path]="'inset(0 0 0 ' + sliderPercent() + '%)'"
            >
              <img
                [src]="afterUrl()"
                alt="Processed output preview"
                class="max-h-full max-w-full object-contain"
              />
            </div>
          }
        </div>

        @if (afterUrl()) {
          <div
            class="absolute inset-y-0 z-10 w-px bg-[var(--fs-primary)] pointer-events-none"
            [style.left.%]="sliderPercent()"
          >
            <div
              class="absolute top-1/2 -left-3.5 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--fs-border-strong)] bg-[var(--fs-surface)] text-[var(--fs-text)] shadow-sm"
            >
              <svg lucideMoveHorizontal [size]="13"></svg>
            </div>
          </div>

          <input
            type="range"
            min="0"
            max="100"
            [value]="sliderPercent()"
            (input)="onRangeInput($event)"
            aria-label="Before and after comparison slider"
            class="absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
          />
        }
      </div>
    </div>
  `,
})
export class ComparisonSliderComponent {
  readonly beforeUrl = input<string | null>(null);
  readonly afterUrl = input<string | null>(null);
  readonly originalLabel = input<string>('Original');
  readonly outputLabel = input<string>('Processed');

  readonly sliderPercent = signal<number>(50);
  readonly zoomPercent = signal<number>(100);
  readonly dragging = signal<boolean>(false);

  zoomIn(): void {
    this.zoomPercent.update((z) => Math.min(250, z + 25));
  }

  zoomOut(): void {
    this.zoomPercent.update((z) => Math.max(50, z - 25));
  }

  resetZoom(): void {
    this.zoomPercent.set(100);
  }

  onRangeInput(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.sliderPercent.set(val);
  }

  onPointerDown(event: PointerEvent): void {
    if (!this.afterUrl()) return;
    this.dragging.set(true);
    this.updateFromPointer(event);
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.dragging() || !this.afterUrl()) return;
    this.updateFromPointer(event);
  }

  private updateFromPointer(event: PointerEvent): void {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const pct = ((event.clientX - rect.left) / rect.width) * 100;
    this.sliderPercent.set(Math.max(0, Math.min(100, Math.round(pct))));
  }
}
