# FileZyro — Design System Master Specification (`MASTER.md`)

> **Hierarchy Rule:** When designing or updating a specific route under `apps/web`, check `design-system/pages/[page-name].md` first (or `design-system/filesetu/MASTER.md` for raw `--persist` CLI defaults). If a page override exists, its rules override this Master file; otherwise, follow this specification strictly.

---

**Project:** FileZyro (`@filesetu/web`)
**Generated:** 2026-12-13
**Category:** SaaS Utility Workbench (Image, PDF & Document Processing)
**Stack:** Angular `^21.2.0` (SSR, Standalone Components, Signals) · Tailwind CSS `^4.3.5` · Angular CDK `^21.2.0` · Lucide (`@lucide/angular`) · GSAP `^3.15.1`
**Design Dials:** Variance `5/10` (Balanced / Modern) · Motion `4/10` (Standard, Utility-Restrained) · Density `6/10` (Standard Functional Workbench)

---

## 1. Current `apps/web` UI/UX Audit Summary

Inspected directly against `apps/web/src/styles.css`, `app.routes.ts`, `layouts/` (`navbar`, `footer`), `shared/components/` (`tool-workspace`, `processing-indicator`, `comparison-slider`, `toast-container`, `brand-logo`), and feature workspaces (`home`, `image-resizer`, `split-organize-pdf`).

### What Works Well
- **Cohesive Token Architecture**: Semantic CSS custom properties (`--fs-*`) in `apps/web/src/styles.css` cleanly separate Light and Dark themes under `@layer components`, preventing Tailwind v4 specificity conflicts with utility classes (`hidden md:inline-flex`, responsive spacing).
- **Utility-First Split Workbench**: `ToolWorkspaceComponent` establishes a repeatable `12`-column (`7` preview / `5` settings) pattern across tools, pairing a neutral `.fs-checkerboard` preview canvas with real-time metadata (`tabular-nums`) and explicit `Local Browser` vs `Server Engine` execution indicators.
- **Zero-Fluff Homepage**: Prioritizes tool search (`Ctrl+K`), instant file drop routing (`PendingFilesService`), category pills, and a clean grid rather than bloated marketing sections.
- **Reduced-Motion Support**: Global `@media (prefers-reduced-motion: reduce)` CSS overrides and GSAP guards respect user motion preferences.

### High-Priority UX & Accessibility Gaps to Address in Future Iterations
1. **Dark-Mode Subtle Text Contrast**: `--fs-text-subtle: #71717A` on `#111115` / `#18181D` dark surfaces drops near `3.5:1–4.0:1` for small `11px–12px` labels (metadata, stage labels, footer notes). Target `#94A3B8` or `#A1A1AA` for small text `>= 4.5:1`.
2. **Keyboard Accessibility on File Queue Cards & PDF Drag Reordering**:
   - In `ToolWorkspaceComponent`, queued file cards use `<div (click)="selectActiveFile(item.id)">` without `button` semantics or keyboard focus (`Tab` + `Enter`/`Space`).
   - In `SplitOrganizePdfComponent`, `cdkDropList` / `cdkDrag` reordering needs explicit button/keyboard alternatives (e.g., Move Earlier / Move Later controls) to satisfy WCAG 2.2 AA *Dragging Movements*.
3. **Mobile Touch Targets (`>= 44×44px`)**: `.fs-btn-sm` (`height: 30px`) and icon-only remove/zoom controls (`p-1` / `!px-1.5`) fall under `44×44px` on touch viewports (`375px`–`768px`).
4. **Busy & Error Summary Semantics**: Add `[attr.aria-busy]="status() === 'processing'"` to the workspace action region and associate validation errors directly with inputs via `aria-describedby` and touched/dirty states.
5. **Hardcoded Gradient Progress Fill**: `ProcessingIndicatorComponent` uses Tailwind utility `from-indigo-600 to-violet-600` instead of tokenized progress colors, reducing semantic parity across light/dark themes.

---

## 2. Global Visual Direction

- **Style:** Minimalism & Swiss Grid precision + selective Glassmorphism (`.fs-glass-bar` strictly scoped to sticky navbar and mobile bottom action dock).
- **Core Principles:**
  1. Neutral background canvases (`#F8FAFC` light / `#09090B` dark) so uploaded photos, scans, and PDF previews are never color-tinted.
  2. Crisp `1px` structural borders over heavy shadows.
  3. Immediate utility access (direct upload + searchable tools) without decorative noise.
  4. Text, border, and icon contrast verified independently for both Light and Dark modes (`>= 4.5:1` text, `>= 3:1` UI boundaries/icons).

---

## 3. Color Palette & High-Contrast Semantic Tokens

### Brand & Surface Tokens

| Token | Light Mode | Dark Mode | Contrast / Role |
|---|---|---|---|
| `--fs-primary` | `#4F46E5` | `#6366F1` | Primary CTA, active rings, dropzone active border (`>= 4.5:1` white text on `#4F46E5`) |
| `--fs-primary-hover` | `#4338CA` | `#818CF8` | Primary hover fill / focus accent |
| `--fs-on-primary` | `#FFFFFF` | `#FFFFFF` | Text/icon on primary buttons (`6.3:1` light, `4.6:1` dark — prefer `#4F46E5` fill in dark mode for `6.3:1` with `#FFFFFF`) |
| `--fs-secondary` | `#7C3AED` | `#8B5CF6` | Subtle logo gradient & secondary accent |
| `--fs-accent` | `#0891B2` | `#22D3EE` | Format converter highlights & telemetry badges |
| `--fs-bg` | `#F8FAFC` | `#09090B` | Page background canvas |
| `--fs-surface` | `#FFFFFF` | `#111115` | Tool panels, cards, inputs |
| `--fs-surface-subtle` | `#F1F5F9` | `#18181D` | Segmented tracks, tag backgrounds, hover states |
| `--fs-surface-glass` | `rgba(255, 255, 255, 0.86)` | `rgba(17, 17, 21, 0.86)` | Sticky top nav & mobile bottom CTA dock |
| `--fs-canvas` | `#EEF2F6` | `#0C0C10` | Checkerboard preview backdrop |
| `--fs-border` | `#E2E8F0` | `#27272A` | Structural 1px dividers & card outlines |
| `--fs-border-strong` | `#CBD5E1` | `#3F3F46` | Dashed dropzone rest border, range tracks, input hover |

### Text Hierarchy Tokens

| Token | Light Mode | Dark Mode | Target Ratio & Usage |
|---|---|---|---|
| `--fs-text` | `#0F172A` | `#F8FAFC` | Headings, primary labels, active file names (`> 14:1`) |
| `--fs-text-muted` | `#475569` | `#A1A1AA` | Descriptions, field labels, control copy (`>= 7.0:1`) |
| `--fs-text-subtle` | `#64748B` | `#94A3B8` *(upgraded from `#71717A`)* | File metadata, breadcrumbs, captions (`>= 4.5:1` on surface) |

### High-Contrast Status Indicators

Status communication must **never** rely on color alone: every indicator pairs **icon + crisp label + high-contrast text/border + ARIA live status**.

| State | Text/Icon (Light) | Surface Tint (Light) | Text/Icon (Dark) | Surface Tint (Dark) | Required Pattern |
|---|---|---|---|---|---|
| **Processing / Busy** | `#4338CA` | `rgba(79, 70, 229, 0.08)` | `#A5B4FC` | `rgba(99, 102, 241, 0.16)` | Progress ring/bar (`%` if measurable, shimmer if indeterminate) + stage pills (`Prepare` · `Process` · `Optimize`) + `role="status"` + `aria-live="polite"` |
| **Success / Complete** | `#15803D` | `rgba(22, 163, 74, 0.10)` | `#4ADE80` | `rgba(34, 197, 94, 0.15)` | Check icon (`svg`) + explicit completion message + output size/dimension validation summary |
| **Warning / Constraint** | `#B45309` | `rgba(217, 119, 6, 0.10)` | `#FBBF24` | `rgba(245, 158, 11, 0.16)` | Alert triangle icon + actionable constraint note (e.g. "Closest achievable compression shown" or govt spec verification notice) |
| **Error / Failed** | `#B91C1C` | `rgba(220, 38, 38, 0.09)` | `#FCA5A5` | `rgba(239, 68, 68, 0.16)` | Alert circle icon + clear remediation message + `role="alert"` for failures |
| **Engine Badge** | `#334155` | `#F1F5F9` | `#E4E4E7` | `#18181D` | `Local Browser` (`Cpu` icon) vs `Server Engine` (`Server` icon) with explanatory tooltip |

---

## 4. Typography & Scale

- **Font Family:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (`font-feature-settings: "cv02", "cv03", "cv04", "cv11"`).
- **Numeric Precision:** Apply `.tabular-nums` (`font-variant-numeric: tabular-nums`) to all pixel dimensions, KB/MB deltas, compression percentages, zoom percentages, page counts, and progress readouts to eliminate horizontal jitter as values update.

| Role | Size | Weight | Line Height | Tracking |
|---|---|---|---|---|
| **Home H1** | `24px` (`sm:30px`) | `600` (Semibold) | `1.2` | `-0.025em` |
| **Workspace H1** | `20px` (`sm:24px`) | `600` (Semibold) | `1.25` | `-0.025em` |
| **Section / Panel Title** | `13px–14px` | `600` (Semibold) | `1.4` | `-0.015em` |
| **Body / Settings Copy** | `13px–14px` | `400` (Regular) | `1.55` | `0` |
| **Field Labels & Nav** | `12px–13px` | `500` (Medium) | `1.4` | `0` |
| **Metadata / Badges** | `11.5px–12px` *(floor `11.5px`)* | `500` (Medium) | `1.35` | `0.01em` (uppercase micro-headers `0.06em`) |

---

## 5. Spacing, Radii & Elevation

*Density `6/10` — Compact functional tool controls paired with clean breathing room around the preview stage.*

| Token | Value | Usage |
|---|---|---|
| `--space-xs` | `4px` (`0.25rem`) | Segmented button gap, icon-badge gap |
| `--space-sm` | `8px` (`0.5rem`) | Inline button clusters, metadata rows |
| `--space-md` | `16px` (`1rem`) | Panel internal padding (`p-4`), form field gaps |
| `--space-lg` | `24px` (`1.5rem`) | Workspace column gap, desktop panel padding (`sm:p-5`) |
| `--space-xl` | `32px` (`2rem`) | Homepage grid gaps & header vertical separation |
| `--space-2xl` | `48px` (`3rem`) | Major page section separation |

- **Radii:** Panels `14px` (`--fs-radius-panel`), Controls/Inputs/Dropzone inner box `10px` (`--fs-radius-control`), Tags/Segmented pills `6px–7px`.
- **Elevation:** Prefer `1px solid var(--fs-border)` + flat elevation in workbenches; reserve `--fs-shadow-card` (`0 1px 2px rgba(15,23,42,0.04), 0 4px 14px -4px rgba(15,23,42,0.05)`) for elevated panels and `--fs-shadow-popover` for `Ctrl+K` modal, mega-menus, tooltips, and toast notifications.

---

## 6. Utility-Tool Component Specifications

### A. Clear Drag-and-Drop Dropzones
- **Empty State Anatomy:**
  - Outer `.fs-panel` container with `p-4` (`16px`).
  - Inner `<label>` drop target: `min-h-[280px] sm:min-h-[300px]`, `border-2 border-dashed`, resting border `--fs-border-strong`, resting fill `--fs-bg`, cursor `pointer`.
  - Centered vertical stack: `44×44px` icon well (`rounded-[10px]`, `--fs-surface`, `1px` `--fs-border`), bold action prompt (`14px`), supported format & limitation hint (`12px` `--fs-text-muted`, e.g., accepted MIME types / animated frame notice), and explicit `Browse Files` secondary button (`cursor-pointer`, keyboard-activatable via `<input type="file" class="sr-only">`).
- **Interactive States:**
  - **Hover:** Border transitions (`150ms`) to `--fs-primary`; subtle `--fs-primary-muted` surface tint; upload icon lifts `-2px`.
  - **Drag Over (`dragOver()`):** Border solid `--fs-primary`, surface `--fs-primary-muted`, subtle inset `scale(0.99)` (disabled under `prefers-reduced-motion`).
  - **Focus-Within:** Focusing the hidden `<input type="file">` applies a `2px solid var(--fs-primary)` outline with `2px` offset around the `<label>` dropzone so keyboard-only users see full focus state.
  - **Populated State:** Remains a drop target (`dragover` / `drop` on outer panel) while rendering compact file queue cards + `+ Add More` button (when `[multiple]="true"`) and `Clear` action.
- **Drag-and-Drop Reordering Rule (WCAG 2.2 AA):** Any drag-sortable list/grid (e.g., `CdkDropList` in `SplitOrganizePdfComponent`) must provide single-pointer button controls (Move Left / Move Right / Up / Down) alongside drag handles.

### B. Queued File Cards & Output Rows
- Make queued file cards native `<button type="button">` (or split clickable select button + separate remove `<button>`) so keyboard users can switch active previews via `Tab` + `Enter`.
- Keep file name `truncate`, metadata `tabular-nums` (`11.2 KB · 600 × 450 px`), and output delta badge (`-72.4%` in `--fs-success`, or neutral/warning badge if output size increased).
- Mobile touch hit areas on Remove / Zoom / Reset buttons must maintain at least `40×40px`–`44×44px` clickable target bounds (using padding/min-size without inflating visual icon size beyond `14–16px`).

### C. High-Contrast Progress & Status Panel (`ProcessingIndicatorComponent`)
- **Idle:** Collapsed (`0px` height, no reserved empty banner).
- **Processing (`aria-busy="true"` on workspace):**
  - Circular SVG ring with numeric `%` (`tabular-nums`) for determinate jobs, or `animate-fs-spin` + smooth `animate-fs-shimmer` linear bar for indeterminate jobs.
  - Linear progress bar fills via tokenized CSS variable `--fs-primary` -> `--fs-secondary`.
  - Stage tracker dots (`Prepare` · `Process` · `Optimize`) highlight active step with both dot fill and semibold primary-tinted label.
- **Complete (`done`):** High-contrast green check icon (`animate-fs-check` stroke-draw) + summary + output panel slides in (`animate-fs-enter`).
- **Error (`error`):** `role="alert"`, high-contrast danger border & readable error text (`>= 4.5:1`), plus gentle horizontal shake (`animate-fs-shake`) suppressed under `prefers-reduced-motion`.

### D. Comparison Canvas (`ComparisonSliderComponent`)
- Neutral `.fs-checkerboard` background (`16px` grid) ensures accurate transparency inspection in Light and Dark modes.
- Top precision toolbar: `Original` badge, `Output` badge, `Split %` (`tabular-nums`), Zoom Out / `%` / Zoom In / Reset controls.
- Vertical primary-colored divider (`1px`) with centered circular grabber (`28×28px`, desktop) and keyboard-accessible range fallback or arrow-key adjustment for slider % so pointer drag is not the sole interaction path.

### E. Form Controls (`@layer components`)
- Inputs & Selects: `height: 38px` (`42px`–`44px` comfortable on touch), `1px` `--fs-border`, focus ring `0 0 0 3px var(--fs-primary-muted)` + `border-color: var(--fs-primary)`.
- Segmented Controls: `.fs-segmented` track (`3px` padding, `--fs-surface-subtle`) with active state crisp `--fs-surface` fill + subtle elevation + `aria-pressed` / `[attr.data-active]`.
- Sliders: `.fs-range` (`5px` track, `16px` thumb with `--fs-surface` border) paired with a live numeric readout (`tabular-nums`) or linked number input for exact value entry.

---

## 7. Responsive Layout Matrix (`375px` · `768px` · `1024px` · `1440px`)

| Breakpoint | Viewport | Navigation | Homepage Grid | Tool Workspace | Sticky / Touch Behavior |
|---|---|---|---|---|---|
| **Mobile** | `375px`–`639px` | Brand + Search icon + Theme toggle + Hamburger drawer | Stacked header, search + full-width Assistant CTA, horizontal/wrapped categories, `1`-col tool grid | Single column: Upload/Preview stack -> Settings panel -> Output panel; `pb-24` bottom clearance | Sticky bottom `.fs-glass-bar` CTA dock (`Action` + `Reset`); `>= 44px` primary/icon touch targets; no horizontal overflow |
| **Tablet** | `640px`–`1023px` | Compact top bar (`Ctrl+K` hint hidden `< md`), drawer menu | Inline search + Assistant CTA row, `2`-col tool grid | Single column with `2`-col file queue & `2`-col form field grids (`grid-cols-2`) | Sticky bottom mobile dock remains active until `lg` (`1024px`) |
| **Laptop** | `1024px`–`1279px` | Full desktop inline nav (`Home`, mega-menu categories, `All Tools`), `Ctrl+K` bar | `7`/`5` split hero (`Search + Dropzone`), `4`-col tool grid | `12`-col split workbench (`7` cols Preview / `5` cols Settings) | Desktop inline primary CTA inside Settings panel; mobile bottom dock `lg:hidden` |
| **Desktop** | `1280px`–`1440px+` | Centered `max-w-7xl` (`1280px`), `px-8` gutters | Balanced `4×2` Frequently Used grid + compact category footer | Generous `360px` canvas preview height + side-by-side inspector (`top` aligned) | `@container` recommended inside `col-span-5` settings panel so dense multi-input rows adapt cleanly to container width |

---

## 8. Angular + Tailwind v4 Implementation Rules & Motion Tokens

1. **Angular 21 Patterns**: Keep standalone components (`standalone: true`), signal-driven local state (`signal()`, `computed()`), `@if` / `@for` control flow (`track`), and SSR-safe browser guards (`isPlatformBrowser(platformId)` / `afterNextRender`) before touching `window`, `document`, `matchMedia`, or GSAP.
2. **Tailwind v4 Layering**: Keep reusable component classes (`.fs-btn`, `.fs-panel`, `.fs-kbd`, etc.) inside `@layer components` in `apps/web/src/styles.css` so responsive display/spacing utilities (`hidden md:inline-flex`) always take precedence cleanly.
3. **Motion Budget (`150ms–240ms`)**:
   - Interactive micro-transitions: `150ms cubic-bezier(0.22, 1, 0.36, 1)`.
   - Panel entrances (`fs-enter`, `fs-pop`), tab/accordion expansion, route `withViewTransitions()`: `200ms–240ms`.
   - GSAP usage strictly scoped to meaningful staggered card entrances on initial homepage load (`grid: 'auto'`), never looping decorative animations or `back.out` overshoot on dense settings forms/tables.
   - All transitions & animations disabled under `@media (prefers-reduced-motion: reduce)`.

---

## 9. Anti-Patterns & Pre-Delivery Checklist

### Avoid
- ❌ Decorative rainbow gradients, excessive blur stacks, or floating ambient shapes inside active editing canvases.
- ❌ Fake metrics, testimonials, or simulated processing progress bars when real progress is unavailable (use indeterminate shimmer/spinner instead).
- ❌ Emojis as UI icons (use `@lucide/angular` SVG icons consistently with `aria-hidden="true"` when paired with text, or `aria-label` when standalone).
- ❌ Drag-only reordering/splitting without button/keyboard alternatives.
- ❌ Unreadable `< 4.5:1` subtle text in Dark mode.

### Pre-Delivery Verification Checklist
- [ ] All interactive controls have `cursor: pointer`, visible `:focus-visible` (`2px` `--fs-primary`, `offset: 2px`), and disabled styling.
- [ ] Light and Dark mode text contrast `>= 4.5:1`; status indicators pair icon + text + semantic border/background.
- [ ] Touch targets on mobile (`375px`) meet `>= 44×44px` hit areas without horizontal scroll or sticky bar overlap (`pb-24`).
- [ ] Drag-and-drop dropzones work via pointer drag, click, keyboard focus, and provide single-pointer alternatives for page reordering.
- [ ] `prefers-reduced-motion: reduce` renders final states cleanly with zero blocking motion.
- [ ] Verified across `375px`, `768px`, `1024px`, and `1440px` viewports in both Light and Dark themes.
