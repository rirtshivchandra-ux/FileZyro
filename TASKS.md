# FileSetu — Task & Implementation Tracker

## Phase 1: Monorepo, Design System, Homepage & Reusable Tool Layout
- [x] Initialize pnpm workspace monorepo (`apps/web`, `apps/api`, `packages/shared-types`, `packages/processing-core`)
- [x] Configure Tailwind CSS + reusable FileSetu design tokens (light/dark themes, spacing, shadows, borders, animations)
- [x] Implement Angular SSR & prerendering setup + SEO metadata service
- [x] Build sticky animated navbar with mega menu, search modal, and theme switcher
- [x] Build animated homepage (hero, floating icons, interactive dropzone, bento-grid tools, how-it-works, privacy, FAQ, footer)
- [x] Build reusable Tool Processing Page layout (desktop/mobile, comparison slider, zoom, progress, ZIP batch download)

## Phase 2: Image Tools & Smart Compression (End-to-End)
- [x] Backend Sharp processing engine (`resize`, `compress`, `convert`, `crop`, `rotate`, `adjust`, `watermark`)
- [x] Smart iterative KB/MB compressor (no unauthorized dimension reduction, closest result reporting)
- [x] Browser-side Canvas/Web Worker processing engine + hybrid routing
- [x] Image tool pages & SEO routes (`/image-resizer`, `/image-compressor`, `/compress-image-to-20kb`, `/compress-image-to-50kb`, `/compress-image-to-100kb`, `/resize-image-in-cm`, `/crop-image`, `/convert-image`, `/png-to-jpg`, `/webp-to-jpg`)

## Phase 3: PDF Tools & Visual Organizer
- [x] Backend `pdf-lib` processing endpoints (`merge`, `split`, `rotate`, `resize`, `extract-pages`, `organize`, `optimize`) + extensible `AdvancedPdfEngine` interface
- [x] Browser-side `pdf-lib` & `PDF.js` engines (render thumbnails, PDF to JPG/PNG, Image to PDF)
- [x] Visual PDF Page Organizer (thumbnails, drag-drop reorder, rotate, delete, duplicate, preview, undo/redo)
- [x] PDF SEO routes (`/merge-pdf`, `/split-pdf`, `/jpg-to-pdf`, `/pdf-to-jpg`)

## Phase 4: Government Document Tools, Batch Processing & Smart File Assistant
- [x] Verified & configurable Indian government form presets (SSC, UPSC, NEET, JEE, RRB, IBPS, Bihar D.El.Ed, Passport, PAN, Voter ID) with source & verification date
- [x] Passport Photo Maker (white background canvas, A4 multi-photo sheet)
- [x] Signature Resizer & Front/Back Document on one PDF page
- [x] Rule-based Smart File Assistant with confirmation workflow & extensible AI parser interface

## Phase 5 (Future Roadmap — Documented Interfaces)
- [ ] Advanced PDF compression & encryption engine (`qpdf` / Ghostscript adapter after license/security review)
- [ ] Office document conversion (LibreOffice / headless converter adapter)
- [ ] OCR text extraction
- [ ] Background removal
- [ ] Optional authentication and subscriptions

## Security, Testing & Infrastructure
- [x] File magic-byte validation, SVG sanitization, decompression bomb limits, rate limiting, Helmet, CORS, temp file cleanup
- [x] Unit tests (`processing-core`: 6/6), NestJS Jest + Supertest integration tests (`api`: 10/10), Playwright E2E tests (`8/8`)
- [x] Dockerfiles (multi-stage non-root), `docker-compose.yml`, Nginx config, GitHub Actions CI/CD, `README.md`
- [ ] Docker Compose live container verification (Docker daemon not running in local environment; `docker compose config` validated)
