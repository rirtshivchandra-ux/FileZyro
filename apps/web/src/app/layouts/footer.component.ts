import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowUpRight, LucideCheckCircle2 } from '../shared/icons/lucide-icons';
import { AnalyticsService } from '../core/services/analytics.service';
import { BrandConfigService } from '../core/services/brand-config.service';
import { BrandLogoComponent } from '../shared/components/brand-logo.component';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink, BrandLogoComponent, LucideCheckCircle2, LucideArrowUpRight],
  template: `
    <footer class="border-t border-[var(--fs-border)] bg-[var(--fs-surface)]">
      <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div class="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <!-- Brand & Privacy Assurance Column -->
          <div class="space-y-3 lg:col-span-4">
            <a routerLink="/" class="inline-flex items-center rounded-[8px]">
              <app-brand-logo />
            </a>
            <p class="max-w-sm text-[13px] leading-relaxed text-[var(--fs-text-muted)]">
              Browser-first image processing, PDF organization, and document preparation. Server-assisted jobs run in memory and purge automatically.
            </p>
            <div
              class="inline-flex items-center gap-2 rounded-[8px] border border-[var(--fs-border)] bg-[var(--fs-bg)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--fs-text)]"
            >
              <svg lucideCheckCircle2 [size]="14" class="shrink-0 text-[var(--fs-success)]" aria-hidden="true"></svg>
              <span>Zero permanent file storage</span>
            </div>
          </div>

          <!-- Utility Tool Navigation Columns -->
          <div class="grid grid-cols-1 gap-8 sm:grid-cols-3 lg:col-span-8">
            <div>
              <h3 class="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--fs-text)]">
                Image Tools
              </h3>
              <ul class="mt-3 space-y-1.5 text-[13px] text-[var(--fs-text-muted)]">
                <li><a routerLink="/image-resizer" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">Image Resizer</a></li>
                <li><a routerLink="/image-compressor" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">Smart Compressor</a></li>
                <li><a routerLink="/compress-image-to-20kb" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">Compress to 20 KB</a></li>
                <li><a routerLink="/compress-image-to-50kb" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">Compress to 50 KB</a></li>
                <li><a routerLink="/resize-image-in-cm" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">Resize in CM</a></li>
                <li><a routerLink="/crop-image" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">Crop, Rotate &amp; Adjust</a></li>
              </ul>
            </div>

            <div>
              <h3 class="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--fs-text)]">
                PDF &amp; Converters
              </h3>
              <ul class="mt-3 space-y-1.5 text-[13px] text-[var(--fs-text-muted)]">
                <li><a routerLink="/merge-pdf" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">Merge PDF</a></li>
                <li><a routerLink="/split-pdf" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">Split &amp; Organize PDF</a></li>
                <li><a routerLink="/jpg-to-pdf" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">Images to PDF</a></li>
                <li><a routerLink="/pdf-to-jpg" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">PDF to JPG / PNG</a></li>
                <li><a routerLink="/png-to-jpg" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">PNG to JPG</a></li>
                <li><a routerLink="/webp-to-jpg" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">WebP to JPG</a></li>
              </ul>
            </div>

            <div>
              <h3 class="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--fs-text)]">
                Documents &amp; API
              </h3>
              <ul class="mt-3 space-y-1.5 text-[13px] text-[var(--fs-text-muted)]">
                <li><a routerLink="/passport-photo-maker" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">Passport Photo Maker</a></li>
                <li><a routerLink="/signature-resizer" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">Signature Resizer</a></li>
                <li><a routerLink="/smart-assistant" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">Smart Assistant</a></li>
                <li><a routerLink="/all-tools" class="inline-flex min-h-[32px] items-center hover:text-[var(--fs-text)] transition-colors">All Tools Directory</a></li>
                <li>
                  <a
                    href="/api/docs"
                    target="_blank"
                    rel="noopener"
                    class="inline-flex min-h-[32px] items-center gap-1 hover:text-[var(--fs-text)] transition-colors"
                  >
                    <span>API Docs</span>
                    <svg lucideArrowUpRight [size]="13" aria-hidden="true"></svg>
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Bottom Legal & Engine Metadata Bar -->
        <div class="mt-8 flex flex-col items-start justify-between gap-3 border-t border-[var(--fs-border)] pt-5 text-[12px] text-[var(--fs-text-muted)] sm:flex-row sm:items-center">
          <p>© {{ year }} {{ brand.brandName }}. Always verify official portal rules before submitting documents.</p>
          <div class="flex flex-wrap items-center gap-1.5" aria-label="Supported processing engines">
            <span class="fs-tag !text-[var(--fs-text-muted)]">Web Workers</span>
            <span class="fs-tag !text-[var(--fs-text-muted)]">Sharp</span>
            <span class="fs-tag !text-[var(--fs-text-muted)]">pdf-lib</span>
            <span class="fs-tag !text-[var(--fs-text-muted)]">PDF.js</span>
          </div>
        </div>

        <div class="mt-4 border-t border-[var(--fs-border)] pt-4">
          <button
            type="button"
            class="text-xs font-medium text-[var(--fs-text-muted)] underline-offset-4 hover:text-[var(--fs-text)] hover:underline"
            [attr.aria-expanded]="showAnalyticsPreferences()"
            aria-controls="analytics-preferences"
            (click)="showAnalyticsPreferences.update((visible) => !visible)"
          >
            Analytics preferences
          </button>
          @if (showAnalyticsPreferences()) {
            <div id="analytics-preferences" class="mt-3 max-w-2xl rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-bg)] p-4">
              <p class="text-xs leading-5 text-[var(--fs-text-muted)]">
                Optional GA4 analytics only loads after you allow it. FileZyro does not send uploaded files, filenames, or document contents to analytics.
              </p>
              @if (!analytics.isConfigured()) {
                <p class="mt-2 text-xs text-[var(--fs-text-subtle)]">No valid GA4 measurement ID is configured for this build, so no analytics tags will load.</p>
              }
              <div class="mt-3 flex flex-wrap gap-2">
                <button type="button" class="fs-btn fs-btn-secondary" (click)="chooseAnalytics('granted')">
                  Allow analytics
                </button>
                <button type="button" class="fs-btn fs-btn-secondary" (click)="chooseAnalytics('denied')">
                  Reject analytics
                </button>
                <span class="self-center text-xs text-[var(--fs-text-subtle)]">
                  Current choice: {{ analytics.consent() }}
                </span>
              </div>
            </div>
          }
        </div>
      </div>
    </footer>
  `,
})
export class FooterComponent {
  readonly brand = inject(BrandConfigService);
  readonly analytics = inject(AnalyticsService);
  readonly year = new Date().getFullYear();
  readonly showAnalyticsPreferences = signal(false);

  chooseAnalytics(choice: 'granted' | 'denied'): void {
    this.analytics.setConsent(choice);
    this.showAnalyticsPreferences.set(false);
  }
}
