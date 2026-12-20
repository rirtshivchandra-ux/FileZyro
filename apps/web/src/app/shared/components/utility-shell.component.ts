import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { TOOL_CATALOG } from '@filesetu/processing-core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import { LucideCheck, LucideCopy } from '../icons/lucide-icons';
import { SeoGuideComponent } from './seo-content.component';
import { UTILITY_SEO_PAGES } from './utility-seo-content';

/**
 * Page frame for browser-only utility tools. Looks the tool up in the shared catalog so the
 * H1, subtitle, title, description and canonical URL always come from one source of truth.
 */
@Component({
  selector: 'app-utility-shell',
  standalone: true,
  imports: [SeoGuideComponent, RouterLink],
  template: `
    <div class="mx-auto w-full px-4 py-8 sm:px-6 lg:px-8" [class.max-w-5xl]="!wide()" [class.max-w-7xl]="wide()">
      <nav aria-label="Breadcrumb" class="mb-3 text-[12px] text-[var(--fs-text-muted)] print:hidden">
        <ol class="flex flex-wrap items-center gap-1.5">
          <li><a routerLink="/" class="hover:text-[var(--fs-text)] hover:underline">Home</a></li>
          <li aria-hidden="true">/</li>
          <li><a routerLink="/all-tools" class="hover:text-[var(--fs-text)] hover:underline">All Tools</a></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" class="text-[var(--fs-text)]">{{ tool()?.name }}</li>
        </ol>
      </nav>
      <header class="mb-6">
        <h1 class="text-xl font-semibold text-[var(--fs-text)] sm:text-2xl">{{ tool()?.name }}</h1>
        <p class="mt-1 max-w-3xl text-[13px] leading-6 text-[var(--fs-text-muted)]">{{ subtitle() }}</p>
      </header>
      <ng-content />
      <p class="mt-6 text-[12px] text-[var(--fs-text-subtle)] print:hidden">{{ note() }}</p>
    </div>
    @if (guide(); as g) {
      <app-seo-guide [page]="g" />
    }
  `,
})
export class UtilityShellComponent implements OnInit {
  private readonly seo = inject(SeoService);
  readonly slug = input.required<string>();
  readonly lead = input<string>('');
  /** Wider page frame for data tools (tables, editors). */
  readonly wide = input<boolean>(false);
  /** Privacy line under the tool. Override when a tool talks to an external service or keeps a local draft. */
  readonly note = input<string>('Everything on this page runs in your browser. Nothing you type is uploaded or stored.');

  readonly tool = computed(() => TOOL_CATALOG.find((t) => t.slug === this.slug()));
  readonly guide = computed(() => UTILITY_SEO_PAGES[this.tool()?.route ?? ''] ?? null);
  readonly subtitle = computed(() => this.lead() || this.tool()?.shortDescription || '');

  ngOnInit(): void {
    const t = this.tool();
    if (!t) return;
    this.seo.updatePageMeta({
      title: t.seoTitle,
      description: t.seoDescription,
      path: t.route,
      keywords: t.keywords,
    });
  }
}

@Component({
  selector: 'app-copy-button',
  standalone: true,
  imports: [LucideCopy, LucideCheck],
  template: `
    <button
      type="button"
      class="fs-btn fs-btn-secondary fs-btn-sm"
      [disabled]="disabled() || !text()"
      (click)="copy()"
      [attr.aria-label]="ariaLabel()"
    >
      @if (copied()) {
        <svg lucideCheck [size]="14"></svg> Copied
      } @else {
        <svg lucideCopy [size]="14"></svg> {{ label() }}
      }
    </button>
  `,
})
export class CopyButtonComponent {
  private readonly toast = inject(ToastService);
  readonly text = input<string>('');
  readonly label = input<string>('Copy');
  readonly disabled = input<boolean>(false);
  readonly copied = signal(false);
  readonly ariaLabel = computed(() => (/^copy\b/i.test(this.label()) ? this.label() : `Copy ${this.label()}`));

  async copy(): Promise<void> {
    const value = this.text();
    if (!value) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        if (!ok) throw new Error('copy failed');
      }
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1500);
    } catch {
      this.toast.show('error', 'Could not copy', 'Your browser blocked clipboard access. Select the text and copy it manually.');
    }
  }
}

/** Parses user-typed numbers, tolerating thousands separators. Returns null when empty or invalid. */
export function parseNumber(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const s = String(raw).trim().replace(/,/g, '');
  if (s === '' || s === '-' || s === '.') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
