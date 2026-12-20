import { RenderMode, ServerRoute } from '@angular/ssr';
import { TOOL_CATALOG } from '@filesetu/processing-core';

/**
 * Every public, indexable page is prerendered. Tool routes come from the shared catalog so a new
 * tool only has to be registered once; `scripts/generate-seo-files.mjs` derives the sitemap and the
 * IIS rewrite rules from the same list.
 */
const publicSeoPaths = ['', 'all-tools', ...TOOL_CATALOG.map((tool) => tool.route.replace(/^\//, ''))];

export const serverRoutes: ServerRoute[] = [
  ...publicSeoPaths.map(
    (path): ServerRoute => ({ path, renderMode: RenderMode.Prerender }),
  ),
  // Prerenders the not-found page to 404.html; IIS serves it with an HTTP 404 status.
  { path: '**', renderMode: RenderMode.Prerender },
];
