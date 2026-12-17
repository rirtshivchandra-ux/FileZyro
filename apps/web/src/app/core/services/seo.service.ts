import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { BrandConfigService } from './brand-config.service';

export interface SeoPageConfig {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  structuredDataName?: string;
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly titleSvc = inject(Title);
  private readonly metaSvc = inject(Meta);
  private readonly doc = inject(DOCUMENT);
  private readonly brand = inject(BrandConfigService);

  updatePageMeta(cfg: SeoPageConfig): void {
    const siteUrl = `${this.brand.siteUrl.replace(/\/+$/, '')}/`;
    const canonicalUrl = new URL(cfg.path === '/' ? '/' : cfg.path, siteUrl).toString();
    const socialImageUrl = new URL('/brand-icon.png?v=3', siteUrl).toString();
    this.titleSvc.setTitle(cfg.title);

    this.metaSvc.updateTag({ name: 'description', content: cfg.description });
    if (cfg.keywords?.length) {
      this.metaSvc.updateTag({ name: 'keywords', content: cfg.keywords.join(', ') });
    } else {
      this.metaSvc.removeTag('name="keywords"');
    }
    this.metaSvc.updateTag({ name: 'robots', content: 'index,follow,max-image-preview:large' });
    this.metaSvc.updateTag({ property: 'og:title', content: cfg.title });
    this.metaSvc.updateTag({ property: 'og:description', content: cfg.description });
    this.metaSvc.updateTag({ property: 'og:type', content: 'website' });
    this.metaSvc.updateTag({ property: 'og:url', content: canonicalUrl });
    this.metaSvc.updateTag({ property: 'og:site_name', content: this.brand.brandName });
    this.metaSvc.updateTag({ property: 'og:locale', content: 'en_US' });
    this.metaSvc.updateTag({ property: 'og:image', content: socialImageUrl });
    this.metaSvc.updateTag({ property: 'og:image:alt', content: `${this.brand.brandName} logo` });
    this.metaSvc.updateTag({ name: 'twitter:card', content: 'summary' });
    this.metaSvc.updateTag({ name: 'twitter:title', content: cfg.title });
    this.metaSvc.updateTag({ name: 'twitter:description', content: cfg.description });
    this.metaSvc.updateTag({ name: 'twitter:image', content: socialImageUrl });

    let canonical = this.doc.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = this.doc.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    const ldId = 'filezyro-jsonld';
    let script = this.doc.getElementById(ldId) as HTMLScriptElement | null;
    if (!script) {
      script = this.doc.createElement('script');
      script.id = ldId;
      script.type = 'application/ld+json';
      this.doc.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: cfg.structuredDataName ?? cfg.title,
      url: canonicalUrl,
      description: cfg.description,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    });
  }
}
