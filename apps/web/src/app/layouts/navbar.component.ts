import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TOOL_CATALOG } from '@filesetu/processing-core';
import type { ToolCategory, ToolDefinition } from '@filesetu/shared-types';
import {
  LucideArrowRight,
  LucideChevronDown,
  LucideCrop,
  LucideFileImage,
  LucideFilePlus2,
  LucideFiles,
  LucideGauge,
  LucideImage,
  LucideMaximize2,
  LucideMenu,
  LucideMinimize2,
  LucideMoon,
  LucidePenTool,
  LucideRepeat,
  LucideRuler,
  LucideScissors,
  LucideSearch,
  LucideSparkles,
  LucideSun,
  LucideUserCheck,
  LucideX,
} from '../shared/icons/lucide-icons';
import { ThemeService } from '../core/services/theme.service';
import { BrandLogoComponent } from '../shared/components/brand-logo.component';
import { FsTooltipDirective } from '../shared/ui/tooltip.directive';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    FormsModule,
    BrandLogoComponent,
    FsTooltipDirective,
    LucideSearch,
    LucideSun,
    LucideMoon,
    LucideChevronDown,
    LucideMenu,
    LucideX,
    LucideArrowRight,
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
    LucideSparkles,
  ],
  template: `
    <header class="sticky top-0 z-40 border-b border-[var(--fs-border)] fs-glass-bar">
      <nav
        class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8"
        aria-label="Primary navigation"
      >
        <!-- Left: Brand + Desktop Category Navigation -->
        <div class="flex min-w-0 items-center gap-6">
          <a
            routerLink="/"
            (click)="closeAllMenus()"
            class="inline-flex min-h-[44px] items-center rounded-[10px] pr-1 lg:min-h-0 lg:py-1"
          >
            <app-brand-logo />
          </a>

          <div class="hidden lg:flex items-center gap-1">
            <a
              routerLink="/"
              routerLinkActive="bg-[var(--fs-surface-subtle)] text-[var(--fs-text)] border-[var(--fs-border)]"
              [routerLinkActiveOptions]="{ exact: true }"
              class="rounded-[8px] border border-transparent px-3 py-1.5 text-[13px] font-medium text-[var(--fs-text-muted)] hover:bg-[var(--fs-surface-subtle)] hover:text-[var(--fs-text)] transition-colors"
            >
              Home
            </a>

            @for (cat of navCategories; track cat.key; let i = $index) {
              <div
                class="relative" [class]="navItemClass(i)"
                (mouseenter)="openMegaMenu(cat.key)"
                (mouseleave)="closeMegaMenu()"
              >
                <button
                  type="button"
                  (click)="toggleMegaMenu(cat.key)"
                  [attr.aria-expanded]="activeMegaMenu() === cat.key"
                  [attr.aria-controls]="'mega-menu-' + cat.key"
                  class="inline-flex items-center gap-1 rounded-[8px] border border-transparent px-3 py-1.5 text-[13px] font-medium text-[var(--fs-text-muted)] hover:bg-[var(--fs-surface-subtle)] hover:text-[var(--fs-text)] transition-colors cursor-pointer"
                  [class.bg-[var(--fs-surface-subtle)]]="activeMegaMenu() === cat.key"
                  [class.border-[var(--fs-border)]]="activeMegaMenu() === cat.key"
                  [class.text-[var(--fs-text)]]="activeMegaMenu() === cat.key"
                >
                  <span>{{ cat.label }}</span>
                  <svg
                    lucideChevronDown
                    [size]="13"
                    aria-hidden="true"
                    class="transition-transform duration-150"
                    [class.rotate-180]="activeMegaMenu() === cat.key"
                  ></svg>
                </button>
              </div>
            }

            <a
              routerLink="/all-tools"
              routerLinkActive="bg-[var(--fs-surface-subtle)] text-[var(--fs-text)] border-[var(--fs-border)]"
              class="rounded-[8px] border border-transparent px-3 py-1.5 text-[13px] font-medium text-[var(--fs-text-muted)] hover:bg-[var(--fs-surface-subtle)] hover:text-[var(--fs-text)] transition-colors"
            >
              All Tools
            </a>
          </div>
        </div>

        <!-- Right: Utility Controls (Search, Theme, Mobile Drawer Trigger) -->
        <div class="flex shrink-0 items-center gap-2">
          <button
            type="button"
            (click)="openSearch()"
            class="inline-flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface)] px-3 text-[12.5px] font-medium text-[var(--fs-text-muted)] hover:border-[var(--fs-border-strong)] hover:text-[var(--fs-text)] transition-colors cursor-pointer lg:h-9"
            aria-label="Search tools"
          >
            <svg lucideSearch [size]="15" aria-hidden="true"></svg>
            <span class="hidden xl:inline">Search tools...</span>
            <kbd class="fs-kbd hidden !text-[var(--fs-text-muted)]">Ctrl K</kbd>
          </button>

          <button
            type="button"
            (click)="themeService.toggle()"
            [fsTooltip]="themeService.theme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
            class="flex h-11 w-11 items-center justify-center rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface)] text-[var(--fs-text-muted)] hover:border-[var(--fs-border-strong)] hover:text-[var(--fs-text)] transition-colors cursor-pointer lg:h-9 lg:w-9"
            [attr.aria-label]="themeService.theme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
          >
            @if (themeService.theme() === 'dark') {
              <svg lucideSun [size]="16" aria-hidden="true"></svg>
            } @else {
              <svg lucideMoon [size]="16" aria-hidden="true"></svg>
            }
          </button>

          <button
            type="button"
            (click)="mobileOpen.set(!mobileOpen())"
            [attr.aria-expanded]="mobileOpen()"
            aria-controls="mobile-nav-drawer"
            class="flex h-11 w-11 items-center justify-center rounded-[10px] border border-[var(--fs-border)] bg-[var(--fs-surface)] text-[var(--fs-text)] hover:border-[var(--fs-border-strong)] transition-colors cursor-pointer lg:hidden"
            aria-label="Toggle navigation menu"
          >
            @if (mobileOpen()) {
              <svg lucideX [size]="18" aria-hidden="true"></svg>
            } @else {
              <svg lucideMenu [size]="18" aria-hidden="true"></svg>
            }
          </button>
        </div>
      </nav>

      <!-- Desktop Category Mega-Menu Panel -->
      @if (activeMegaMenu(); as catKey) {
        <div
          [id]="'mega-menu-' + catKey"
          class="hidden lg:block absolute inset-x-0 top-16 border-b border-[var(--fs-border)] bg-[var(--fs-surface)] shadow-[var(--fs-shadow-popover)] animate-fs-pop"
          (mouseenter)="cancelCloseMegaMenu()"
          (mouseleave)="closeMegaMenu()"
        >
          <div class="mx-auto max-w-7xl px-8 py-5">
            <div class="mb-3 flex items-center justify-between border-b border-[var(--fs-border)] pb-2.5">
              <div class="flex items-center gap-2">
                <p class="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--fs-text-muted)]">
                  {{ categoryLabel(catKey) }} Tools
                </p>
                <span class="fs-tag tabular-nums !text-[var(--fs-text-muted)]">
                  {{ megaMenuTools().length }} tools
                </span>
              </div>
              <a
                routerLink="/all-tools"
                (click)="activeMegaMenu.set(null)"
                class="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[12px] font-medium text-[var(--fs-primary)] hover:bg-[var(--fs-primary-muted)] transition-colors"
              >
                <span>Browse all tools</span>
                <svg lucideArrowRight [size]="12" aria-hidden="true"></svg>
              </a>
            </div>

            <div class="grid grid-cols-3 gap-2">
              @for (tool of megaMenuTools(); track tool.id) {
                <a
                  [routerLink]="tool.route"
                  (click)="activeMegaMenu.set(null)"
                  class="group flex items-start gap-3 rounded-[10px] border border-transparent p-2.5 hover:border-[var(--fs-border)] hover:bg-[var(--fs-surface)] transition-colors"
                >
                  <div class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[var(--fs-border)] bg-[var(--fs-surface)] text-[var(--fs-text-muted)] group-hover:border-[var(--fs-primary-border)] group-hover:bg-[var(--fs-primary-muted)] group-hover:text-[var(--fs-primary)] transition-colors">
                    <ng-container *ngTemplateOutlet="toolIconTpl; context: { icon: tool.icon }" />
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center justify-between gap-2">
                      <p class="truncate text-[13px] font-medium text-[var(--fs-text)]">
                        {{ tool.name }}
                      </p>
                      <span class="shrink-0 text-[10.5px] font-medium text-[var(--fs-text-muted)] capitalize">
                        {{ tool.processingLocation }}
                      </span>
                    </div>
                    <p class="mt-0.5 line-clamp-1 text-[12px] text-[var(--fs-text-muted)]">
                      {{ tool.shortDescription }}
                    </p>
                  </div>
                </a>
              }
            </div>
          </div>
        </div>
      }

      <!-- Mobile & Tablet Navigation Drawer -->
      @if (mobileOpen()) {
        <div
          id="mobile-nav-drawer"
          class="border-t border-[var(--fs-border)] bg-[var(--fs-surface)] px-4 py-3 lg:hidden animate-fs-enter"
        >
          <div class="flex flex-col gap-1">
            <a
              routerLink="/"
              routerLinkActive="bg-[var(--fs-surface-subtle)] text-[var(--fs-text)] font-semibold"
              [routerLinkActiveOptions]="{ exact: true }"
              (click)="mobileOpen.set(false)"
              class="flex min-h-[44px] items-center justify-between rounded-[10px] px-3 py-2 text-[13.5px] font-medium text-[var(--fs-text-muted)] hover:bg-[var(--fs-surface-subtle)] hover:text-[var(--fs-text)] transition-colors"
            >
              <span>Home</span>
            </a>
            <a
              routerLink="/image-resizer"
              routerLinkActive="bg-[var(--fs-surface-subtle)] text-[var(--fs-text)] font-semibold"
              (click)="mobileOpen.set(false)"
              class="flex min-h-[44px] items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] font-medium text-[var(--fs-text-muted)] hover:bg-[var(--fs-surface-subtle)] hover:text-[var(--fs-text)] transition-colors"
            >
              <svg lucideImage [size]="15" aria-hidden="true"></svg>
              <span>Image Tools</span>
            </a>
            <a
              routerLink="/merge-pdf"
              routerLinkActive="bg-[var(--fs-surface-subtle)] text-[var(--fs-text)] font-semibold"
              (click)="mobileOpen.set(false)"
              class="flex min-h-[44px] items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] font-medium text-[var(--fs-text-muted)] hover:bg-[var(--fs-surface-subtle)] hover:text-[var(--fs-text)] transition-colors"
            >
              <svg lucideFiles [size]="15" aria-hidden="true"></svg>
              <span>PDF Tools</span>
            </a>
            <a
              routerLink="/convert-image"
              routerLinkActive="bg-[var(--fs-surface-subtle)] text-[var(--fs-text)] font-semibold"
              (click)="mobileOpen.set(false)"
              class="flex min-h-[44px] items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] font-medium text-[var(--fs-text-muted)] hover:bg-[var(--fs-surface-subtle)] hover:text-[var(--fs-text)] transition-colors"
            >
              <svg lucideRepeat [size]="15" aria-hidden="true"></svg>
              <span>Convert Files</span>
            </a>
            <a
              routerLink="/passport-photo-maker"
              routerLinkActive="bg-[var(--fs-surface-subtle)] text-[var(--fs-text)] font-semibold"
              (click)="mobileOpen.set(false)"
              class="flex min-h-[44px] items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] font-medium text-[var(--fs-text-muted)] hover:bg-[var(--fs-surface-subtle)] hover:text-[var(--fs-text)] transition-colors"
            >
              <svg lucideUserCheck [size]="15" aria-hidden="true"></svg>
              <span>Government Tools</span>
            </a>
            <a
              routerLink="/smart-assistant"
              routerLinkActive="bg-[var(--fs-surface-subtle)] text-[var(--fs-text)] font-semibold"
              (click)="mobileOpen.set(false)"
              class="flex min-h-[44px] items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] font-medium text-[var(--fs-text-muted)] hover:bg-[var(--fs-surface-subtle)] hover:text-[var(--fs-text)] transition-colors"
            >
              <svg lucideSparkles [size]="15" aria-hidden="true"></svg>
              <span>Smart Assistant</span>
            </a>
            <div class="mt-1 border-t border-[var(--fs-border)] pt-1.5">
              <a
                routerLink="/all-tools"
                (click)="mobileOpen.set(false)"
                class="flex min-h-[44px] items-center justify-between rounded-[10px] px-3 py-2 text-[13.5px] font-semibold text-[var(--fs-primary)] hover:bg-[var(--fs-primary-muted)] transition-colors"
              >
                <span>All Tools Directory</span>
                <svg lucideArrowRight [size]="15" aria-hidden="true"></svg>
              </a>
            </div>
          </div>
        </div>
      }
    </header>

    <!-- Command Palette / Search Dialog -->
    @if (searchOpen()) {
      <div
        class="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-16 backdrop-blur-[2px] sm:pt-24"
        (click)="searchOpen.set(false)"
        role="dialog"
        aria-modal="true"
        aria-label="Search FileZyro tools"
      >
        <div
          class="fs-popover w-full max-w-lg overflow-hidden animate-fs-pop"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-center gap-2.5 border-b border-[var(--fs-border)] px-3.5 py-2.5">
            <svg lucideSearch [size]="16" class="shrink-0 text-[var(--fs-text-muted)]" aria-hidden="true"></svg>
            <input
              #searchInputRef
              type="text"
              [(ngModel)]="searchQuery"
              placeholder="Jump to tool (e.g. 20 KB, passport, merge PDF, resize cm)..."
              class="h-8 w-full bg-transparent text-[13.5px] text-[var(--fs-text)] placeholder:text-[var(--fs-text-subtle)] focus:outline-none"
              autofocus
            />
            <kbd class="fs-kbd hidden sm:inline-flex !text-[var(--fs-text-muted)]">Esc</kbd>
            <button
              type="button"
              (click)="searchOpen.set(false)"
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-[var(--fs-text-muted)] hover:bg-[var(--fs-surface-subtle)] hover:text-[var(--fs-text)] transition-colors cursor-pointer"
              aria-label="Close search"
            >
              <svg lucideX [size]="16" aria-hidden="true"></svg>
            </button>
          </div>

          <div class="max-h-80 overflow-y-auto p-1.5">
            @for (tool of filteredSearchTools(); track tool.id) {
              <button
                type="button"
                (click)="navigateToTool(tool.route)"
                class="group flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[8px] px-3 py-2 text-left hover:bg-[var(--fs-surface-subtle)] transition-colors cursor-pointer"
              >
                <div class="flex min-w-0 items-center gap-2.5">
                  <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[var(--fs-border)] bg-[var(--fs-bg)] text-[var(--fs-text-muted)] group-hover:text-[var(--fs-primary)] transition-colors">
                    <ng-container *ngTemplateOutlet="toolIconTpl; context: { icon: tool.icon }" />
                  </div>
                  <div class="min-w-0">
                    <p class="truncate text-[13px] font-medium text-[var(--fs-text)]">{{ tool.name }}</p>
                    <p class="truncate text-[12px] text-[var(--fs-text-muted)]">{{ tool.shortDescription }}</p>
                  </div>
                </div>
                <span class="fs-tag shrink-0 capitalize !text-[var(--fs-text-muted)]">{{ tool.category }}</span>
              </button>
            } @empty {
              <p class="p-6 text-center text-[13px] text-[var(--fs-text-muted)]">No matching tools found.</p>
            }
          </div>
        </div>
      </div>
    }

    <ng-template #toolIconTpl let-icon="icon">
      @switch (icon) {
        @case ('maximize-2') { <svg lucideMaximize2 [size]="15" aria-hidden="true"></svg> }
        @case ('minimize-2') { <svg lucideMinimize2 [size]="15" aria-hidden="true"></svg> }
        @case ('gauge') { <svg lucideGauge [size]="15" aria-hidden="true"></svg> }
        @case ('ruler') { <svg lucideRuler [size]="15" aria-hidden="true"></svg> }
        @case ('crop') { <svg lucideCrop [size]="15" aria-hidden="true"></svg> }
        @case ('repeat') { <svg lucideRepeat [size]="15" aria-hidden="true"></svg> }
        @case ('file-image') { <svg lucideFileImage [size]="15" aria-hidden="true"></svg> }
        @case ('files') { <svg lucideFiles [size]="15" aria-hidden="true"></svg> }
        @case ('scissors') { <svg lucideScissors [size]="15" aria-hidden="true"></svg> }
        @case ('file-plus-2') { <svg lucideFilePlus2 [size]="15" aria-hidden="true"></svg> }
        @case ('image') { <svg lucideImage [size]="15" aria-hidden="true"></svg> }
        @case ('user-check') { <svg lucideUserCheck [size]="15" aria-hidden="true"></svg> }
        @case ('pen-tool') { <svg lucidePenTool [size]="15" aria-hidden="true"></svg> }
        @default { <svg lucideSparkles [size]="15" aria-hidden="true"></svg> }
      }
    </ng-template>
  `,
})
export class NavbarComponent {
  /** Keeps the desktop bar from overflowing: fewer category menus on narrower screens (all remain in All Tools and the mobile menu). */
  navItemClass(i: number): string {
    if (i < 4) return "";
    return i < 6 ? "hidden xl:block" : "hidden 2xl:block";
  }

  readonly themeService = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly searchInputRef = viewChild<ElementRef<HTMLInputElement>>('searchInputRef');

  readonly mobileOpen = signal<boolean>(false);
  readonly searchOpen = signal<boolean>(false);
  readonly activeMegaMenu = signal<ToolCategory | null>(null);
  readonly searchQuery = signal<string>('');
  private closeTimer?: ReturnType<typeof setTimeout>;
  private openedViaHover = false;

  readonly navCategories: Array<{ key: ToolCategory; label: string }> = (
    [
      { key: 'image', label: 'Image' },
      { key: 'pdf', label: 'PDF' },
      { key: 'convert', label: 'Convert' },
      { key: 'calculator', label: 'Calculators' },
      { key: 'student', label: 'Student' },
      { key: 'business', label: 'Business' },
      { key: 'developer', label: 'Developer' },
      { key: 'government', label: 'Government' },
    ] as Array<{ key: ToolCategory; label: string }>
  ).filter((c) => TOOL_CATALOG.some((t) => t.category === c.key));

  readonly megaMenuTools = computed<ToolDefinition[]>(() => {
    const key = this.activeMegaMenu();
    if (!key) return [];
    return TOOL_CATALOG.filter((t) => t.category === key);
  });

  readonly filteredSearchTools = computed<ToolDefinition[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return TOOL_CATALOG.slice(0, 8);
    return TOOL_CATALOG.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.shortDescription.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q)),
    );
  });

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.openSearch();
    } else if (event.key === 'Escape') {
      this.closeAllMenus();
    }
  }

  openMegaMenu(cat: ToolCategory): void {
    if (this.closeTimer) clearTimeout(this.closeTimer);
    if (this.activeMegaMenu() !== cat) {
      this.openedViaHover = true;
    }
    this.activeMegaMenu.set(cat);
  }

  cancelCloseMegaMenu(): void {
    if (this.closeTimer) clearTimeout(this.closeTimer);
  }

  closeMegaMenu(): void {
    this.closeTimer = setTimeout(() => {
      this.openedViaHover = false;
      this.activeMegaMenu.set(null);
    }, 130);
  }

  toggleMegaMenu(cat: ToolCategory): void {
    if (this.closeTimer) clearTimeout(this.closeTimer);
    if (this.activeMegaMenu() === cat && this.openedViaHover) {
      // Promote hover-opened menu to click-pinned instead of dismissing immediately on click
      this.openedViaHover = false;
      return;
    }
    this.openedViaHover = false;
    this.activeMegaMenu.update((cur) => (cur === cat ? null : cat));
  }

  categoryLabel(cat: ToolCategory): string {
    return this.navCategories.find((c) => c.key === cat)?.label ?? 'Tools';
  }

  openSearch(): void {
    this.searchQuery.set('');
    this.activeMegaMenu.set(null);
    this.mobileOpen.set(false);
    this.searchOpen.set(true);
    setTimeout(() => this.searchInputRef()?.nativeElement.focus(), 0);
  }

  closeAllMenus(): void {
    this.searchOpen.set(false);
    this.activeMegaMenu.set(null);
    this.mobileOpen.set(false);
  }

  navigateToTool(route: string): void {
    this.searchOpen.set(false);
    void this.router.navigateByUrl(route);
  }
}
