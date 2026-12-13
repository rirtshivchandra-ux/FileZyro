import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, effect, inject, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly storageKey = 'filezyro-theme';

  readonly theme = signal<ThemeMode>('light');
  readonly prefersReducedMotion = signal<boolean>(false);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      const stored = localStorage.getItem(this.storageKey) as ThemeMode | null;
      const systemDark =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const initial: ThemeMode = stored === 'dark' || stored === 'light' ? stored : systemDark ? 'dark' : 'light';
      this.theme.set(initial);
      this.applyDomTheme(initial);

      if (typeof window.matchMedia === 'function') {
        const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        this.prefersReducedMotion.set(motionQuery.matches);
        motionQuery.addEventListener('change', (ev) => {
          this.prefersReducedMotion.set(ev.matches);
        });
      }
    }

    effect(() => {
      this.applyDomTheme(this.theme());
    });
  }

  private applyDomTheme(mode: ThemeMode): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const root = this.doc.documentElement;
    root.classList.add('fs-theme-switching');
    if (mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    void root.offsetHeight;
    requestAnimationFrame(() => root.classList.remove('fs-theme-switching'));
    try {
      localStorage.setItem(this.storageKey, mode);
    } catch {
      // ignore storage quota errors
    }
  }

  toggle(): void {
    const next: ThemeMode = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(next);
    this.applyDomTheme(next);
  }

  setTheme(mode: ThemeMode): void {
    this.theme.set(mode);
    this.applyDomTheme(mode);
  }
}
