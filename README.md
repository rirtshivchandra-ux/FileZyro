# FileZyro — Modern All-in-One File Processing Platform

**FileZyro** is a browser-first, privacy-focused file processing platform for image resizing, smart KB compression, PDF manipulation, format conversion, and Indian government/exam document preparation.

> **Configurable Branding:** Update `BRAND_CONFIG` in `apps/web/src/app/core/services/brand-config.service.ts` and `BRAND_NAME` in `.env` to rebrand the platform.

## Architecture & Workspace Structure

```text
filesetu/
├── apps/
│   ├── web/        # Angular 21 SSR + Tailwind CSS + Signals + GSAP + Web Workers + pdf-lib + PDF.js
│   └── api/        # NestJS 12 (Strict TS) + Sharp + pdf-lib + Multer + Pino + Swagger/OpenAPI
├── packages/
│   ├── shared-types/     # Shared TypeScript contracts & engine interfaces
│   └── processing-core/  # Unit math, PDF page sizes, verified gov presets, NL parser, tool catalog
├── docker/         # Non-root multi-stage Dockerfiles & Nginx config
├── tests/e2e/      # Playwright end-to-end tests
├── docs/           # Deployment & architecture documentation
└── docker-compose.yml
```

## Key Features

- **Browser-First Processing**: Image resize, crop, rotate/flip, brightness/contrast/saturation adjustments, format conversion (JPEG/PNG/WebP), PDF merge, split, visual page organizer, Image-to-PDF, and PDF-to-JPG/PNG run locally using Web Workers, Canvas API, `pdf-lib`, and `PDF.js`.
- **Precision Server Engine (Sharp)**: Iterative binary-search compression to exact KB/MB targets (10 KB to 2 MB) without unauthorized dimension reduction, physical unit DPI metadata embedding (`cm`, `mm`, `in`), AVIF/TIFF support, sharpening, text watermarks, A4 passport photo sheets, and front/back ID PDF generation.
- **Visual PDF Page Organizer**: Page thumbnails via PDF.js, drag-and-drop reordering (`@angular/cdk/drag-drop`), per-page rotation, duplicate, delete, selection extract, undo/redo history, page resizing (`A3`/`A4`/`A5`/`Letter`/`Legal`/`Custom`), page numbers, and watermarks.
- **Government Document Presets**: Configurable presets for SSC, UPSC, NEET, JEE, Railway (RRB), Banking (IBPS), Bihar D.El.Ed, Indian Passport, PAN, and Voter ID—each citing its official source portal and last verification date.
- **Smart File Assistant**: Rule-based natural language instruction parser (`RuleBasedInstructionParser`) with confirmation preview and an extensible `NaturalLanguageInstructionParser` interface for future AI integration.
- **Security & Privacy**: Magic-byte validation (`file-type`), decompression bomb pixel caps, unsafe SVG rejection, path traversal protection, rate limiting, Helmet, CORS, concurrency semaphores, and automatic temp file cleanup.

## Quick Start (Local Development)

Prerequisites: **Node.js 22 LTS** and **pnpm 9+**.

```bash
pnpm install
pnpm run build:packages
pnpm dev
```

- Web App (dev proxy): `http://localhost:4200`
- Backend API: `http://localhost:3001/api/v1/health`
- Swagger OpenAPI Docs: `http://localhost:3001/api/docs`

## Running Tests & Builds

```bash
# Shared package unit tests
pnpm --filter @filesetu/processing-core test

# Backend NestJS + Supertest integration suite
pnpm --filter @filesetu/api build
pnpm --filter @filesetu/api test

# Frontend Angular SSR + prerender build
pnpm --filter @filesetu/web build

# End-to-end Playwright suite (requires Chromium installed)
pnpm test:e2e
```

## Docker Compose

```bash
docker compose up --build
```

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for environment variables, ports, Cloudflare guidance, and documented limitations.
