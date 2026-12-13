import { InjectionToken, Injectable, inject } from '@angular/core';

export interface BrandConfig {
  brandName: string;
  tagline: string;
  apiBaseUrl: string;
  siteUrl: string;
}

export const BRAND_CONFIG = new InjectionToken<BrandConfig>('BRAND_CONFIG', {
  providedIn: 'root',
  factory: () => ({
    brandName: 'FileZyro',
    tagline: 'Every File. Every Format. One Place.',
    apiBaseUrl: '/api/v1',
    siteUrl: 'https://filezyro.local',
  }),
});

@Injectable({ providedIn: 'root' })
export class BrandConfigService {
  private readonly cfg = inject(BRAND_CONFIG);

  get brandName(): string {
    return this.cfg.brandName;
  }

  get tagline(): string {
    return this.cfg.tagline;
  }

  get apiBaseUrl(): string {
    return this.cfg.apiBaseUrl;
  }

  get siteUrl(): string {
    return this.cfg.siteUrl;
  }
}
