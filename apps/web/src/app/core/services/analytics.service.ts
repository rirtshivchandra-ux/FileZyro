import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

type ConsentChoice = 'unknown' | 'granted' | 'denied';
type Gtag = (...args: unknown[]) => void;

interface FileZyroRuntimeConfig {
  ga4MeasurementId?: string;
}

interface AnalyticsWindow extends Window {
  __FILEZYRO_CONFIG__?: FileZyroRuntimeConfig;
  dataLayer?: unknown[][];
  gtag?: Gtag;
}

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly doc = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);
  private readonly browser = isPlatformBrowser(this.platformId);
  private readonly consentKey = 'filezyro-analytics-consent';
  private lastPagePath = '';
  private invalidIdReported = false;
  readonly consent = signal<ConsentChoice>(this.readConsent());

  constructor() {
    if (!this.browser) return;

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => this.trackPageView(event.urlAfterRedirects));

    if (this.router.navigated) {
      this.trackPageView(this.router.url);
    }
  }

  setConsent(choice: 'granted' | 'denied'): void {
    if (!this.browser) return;

    this.consent.set(choice);
    try {
      this.doc.defaultView?.localStorage.setItem(this.consentKey, choice);
    } catch {
      // Analytics remains opt-in for this page view if browser storage is unavailable.
    }

    if (choice === 'granted') {
      const id = this.measurementId();
      const win = this.analyticsWindow();
      if (id && win?.gtag) {
        (win as unknown as Record<string, unknown>)[`ga-disable-${id}`] = false;
        win.gtag('consent', 'update', { analytics_storage: 'granted' });
      }
      this.trackPageView(this.router.url);
      return;
    }

    this.lastPagePath = '';
    const id = this.measurementId();
    const win = this.analyticsWindow();
    if (id && win) {
      (win as unknown as Record<string, unknown>)[`ga-disable-${id}`] = true;
      win.gtag?.('consent', 'update', { analytics_storage: 'denied' });
    }
  }

  trackToolEvent(eventName: string, toolName: string): void {
    const gtag = this.activeGtag();
    if (!gtag) return;
    gtag('event', eventName, { tool_name: toolName });
  }

  isConfigured(): boolean {
    const id = this.measurementId();
    return /^G-[A-Z0-9]{10}$/i.test(id);
  }

  private trackPageView(url: string): void {
    const gtag = this.activeGtag();
    if (!gtag) return;

    const pagePath = url.split(/[?#]/, 1)[0] || '/';
    if (pagePath === this.lastPagePath) return;

    this.lastPagePath = pagePath;
    gtag('event', 'page_view', {
      page_path: pagePath,
      page_location: `${this.doc.defaultView?.location.origin ?? ''}${pagePath}`,
      page_title: this.doc.title,
    });
  }

  private activeGtag(): Gtag | null {
    if (!this.browser || this.consent() !== 'granted') return null;
    const id = this.measurementId();
    if (!id) return null;
    if (!/^G-[A-Z0-9]{10}$/i.test(id)) {
      if (!this.invalidIdReported) {
        console.error('FileZyro GA4 measurement ID is invalid; analytics was not loaded.');
        this.invalidIdReported = true;
      }
      return null;
    }

    const win = this.analyticsWindow();
    if (!win) return null;
    if (!win.gtag) {
      win.dataLayer = win.dataLayer ?? [];
      win.gtag = (...args: unknown[]) => win.dataLayer?.push(args);

      const script = this.doc.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
      script.dataset['filezyroGa4'] = 'true';
      this.doc.head.appendChild(script);

      win.gtag('js', new Date());
      win.gtag('config', id, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      });
    }

    return win.gtag;
  }

  private measurementId(): string {
    return this.analyticsWindow()?.__FILEZYRO_CONFIG__?.ga4MeasurementId?.trim() ?? '';
  }

  private analyticsWindow(): AnalyticsWindow | null {
    return this.doc.defaultView as AnalyticsWindow | null;
  }

  private readConsent(): ConsentChoice {
    if (!this.browser) return 'unknown';
    try {
      const stored = this.doc.defaultView?.localStorage.getItem(this.consentKey);
      return stored === 'granted' || stored === 'denied' ? stored : 'unknown';
    } catch {
      return 'unknown';
    }
  }
}
