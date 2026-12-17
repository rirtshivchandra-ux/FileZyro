import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { BRAND_CONFIG } from './brand-config.service';
import { SeoService } from './seo.service';

describe('SeoService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        SeoService,
        {
          provide: BRAND_CONFIG,
          useValue: {
            brandName: 'FileZyro',
            tagline: 'Every File. Every Format. One Place.',
            apiBaseUrl: '/api/v1',
            siteUrl: 'https://filezyro.com/',
          },
        },
      ],
    });
  });

  it('sets absolute canonical and social image URLs and clears stale keywords', () => {
    const seo = TestBed.inject(SeoService);
    const document = TestBed.inject(DOCUMENT);

    seo.updatePageMeta({
      title: 'Image Resizer | FileZyro',
      description: 'Resize images online.',
      path: '/image-resizer',
      keywords: ['image resizer'],
    });

    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href'))
      .toBe('https://filezyro.com/image-resizer');
    expect(document.querySelector('meta[property="og:image"]')?.getAttribute('content'))
      .toBe('https://filezyro.com/brand-icon.png?v=3');
    expect(document.querySelector('meta[name="twitter:image"]')?.getAttribute('content'))
      .toBe('https://filezyro.com/brand-icon.png?v=3');

    seo.updatePageMeta({
      title: 'All Tools | FileZyro',
      description: 'Browse tools.',
      path: '/all-tools',
    });

    expect(document.querySelector('meta[name="keywords"]')).toBeNull();
  });
});
