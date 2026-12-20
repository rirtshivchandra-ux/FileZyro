import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TOOL_CATALOG } from '@filesetu/processing-core';
import type { ToolCategory, ToolDefinition } from '@filesetu/shared-types';
import {
  LucideArrowLeftRight,
  LucideArrowRight,
  LucideCake,
  LucideCaseSensitive,
  LucideClock,
  LucideCalendarRange,
  LucideCrop,
  LucideFileImage,
  LucideFilePlus2,
  LucideFiles,
  LucideGauge,
  LucideImage,
  LucideKeyRound,
  LucideKeyboard,
  LucideFileText,
  LucideReceipt,
  LucidePenLine,
  LucideHash,
  LucideStamp,
  LucideBraces,
  LucideFileBraces,
  LucideFileSpreadsheet,
  LucideTable,
  LucideIndianRupee,
  LucideLandmark,
  LucideWallet,
  LucideTag,
  LucideCoins,
  LucideMaximize2,
  LucideMinimize2,
  LucidePalette,
  LucidePenTool,
  LucidePercent,
  LucideQrCode,
  LucideRepeat,
  LucideRuler,
  LucideScissors,
  LucideSearch,
  LucideSparkles,
  LucideType,
  LucideUpload,
  LucideUserCheck,
} from '../../shared/icons/lucide-icons';
import { PendingFilesService } from '../../core/services/pending-files.service';
import { SeoService } from '../../core/services/seo.service';

interface FaqItem {
  q: string;
  a: string;
}

const CATEGORY_META: Array<{ key: ToolCategory; tab: string; title: string; description: string }> = [
  { key: 'image', tab: 'Image', title: 'Image Tools', description: 'Resize by px/cm/mm/in, smart KB compression, crop, rotate, adjust, and watermark.' },
  { key: 'pdf', tab: 'PDF', title: 'PDF Tools', description: 'Merge, split, reorder thumbnails visually, rotate, delete, number, and optimize.' },
  { key: 'convert', tab: 'Converters', title: 'File Conversion', description: 'Convert JPEG, PNG, WebP, AVIF, TIFF, Images-to-PDF, and PDF-to-Images.' },
  { key: 'document', tab: 'Documents', title: 'Document Tools', description: 'Create, convert and organise documents.' },
  { key: 'calculator', tab: 'Calculators', title: 'Calculator Tools', description: 'Age, percentage, date, time and unit calculations with instant results.' },
  { key: 'student', tab: 'Student', title: 'Student Tools', description: 'Count words, change text case and tidy up your writing.' },
  { key: 'business', tab: 'Business', title: 'Business Tools', description: 'Tax, loan, salary and pricing calculators.' },
  { key: 'developer', tab: 'Developer', title: 'Developer & Utility Tools', description: 'QR codes, secure passwords and colour conversion.' },
  { key: 'government', tab: 'Government', title: 'Government Documents', description: 'Indian exam & identity presets with source citations, white canvas, and A4 sheets.' },
  { key: 'assistant', tab: 'Assistant', title: 'Smart Assistant', description: 'Describe the result you want in plain English.' },
];

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    FormsModule,
    LucideArrowRight,
    LucideUpload,
    LucideSearch,
    LucideSparkles,
    LucideMaximize2,
    LucideMinimize2,
    LucideGauge,
    LucideRuler,
    LucideCrop,
    LucideRepeat,
    LucideFileImage,
    LucideFiles,
    LucideScissors,
    LucideFilePlus2,
    LucideImage,
    LucideUserCheck,
    LucidePenTool,
    LucideArrowLeftRight,
    LucideCake,
    LucideCaseSensitive,
    LucideClock,
    LucideCalendarRange,
    LucideKeyRound,
    LucideKeyboard,
    LucideFileText,
    LucideReceipt,
    LucidePenLine,
    LucideHash,
    LucideStamp,
    LucideBraces,
    LucideFileBraces,
    LucideFileSpreadsheet,
    LucideTable,
    LucideIndianRupee,
    LucideLandmark,
    LucideWallet,
    LucideTag,
    LucideCoins,
    LucidePalette,
    LucidePercent,
    LucideQrCode,
    LucideType,
  ],
  template: `
    <!-- Modern Practical Workspace Header -->
    <section class="relative overflow-hidden border-b border-[var(--fs-border)] bg-[var(--fs-surface)]">
      <!-- Subtle ambient top wash -->
      <div
        class="pointer-events-none absolute -top-24 right-1/4 h-72 w-[520px] rounded-full bg-gradient-to-r from-indigo-500/[0.08] via-violet-500/[0.07] to-cyan-500/[0.06] blur-3xl"
        aria-hidden="true"
      ></div>

      <div class="relative mx-auto max-w-7xl px-4 py-9 sm:px-6 lg:px-8">
        <div class="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-center">
          <!-- Left: Identity + Search + Quick Access -->
          <div class="space-y-4 lg:col-span-7">
            <div class="home-stagger">
              <h1 class="text-2xl font-semibold text-[var(--fs-text)] sm:text-[30px] leading-tight">
                Free Online Image &amp; PDF Tools
              </h1>
              <p class="mt-1.5 max-w-2xl text-[14px] text-[var(--fs-text-muted)]">
                Resize, compress to exact KB, convert formats, and organize PDFs. Browser-first processing with zero permanent storage.
              </p>
            </div>

            <!-- Inline Search & Quick Filter -->
            <div class="home-stagger flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div class="relative flex-1">
                <svg lucideSearch [size]="15" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fs-text-subtle)]"></svg>
                <input
                  type="text"
                  [ngModel]="searchQuery()"
                  (ngModelChange)="searchQuery.set($event)"
                  placeholder="Filter tools (e.g. 20 KB, resize cm, merge PDF, passport, PNG to JPG)..."
                  aria-label="Filter FileZyro tools"
                  class="fs-input !pl-9 !h-10"
                />
              </div>
              <a routerLink="/smart-assistant" class="fs-btn fs-btn-lg fs-btn-secondary shrink-0 group">
                <svg lucideSparkles [size]="14" class="text-[var(--fs-primary)] transition-transform duration-200 group-hover:rotate-12"></svg>
                <span>Smart Assistant</span>
              </a>
            </div>

            <!-- Frequent Shortcuts -->
            <div class="home-stagger flex flex-wrap items-center gap-2 text-[12.5px]">
              <span class="font-medium text-[var(--fs-text-subtle)]">Frequent:</span>
              <a routerLink="/image-resizer" class="rounded-[7px] border border-[var(--fs-border)] bg-[var(--fs-bg)] px-2.5 py-1 font-medium text-[var(--fs-text-muted)] hover:border-[var(--fs-primary-border)] hover:text-[var(--fs-primary)] transition-colors">Image Resizer</a>
              <a routerLink="/compress-image-to-50kb" class="rounded-[7px] border border-[var(--fs-border)] bg-[var(--fs-bg)] px-2.5 py-1 font-medium text-[var(--fs-text-muted)] hover:border-[var(--fs-primary-border)] hover:text-[var(--fs-primary)] transition-colors">Compress 50 KB</a>
              <a routerLink="/merge-pdf" class="rounded-[7px] border border-[var(--fs-border)] bg-[var(--fs-bg)] px-2.5 py-1 font-medium text-[var(--fs-text-muted)] hover:border-[var(--fs-primary-border)] hover:text-[var(--fs-primary)] transition-colors">Merge PDF</a>
              <a routerLink="/split-pdf" class="rounded-[7px] border border-[var(--fs-border)] bg-[var(--fs-bg)] px-2.5 py-1 font-medium text-[var(--fs-text-muted)] hover:border-[var(--fs-primary-border)] hover:text-[var(--fs-primary)] transition-colors">Organize PDF</a>
              <a routerLink="/passport-photo-maker" class="rounded-[7px] border border-[var(--fs-border)] bg-[var(--fs-bg)] px-2.5 py-1 font-medium text-[var(--fs-text-muted)] hover:border-[var(--fs-primary-border)] hover:text-[var(--fs-primary)] transition-colors">Passport Photo</a>
            </div>
          </div>

          <!-- Right: Interactive Animated Dropzone -->
          <div class="home-stagger lg:col-span-5">
            <div
              class="group rounded-[14px] border-2 border-dashed p-5 transition-all duration-200 cursor-pointer"
              [style.border-color]="heroDragOver() ? 'var(--fs-primary)' : 'var(--fs-border-strong)'"
              [style.background-color]="heroDragOver() ? 'var(--fs-primary-muted)' : 'var(--fs-bg)'"
              [class.scale-[0.99]]="heroDragOver()"
              (dragover)="onHeroDragOver($event)"
              (dragleave)="heroDragOver.set(false)"
              (drop)="onHeroDrop($event)"
            >
              <label class="flex cursor-pointer items-center gap-4">
                <input
                  type="file"
                  class="sr-only"
                  accept="image/*,application/pdf"
                  multiple
                  (change)="onHeroFilePick($event)"
                />
                <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface)] text-[var(--fs-primary)] shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105">
                  <svg lucideUpload [size]="18"></svg>
                </div>
                <div class="min-w-0 flex-1">
                  <p class="text-[13.5px] font-semibold text-[var(--fs-text)]">
                    Drop an image or PDF to start
                  </p>
                  <p class="mt-0.5 text-[12px] text-[var(--fs-text-muted)]">
                    Routes images to Compressor and PDFs to Merge or Organize.
                  </p>
                </div>
                <span class="fs-btn fs-btn-primary fs-btn-sm shrink-0">Open</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Main Tool Directory -->
    <section class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <!-- Category Segmented Tabs -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="inline-flex flex-wrap items-center gap-1 rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface-subtle)] p-1">
          @for (tab of categoryTabs; track tab.key) {
            <button
              type="button"
              (click)="activeCategory.set(tab.key)"
              class="rounded-[7px] px-3 py-1.5 text-[12.5px] font-medium transition-all duration-150"
              [style.background-color]="activeCategory() === tab.key ? 'var(--fs-surface)' : 'transparent'"
              [style.color]="activeCategory() === tab.key ? 'var(--fs-text)' : 'var(--fs-text-muted)'"
              [class.shadow-sm]="activeCategory() === tab.key"
            >
              {{ tab.label }}
            </button>
          }
        </div>
        <span class="text-[12px] text-[var(--fs-text-subtle)] tabular-nums">
          Showing {{ visibleTools().length }} of {{ allToolsCount }} tools
        </span>
      </div>

      <!-- Frequently Used Modern Cards (4x2) -->
      @if (activeCategory() === 'all' && !searchQuery().trim()) {
        <div>
          <div class="mb-3.5 flex items-center justify-between">
            <h2 class="text-[13px] font-semibold uppercase tracking-wider text-[var(--fs-text-subtle)]">
              Frequently Used
            </h2>
          </div>
          <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            @for (tool of popularTools; track tool.id) {
              <a
                [routerLink]="tool.route"
                class="home-tool-card group fs-panel fs-card-lift flex flex-col justify-between p-4"
              >
                <div>
                  <div class="mb-3 flex items-center justify-between">
                    <span
                      class="flex h-9 w-9 items-center justify-center rounded-[9px] transition-transform duration-200 group-hover:scale-105"
                      [class]="categoryIconClass(tool.category)"
                    >
                      <ng-container *ngTemplateOutlet="toolIconTpl; context: { icon: tool.icon }" />
                    </span>
                    <span class="fs-tag capitalize">
                      {{ tool.processingLocation }}
                    </span>
                  </div>
                  <h3 class="text-[14px] font-semibold text-[var(--fs-text)] group-hover:text-[var(--fs-primary)] transition-colors">
                    {{ tool.name }}
                  </h3>
                  <p class="mt-1 text-[12px] leading-relaxed text-[var(--fs-text-muted)]">
                    {{ tool.shortDescription }}
                  </p>
                </div>
                <span class="mt-3.5 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--fs-primary)]">
                  <span>Open tool</span>
                  <svg lucideArrowRight [size]="13" class="transition-transform duration-150 group-hover:translate-x-1"></svg>
                </span>
              </a>
            }
          </div>
        </div>
      }

      <!-- Recently Added -->
      @if (activeCategory() === 'all' && !searchQuery().trim() && recentTools.length) {
        <div>
          <div class="mb-3.5 flex items-center justify-between">
            <h2 class="text-[13px] font-semibold uppercase tracking-wider text-[var(--fs-text-subtle)]">
              Recently Added
            </h2>
          </div>
          <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            @for (tool of recentTools; track tool.id) {
              <a [routerLink]="tool.route" class="group fs-panel fs-card-lift flex items-start gap-3 p-4">
                <span
                  class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] transition-transform duration-200 group-hover:scale-105"
                  [class]="categoryIconClass(tool.category)"
                >
                  <ng-container *ngTemplateOutlet="toolIconTpl; context: { icon: tool.icon }" />
                </span>
                <span class="min-w-0">
                  <span class="flex items-center gap-2">
                    <span class="text-[14px] font-semibold text-[var(--fs-text)] transition-colors group-hover:text-[var(--fs-primary)]">{{ tool.name }}</span>
                    <span class="fs-tag">New</span>
                  </span>
                  <span class="mt-1 block text-[12px] leading-relaxed text-[var(--fs-text-muted)]">{{ tool.shortDescription }}</span>
                </span>
              </a>
            }
          </div>
        </div>
      }

      <!-- Categorized Directory Lists -->
      @if (searchQuery().trim() || activeCategory() !== 'all') {
        <div class="fs-panel overflow-hidden divide-y divide-[var(--fs-border)] animate-fs-pop">
          @for (tool of visibleTools(); track tool.id) {
            <a
              [routerLink]="tool.route"
              class="group flex items-center justify-between gap-4 px-4 py-3 hover:bg-[var(--fs-surface-hover)] transition-colors"
            >
              <div class="flex min-w-0 items-center gap-3">
                <span
                  class="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] transition-transform duration-150 group-hover:scale-105"
                  [class]="categoryIconClass(tool.category)"
                >
                  <ng-container *ngTemplateOutlet="toolIconTpl; context: { icon: tool.icon }" />
                </span>
                <div class="min-w-0">
                  <div class="flex items-center gap-2">
                    <span class="text-[13.5px] font-medium text-[var(--fs-text)] group-hover:text-[var(--fs-primary)] transition-colors">{{ tool.name }}</span>
                    <span class="fs-tag capitalize">{{ tool.category }}</span>
                  </div>
                  <p class="truncate text-[12px] text-[var(--fs-text-muted)]">{{ tool.shortDescription }}</p>
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-3">
                <span class="hidden sm:inline text-[11px] font-medium text-[var(--fs-text-subtle)] capitalize">
                  {{ tool.processingLocation }}
                </span>
                <svg lucideArrowRight [size]="14" class="text-[var(--fs-text-subtle)] group-hover:text-[var(--fs-primary)] transition-transform duration-150 group-hover:translate-x-1"></svg>
              </div>
            </a>
          } @empty {
            <div class="p-8 text-center text-[13px] text-[var(--fs-text-muted)]">
              No tools match "{{ searchQuery() }}".
            </div>
          }
        </div>
      } @else {
        <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
          @for (section of categorySections; track section.category) {
            <div class="fs-panel overflow-hidden">
              <div class="border-b border-[var(--fs-border)] bg-[var(--fs-surface-subtle)]/70 px-4 py-3 flex items-center justify-between">
                <div>
                  <h2 class="text-[13.5px] font-semibold text-[var(--fs-text)]">{{ section.title }}</h2>
                  <p class="text-[12px] text-[var(--fs-text-muted)]">{{ section.description }}</p>
                </div>
              </div>
              <div class="divide-y divide-[var(--fs-border)]">
                @for (tool of toolsForCategory(section.category); track tool.id) {
                  <a
                    [routerLink]="tool.route"
                    class="group flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--fs-surface-hover)] transition-colors"
                  >
                    <div class="flex min-w-0 items-center gap-3">
                      <span
                        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] transition-transform duration-150 group-hover:scale-105"
                        [class]="categoryIconClass(tool.category)"
                      >
                        <ng-container *ngTemplateOutlet="toolIconTpl; context: { icon: tool.icon }" />
                      </span>
                      <div class="min-w-0">
                        <p class="text-[13px] font-medium text-[var(--fs-text)] group-hover:text-[var(--fs-primary)] transition-colors">
                          {{ tool.name }}
                        </p>
                        <p class="truncate text-[11.5px] text-[var(--fs-text-muted)]">
                          {{ tool.shortDescription }}
                        </p>
                      </div>
                    </div>
                    <svg lucideArrowRight [size]="14" class="shrink-0 text-[var(--fs-text-subtle)] group-hover:text-[var(--fs-primary)] transition-transform duration-150 group-hover:translate-x-1"></svg>
                  </a>
                }
              </div>
            </div>
          }
        </div>
      }

      <!-- Architecture, Privacy & FAQ -->
      <div class="grid grid-cols-1 gap-8 border-t border-[var(--fs-border)] pt-8 lg:grid-cols-12">
        <div class="space-y-4 lg:col-span-5">
          <h2 class="text-[14.5px] font-semibold text-[var(--fs-text)]">How FileZyro Processes Files</h2>
          <dl class="space-y-3 text-[12.5px]">
            <div>
              <dt class="font-medium text-[var(--fs-text)]">Browser-First Execution</dt>
              <dd class="mt-0.5 text-[var(--fs-text-muted)]">
                Standard resize, crop, rotate, PDF merge/split/organize, Image-to-PDF, and PDF-to-image run locally via Web Workers, pdf-lib, and PDF.js.
              </dd>
            </div>
            <div>
              <dt class="font-medium text-[var(--fs-text)]">Exact-KB Server Engine</dt>
              <dd class="mt-0.5 text-[var(--fs-text-muted)]">
                Iterative Sharp compression, DPI header embedding, AVIF/TIFF encoding, and A4 passport sheets run in memory with zero permanent storage.
              </dd>
            </div>
            <div>
              <dt class="font-medium text-[var(--fs-text)]">Validation &amp; Limits</dt>
              <dd class="mt-0.5 text-[var(--fs-text-muted)]">
                Magic-byte inspection, pixel-count decompression limits, unsafe SVG rejection, and strict KB diagnostics without silent dimension loss.
              </dd>
            </div>
          </dl>
        </div>

        <div class="lg:col-span-7">
          <h2 class="mb-3 text-[14.5px] font-semibold text-[var(--fs-text)]">Frequently Asked Questions</h2>
          <div class="fs-panel divide-y divide-[var(--fs-border)] overflow-hidden">
            @for (item of faqs; track item.q; let idx = $index) {
              <div>
                <button
                  type="button"
                  (click)="toggleFaq(idx)"
                  [attr.aria-expanded]="openFaq() === idx"
                  class="flex w-full items-center justify-between px-4 py-3 text-left text-[13px] font-medium text-[var(--fs-text)] hover:bg-[var(--fs-surface-hover)] transition-colors"
                >
                  <span>{{ item.q }}</span>
                  <span class="ml-4 font-mono text-[14px] text-[var(--fs-text-subtle)]">{{ openFaq() === idx ? '−' : '+' }}</span>
                </button>
                @if (openFaq() === idx) {
                  <div class="border-t border-[var(--fs-border)] bg-[var(--fs-bg)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--fs-text-muted)] animate-fs-enter">
                    {{ item.a }}
                  </div>
                }
              </div>
            }
          </div>
        </div>
      </div>
    </section>

    <ng-template #toolIconTpl let-icon="icon">
      @switch (icon) {
        @case ('maximize-2') { <svg lucideMaximize2 [size]="16"></svg> }
        @case ('minimize-2') { <svg lucideMinimize2 [size]="16"></svg> }
        @case ('gauge') { <svg lucideGauge [size]="16"></svg> }
        @case ('ruler') { <svg lucideRuler [size]="16"></svg> }
        @case ('crop') { <svg lucideCrop [size]="16"></svg> }
        @case ('repeat') { <svg lucideRepeat [size]="16"></svg> }
        @case ('file-image') { <svg lucideFileImage [size]="16"></svg> }
        @case ('files') { <svg lucideFiles [size]="16"></svg> }
        @case ('scissors') { <svg lucideScissors [size]="16"></svg> }
        @case ('file-plus-2') { <svg lucideFilePlus2 [size]="16"></svg> }
        @case ('image') { <svg lucideImage [size]="16"></svg> }
        @case ('user-check') { <svg lucideUserCheck [size]="16"></svg> }
        @case ('pen-tool') { <svg lucidePenTool [size]="16"></svg> }
        @case ('qr-code') { <svg lucideQrCode [size]="16"></svg> }
        @case ('type') { <svg lucideType [size]="16"></svg> }
        @case ('cake') { <svg lucideCake [size]="16"></svg> }
        @case ('percent') { <svg lucidePercent [size]="16"></svg> }
        @case ('arrow-left-right') { <svg lucideArrowLeftRight [size]="16"></svg> }
        @case ('calendar-range') { <svg lucideCalendarRange [size]="16"></svg> }
        @case ('clock') { <svg lucideClock [size]="16"></svg> }
        @case ('case-sensitive') { <svg lucideCaseSensitive [size]="16"></svg> }
        @case ('key-round') { <svg lucideKeyRound [size]="16"></svg> }
        @case ('palette') { <svg lucidePalette [size]="16"></svg> }
        @case ('keyboard') { <svg lucideKeyboard [size]="16"></svg> }
        @case ('file-text') { <svg lucideFileText [size]="16"></svg> }
        @case ('receipt') { <svg lucideReceipt [size]="16"></svg> }
        @case ('pen-line') { <svg lucidePenLine [size]="16"></svg> }
        @case ('hash') { <svg lucideHash [size]="16"></svg> }
        @case ('stamp') { <svg lucideStamp [size]="16"></svg> }
        @case ('braces') { <svg lucideBraces [size]="16"></svg> }
        @case ('file-braces') { <svg lucideFileBraces [size]="16"></svg> }
        @case ('file-spreadsheet') { <svg lucideFileSpreadsheet [size]="16"></svg> }
        @case ('table') { <svg lucideTable [size]="16"></svg> }
        @case ('indian-rupee') { <svg lucideIndianRupee [size]="16"></svg> }
        @case ('landmark') { <svg lucideLandmark [size]="16"></svg> }
        @case ('wallet') { <svg lucideWallet [size]="16"></svg> }
        @case ('tag') { <svg lucideTag [size]="16"></svg> }
        @case ('coins') { <svg lucideCoins [size]="16"></svg> }
        @default { <svg lucideSparkles [size]="16"></svg> }
      }
    </ng-template>
  `,
})
export class HomeComponent implements OnInit {
  private readonly seo = inject(SeoService);
  private readonly pendingFiles = inject(PendingFilesService);
  private readonly router = inject(Router);

  readonly allToolsCount = TOOL_CATALOG.length;
  readonly heroDragOver = signal<boolean>(false);
  readonly searchQuery = signal<string>('');
  readonly activeCategory = signal<'all' | ToolCategory>('all');
  readonly openFaq = signal<number | null>(0);

  readonly popularTools: ToolDefinition[] = TOOL_CATALOG.filter((t) => t.popular).slice(0, 8);
  readonly recentTools: ToolDefinition[] = TOOL_CATALOG.filter((t) => t.addedOn)
    .sort((a, b) => (b.addedOn ?? '').localeCompare(a.addedOn ?? ''))
    .slice(0, 6);

  readonly categoryTabs: Array<{ key: 'all' | ToolCategory; label: string }> = [
    { key: 'all', label: 'All Tools' },
    ...CATEGORY_META.filter((c) => TOOL_CATALOG.some((t) => t.category === c.key)).map((c) => ({
      key: c.key,
      label: c.tab,
    })),
  ];

  readonly categorySections: Array<{
    category: ToolCategory;
    title: string;
    description: string;
  }> = CATEGORY_META.filter((c) => TOOL_CATALOG.some((t) => t.category === c.key)).map((c) => ({
    category: c.key,
    title: c.title,
    description: c.description,
  }));

  readonly visibleTools = computed<ToolDefinition[]>(() => {
    const cat = this.activeCategory();
    const q = this.searchQuery().trim().toLowerCase();
    return TOOL_CATALOG.filter((t) => {
      if (cat !== 'all' && t.category !== cat) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.shortDescription.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  });

  readonly faqs: FaqItem[] = [
    {
      q: 'Are uploaded files stored on FileZyro servers?',
      a: 'No. Browser-side tools run locally on your device. Server-side Sharp tasks process in memory and purge any temporary directories automatically.',
    },
    {
      q: 'How does Smart Image Compression reach an exact KB target?',
      a: 'Sharp runs an iterative binary search over encoding quality to find the highest practical quality under your byte limit, keeping requested dimensions intact unless dimension reduction is explicitly enabled.',
    },
    {
      q: 'Which formats and PDF capabilities are supported?',
      a: 'Images support JPEG, PNG, WebP, AVIF, and TIFF (GIF inputs convert their primary frame). PDF tools use pdf-lib and PDF.js; advanced Ghostscript/qpdf compression and Office conversion use extensible interfaces.',
    },
    {
      q: 'Are government exam presets guaranteed current?',
      a: 'Each preset lists its official portal source and verification date. Always cross-check the latest official notification for live photo capture or updated KB limits.',
    },
  ];

  ngOnInit(): void {
    this.seo.updatePageMeta({
      title: 'Free Online Image & PDF Tools | FileZyro',
      description:
        'Resize images, compress to 20 KB or more, convert PNG to JPG, and merge PDFs with free online tools.',
      path: '/',
      keywords: ['image resizer', 'compress image to 50kb', 'merge pdf', 'passport photo maker'],
    });
  }

  toolsForCategory(cat: ToolCategory): ToolDefinition[] {
    return TOOL_CATALOG.filter((t) => t.category === cat);
  }

  categoryIconClass(cat: ToolCategory): string {
    switch (cat) {
      case 'image':
        return 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-300';
      case 'pdf':
        return 'bg-violet-500/10 text-violet-600 dark:text-violet-300';
      case 'convert':
        return 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-300';
      case 'government':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300';
      case 'assistant':
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-300';
      case 'document':
        return 'bg-sky-500/10 text-sky-600 dark:text-sky-300';
      case 'calculator':
        return 'bg-rose-500/10 text-rose-600 dark:text-rose-300';
      case 'student':
        return 'bg-teal-500/10 text-teal-600 dark:text-teal-300';
      case 'business':
        return 'bg-orange-500/10 text-orange-600 dark:text-orange-300';
      case 'developer':
        return 'bg-slate-500/10 text-slate-600 dark:text-slate-300';
    }
  }

  toggleFaq(idx: number): void {
    this.openFaq.update((cur) => (cur === idx ? null : idx));
  }

  onHeroDragOver(event: DragEvent): void {
    event.preventDefault();
    this.heroDragOver.set(true);
  }

  onHeroDrop(event: DragEvent): void {
    event.preventDefault();
    this.heroDragOver.set(false);
    const list = event.dataTransfer?.files;
    if (list && list.length > 0) {
      this.routeDroppedFiles(Array.from(list));
    }
  }

  onHeroFilePick(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.routeDroppedFiles(Array.from(input.files));
      input.value = '';
    }
  }

  private routeDroppedFiles(files: File[]): void {
    this.pendingFiles.setFiles(files);
    const hasPdf = files.some((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (hasPdf) {
      void this.router.navigateByUrl(files.length > 1 ? '/merge-pdf' : '/split-pdf');
    } else {
      void this.router.navigateByUrl('/image-compressor');
    }
  }
}
