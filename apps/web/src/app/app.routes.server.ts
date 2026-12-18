import { RenderMode, ServerRoute } from '@angular/ssr';

const publicSeoPaths = [
  '',
  'all-tools',
  'image-resizer',
  'image-compressor',
  'compress-image-to-20kb',
  'compress-image-to-50kb',
  'compress-image-to-100kb',
  'resize-image-in-cm',
  'crop-image',
  'convert-image',
  'passport-photo-maker',
  'signature-resizer',
  'merge-pdf',
  'split-pdf',
  'jpg-to-pdf',
  'pdf-to-jpg',
  'png-to-jpg',
  'webp-to-jpg',
  'smart-assistant',
];

export const serverRoutes: ServerRoute[] = [
  ...publicSeoPaths.map(
    (path): ServerRoute => ({ path, renderMode: RenderMode.Prerender }),
  ),
  // Prerenders the not-found page to 404.html; IIS serves it with an HTTP 404 status.
  { path: '**', renderMode: RenderMode.Prerender },
];
