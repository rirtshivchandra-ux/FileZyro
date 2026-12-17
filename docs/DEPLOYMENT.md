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
