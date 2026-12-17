import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AnalyticsService } from './analytics.service';

@Component({ standalone: true, template: '' })
class AnalyticsRouteComponent {}

describe('AnalyticsService', () => {
  beforeEach(() => {
    localStorage.removeItem('filezyro-analytics-consent');
    const win = window as Window & {
      __FILEZYRO_CONFIG__?: { ga4MeasurementId?: string };
      dataLayer?: unknown[][];
      gtag?: (...args: unknown[]) => void;
    };
    win.__FILEZYRO_CONFIG__ = { ga4MeasurementId: 'G-ABCDEF1234' };
    delete win.dataLayer;
    delete win.gtag;
    document.querySelectorAll('script[data-filezyro-ga4]').forEach((script) => script.remove());

    TestBed.configureTestingModule({
      providers: [
        AnalyticsService,
        provideRouter([{ path: '**', component: AnalyticsRouteComponent }]),
      ],
    });
  });

  it('only loads after consent and sends one page view per route without query data', async () => {
    const analytics = TestBed.inject(AnalyticsService);
    const win = window as Window & { dataLayer?: unknown[][] };
    expect(document.querySelector('script[data-filezyro-ga4]')).toBeNull();

    analytics.setConsent('granted');
    expect(document.querySelectorAll('script[data-filezyro-ga4]')).toHaveLength(1);
    expect(win.dataLayer?.filter((args) => args[0] === 'event' && args[1] === 'page_view'))
      .toHaveLength(1);

    const router = TestBed.inject(Router);
    await router.navigateByUrl('/sample');
    await router.navigateByUrl('/sample?private=value');

    const pageViews = win.dataLayer?.filter(
      (args) => args[0] === 'event' && args[1] === 'page_view',
    );
    expect(pageViews).toHaveLength(2);
    expect(pageViews?.[1]).toContainEqual(
      expect.objectContaining({ page_path: '/sample' }),
    );
    expect(document.querySelectorAll('script[data-filezyro-ga4]')).toHaveLength(1);
  });
});
