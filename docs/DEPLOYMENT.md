# FileZyro Deployment & Operations Guide

## Environment Variables

Copy `.env.example` to `.env` and adjust as needed:

| Variable | Default | Description |
|---|---|---|
| `BRAND_NAME` | `FileZyro` | Configurable application brand name |
| `NODE_ENV` | `production` | Runtime environment |
| `API_PORT` | `3001` | NestJS HTTP port |
| `API_HOST` | `0.0.0.0` | NestJS bind address |
| `API_PREFIX` | `api/v1` | REST API version prefix |
| `CORS_ORIGINS` | `http://localhost:8080,http://localhost:4200` | Comma-separated allowed origins |
| `MAX_FILE_SIZE_MB` | `50` | Maximum single upload file size (MB) |
| `MAX_FILES_PER_REQUEST` | `20` | Maximum files per multipart request |
| `MAX_IMAGE_PIXELS` | `40000000` | Sharp decompression bomb pixel cap |
| `MAX_PDF_PAGES` | `300` | Maximum PDF pages accepted per request |
| `MAX_CONCURRENT_JOBS` | `1` | Maximum concurrent uploads and server processing jobs |
| `RATE_LIMIT_TTL_MS` | `60000` | Rate limiter window (ms) |
| `RATE_LIMIT_MAX` | `60` | Requests per IP per window |
| `TEMP_DIR` | `/tmp/filezyro` | Scoped temporary folder (swept automatically) |
| `TEMP_FILE_TTL_MS` | `300000` | Fallback cleanup age for abandoned temp artifacts |
| `PUBLIC_PORT` | `8080` | Exposed Nginx gateway port in Docker Compose |

## Ports

- **8080** (`proxy`): Unified Nginx reverse proxy (`/` → Angular SSR, `/api/` → NestJS API)
- **4000** (`web`): Internal Angular SSR server (`server.mjs`)
- **3001** (`api`): Internal NestJS API (`GET /api/v1/health`, Swagger at `/api/docs`)

## Angular SEO Rendering and Windows/IIS Deployment

The Angular production build prerenders the 19 public URLs in `apps/web/public/sitemap.xml` and retains the Node SSR server for deployments that run Node. Hydration remains enabled. After `pnpm --filter @filesetu/web build`, deploy the contents of `apps/web/dist/web/browser` as the IIS site root when using SmarterASP.NET static hosting; do not deploy the parent `dist/web` directory as the site root.

The copied `web.config` serves each prerendered route's `index.html`, redirects HTTP and `www.filezyro.com` to `https://filezyro.com`, serves `.mjs` workers with a JavaScript MIME type, and returns a real 404 for paths outside the public route list. The static IIS deployment requires the IIS URL Rewrite module. Confirm the module is enabled and TLS is active for both domain variants in the SmarterASP.NET control panel. The configuration is a deployable source file only; it does not change the live hosting account until published.

For the static IIS site, enable IIS static compression (and Brotli where supported) and configure caching at the host: use `public, max-age=31536000, immutable` for fingerprinted JS/CSS bundles, and `no-cache` or a short revalidation period for route `index.html` files and `runtime-config.js`. Keep `sitemap.xml` and `robots.txt` refreshable. The Node SSR server applies these cache policies itself.

Alternatively, deploy the full SSR output and run `node apps/web/dist/web/server/server.mjs` on a Node-capable host. It serves the prerendered pages, renders other requests through Angular SSR, returns HTTP 404 for unknown paths, and applies long-lived immutable caching only to hashed JS/CSS while requiring HTML revalidation.

After publishing, verify every sitemap URL returns its route-specific HTML, title, H1 and canonical URL without JavaScript; check that a random unknown path returns HTTP 404, `robots.txt` and the Google verification file remain reachable, and both `www` and HTTP requests redirect to the preferred HTTPS host. Do not configure a catch-all IIS rewrite to the homepage, because that would turn unknown paths into soft 404s.

### GA4 Configuration and Consent

GA4 is disabled by default and no measurement ID is supplied by the source. To configure one at build time, set `FILEZYRO_GA4_MEASUREMENT_ID` to a valid `G-...` ID before building. The build writes the public ID into `runtime-config.js`; it is not a secret. The app does not load Google's tag or send page views/events until a visitor explicitly opts in through **Analytics preferences** in the footer. Visitors can also reject or withdraw consent. SPA page views are emitted once per route, and tool events contain only the static tool name and event type—never uploaded content, filenames, user-entered settings, or errors.

The download event records that a download was initiated by the user; browsers do not expose a reliable signal that the downloaded file has been saved successfully.

## Local Docker Compose Launch

```bash
docker compose up --build
```

Then open `http://localhost:8080` (and Swagger at `http://localhost:8080/api/docs`).

## Cloudflare Compatibility

- Nginx forwards `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto`.
- Static hashed Angular assets are served directly by Express/Nginx; SSR routes return standard HTML with canonical URLs, Open Graph tags, `robots.txt`, and `sitemap.xml`.
- For Cloudflare Tunnel (`cloudflared`), point the tunnel origin to `http://proxy:8080` (or `http://localhost:8080`).

## Technical Limitations & Phase 5 Extensibility

- **PDF Optimization & Encryption**: `pdf-lib` provides structural object-stream optimization (`POST /api/v1/pdf/optimize`) but does not perform lossy image downsampling or PDF encryption. `AdvancedPdfEngine` in `@filesetu/shared-types` and `PdfService.registerAdvancedEngine()` are designed to plug in Ghostscript or `qpdf` in Phase 5 after license and security review.
- **Animated Images**: Sharp & Canvas decode the primary frame when converting animated GIF/WebP files to static formats.
- **Government Form Presets**: Official portal specifications change periodically (including live webcam capture requirements). Each preset stores `sourceName`, `sourceUrl`, and `lastVerifiedDate` and should always be double-checked against the latest official notification.
