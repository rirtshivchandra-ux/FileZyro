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

## Angular Prerendering and Windows/IIS Deployment

The Angular production build uses `outputMode: "static"` and prerenders the 19 public URLs in `apps/web/public/sitemap.xml`; hydration remains enabled for those generated pages. Build with `pnpm --filter @filesetu/web build`. Deploy the **contents** of `apps/web/dist/web/browser` as the IIS site root, including `web.config`, `index.html`, each route directory and its `index.html`, `404.html`, assets, `runtime-config.js`, `sitemap.xml`, `robots.txt`, and the Google verification file. Do not deploy the parent `dist/web` directory or configure IIS to serve `index.csr.html`.

The IIS rewrite rules serve only the enumerated prerendered route files before any application fallback. The root route uses `/index.html`; each named route maps to its own `/<route>/index.html`. There is deliberately no catch-all SPA rewrite: unknown paths return HTTP 404. `/api` is not rewritten by these static-page rules; preserve the existing SmarterASP.NET IIS/API reverse-proxy mapping to the NestJS API when publishing the static frontend.

The copied `web.config` redirects HTTP and `www.filezyro.com` to `https://filezyro.com`, serves `.mjs` workers with a JavaScript MIME type, and returns a real 404 for paths outside the public route list. Static IIS deployment requires the IIS URL Rewrite module. Confirm that it is enabled, that the existing API mapping remains active, and that TLS is active for both domain variants in the SmarterASP.NET control panel. The configuration is a deployable source file only; it does not change live hosting until published.

For the static IIS site, enable IIS static compression (and Brotli where supported) and configure caching at the host: use `public, max-age=31536000, immutable` for fingerprinted JS/CSS bundles, and `no-cache` or a short revalidation period for route `index.html` files and `runtime-config.js`. Keep `sitemap.xml` and `robots.txt` refreshable. The Node SSR server applies these cache policies itself.

The static output is intended for SmarterASP.NET/IIS and does not include an Angular Node SSR server. If deploying to a separate Node-capable host instead, use a server-rendered build configuration rather than this IIS static deployment.

After publishing, use raw HTTP requests (without JavaScript) to verify every sitemap URL returns its route-specific title, description, H1, canonical URL, JSON-LD, and page content. Check that a random unknown path returns HTTP 404, `robots.txt`, the sitemap, and Google verification file remain reachable, `/api` still reaches NestJS, and both `www` and HTTP requests redirect to the preferred HTTPS host.

### Adding a new tool (single source of truth)

Register the tool once in `packages/processing-core/src/` (`utility-tools-catalog.ts` for browser-only tools, or `tools-catalog.ts`), add its route in `apps/web/src/app/app.routes.ts`, and add its guide text to `utility-seo-content.ts`. The web build then runs `scripts/generate-seo-files.mjs`, which regenerates `public/sitemap.xml` and the IIS "Serve prerendered Angular routes" rule in `public/web.config`, and `app.routes.server.ts` prerenders every catalog route. Build the packages first (`pnpm build:packages`) because the generator reads `packages/processing-core/dist`. Commit the regenerated `sitemap.xml` and `web.config`.

Run `pnpm test:e2e` to check the built site: `scripts/serve-static.mjs` serves `dist/web/browser` with the same route rules as `web.config` (unknown paths return 404) and proxies `/api` to NestJS.

After each deployment, `https://filezyro.com/version.json` shows the version, commit and build time that is live.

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

## Deploying the frontend and the API separately

The repo can still be deployed as one Node app (`pnpm build` / `pnpm start`), but the two halves are independent:

**Frontend (static site, ~2 MB zip, no Node needed)**
1. `pnpm package:web` creates `deploy/filezyro-web.zip` (contents of `apps/web/dist/web/browser`).
2. Upload and extract it into the IIS site root so `web.config` and `index.html` sit at the top. Overwrite existing files.
3. Check `/version.json` (`version`, `pages`).
4. API on another host or subdomain? Build with `FILEZYRO_API_BASE_URL=https://api.example.com/api/v1 pnpm package:web`. Without it the site calls the same-origin `/api/v1`.

**Backend (NestJS API only)**
1. `pnpm build:api-only` bundles `apps/api/dist/bundle.cjs` (it carries its own `node_modules`).
2. `pnpm start:api` runs just the API (reads `.env`; `PORT`/`API_PORT`, default 3001).
3. Set `CORS_ORIGINS` to the site origins (for example `https://filezyro.com,https://www.filezyro.com`) when the API is on a different origin. Other origins are rejected.
