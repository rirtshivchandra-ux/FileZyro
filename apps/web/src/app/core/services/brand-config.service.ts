import { InjectionToken, Injectable, inject } from '@angular/core';

export interface BrandConfig {
  brandName: string;
  tagline: string;
  apiBaseUrl: string;
  siteUrl: string;
}

/**
 * Base URL of the backend API. Defaults to the same-origin `/api/v1` path. When the frontend and API
 * are deployed separately, set FILEZYRO_API_BASE_URL at build time (see scripts/write-web-runtime-config.mjs)
 * and it is read here from runtime-config.js, e.g. https://api.filezyro.com/api/v1.
 */
function runtimeApiBaseUrl(): string {
  const fallback = '/api/v1';
  if (typeof window === 'undefined') return fallback;
  const value = (window as unknown as { __FILEZYRO_CONFIG__?: { apiBaseUrl?: string } }).__FILEZYRO_CONFIG__?.apiBaseUrl;
  return typeof value === 'string' && /^(https?:\/\/|\/)/.test(value.trim()) ? value.trim().replace(/\/+$/, '') : fallback;
}

export const BRAND_CONFIG = new InjectionToken<BrandConfig>('BRAND_CONFIG', {
  providedIn: 'root',
  factory: () => ({
    brandName: 'FileZyro',
    tagline: 'Every File. Every Format. One Place.',
    apiBaseUrl: runtimeApiBaseUrl(),
    siteUrl: 'https://filezyro.com',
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
