# Design — Issue #6: 8-Stop Guided Tour Homepage, Visit Map, and `/visit/{stop}` Pages

## 1. Architecture Overview

The guided tour subsystem connects CMS editorial publishing with zero-JS resilient App Router rendering:

1. **Payload CMS Collection (`src/collections/TourStops.ts`)**:
   - Registers `'tour-stops'` in `src/payload.config.ts` and updates `src/payload-types.ts`.
   - Enforces `Content`/`Administrator` editing permissions (`tour_stops`) and `published = true` public read filtering.
   - Validates `order` (`1..8`), `slug`, *Place before claim* metadata, `fallbackStillUrl`, and `videoDurationSeconds <= 8`.
2. **Tour Domain & Normalization (`src/tour/tourTypes.ts`, `src/tour/tourStopsData.ts`, `src/tour/tourRepository.ts`)**:
   - Pure function `normalizePublishedTourStops(rawStops)` filters strictly (`published === true && fallbackStillUrl.trim().length > 0`), sorts ascending by `order`, re-computes `stopNumber` (`1..N`) and `totalStops`, and attaches resolved `prevStop` / `nextStop` pointers with zero gaps.
   - Repository `getPublishedTourStops()` loads from Payload CMS when `DATABASE_URL` is configured (returning normalized CMS rows whenever CMS returns data — or empty if all stops are unpublished in CMS — and falling back to seeded `DEFAULT_TOUR_STOPS` derived from `legacy/data/store.json` when DB is unconfigured/unseeded).
3. **Resilient UI & Routes (`src/components/tour/*`, `src/app/(frontend)/page.tsx`, `src/app/(frontend)/visit/[stop]/page.tsx`)**:
   - `SiteHeader`: Persistent header across `/` and `/visit/{stop}` with Trust name, Visit Map anchor, `tel:` trust number, `Give` (`/give`), and `/admin` / `/api/health` links.
   - `VisitMapNav`: Semantic `<nav aria-label="Visit Map">` inside native `<details open>` disclosure (works cleanly with zero JS!) showing only published stops in sequential numbering with both `/#${slug}` deep-link anchor and `/visit/${slug}` route link.
   - `GateClip`: Progressive-enhancement `'use client'` video island for *The gate* (`muted`, `loop`, `playsInline`, `IntersectionObserver` off-screen pause, `prefers-reduced-motion` bypass, and `<noscript>` + fallback `<img>` poster).
   - `TourStopCard`: Renders a full stop section (`id={stop.slug}`) with stop badge (`Stop X of Y`), location label, activity summary, transparent cost context, narrative body, fallback still image, and Previous/Next/CTA navigation.
   - `/` (`src/app/(frontend)/page.tsx`): Async App Router page rendering the complete 8-stop guided tour + Visit Map + footer (preserving core SSR checks including `Eedhal Trust`, `Sidhalamadaindha Kovilgal Meetka`, `/admin`, `/api/health`).
   - `/visit/[stop]` (`src/app/(frontend)/visit/[stop]/page.tsx`): Standalone dynamic route calling `notFound()` (HTTP `404`) when unpublished or unknown.

---

## 2. EMC Design System, CSS Transitions & Reduced Motion (`src/app/(frontend)/globals.css`, `layout.tsx`)

- **Design System (`emc-design-system`):** 3-layer CSS token architecture (`Primitive -> Semantic -> Component`) with Deep Teal (`#022d2c`), Electric Mint (`#00fa91` with `#022d2c` ink for high contrast), Mist canvas (`#f7f9fc`), `Manrope` + `Geist Mono` (`tabular-nums`), sticky translucent glass header, `22px × 22px` dot-matrix hero surface (`.emc-dot-grid`), pill eyebrows (`.emc-eyebrow`), skewed highlighter markers (`.emc-mark`), Bento cards, and Split-Arrow CTA buttons (`.btn-split`).
- Interactive transitions on `.btn`, `.btn-arrow-chip`, `.tour-nav-link`, and `.tour-stop-section` use strictly `opacity` and `transform` with `--emc-ease: cubic-bezier(0.22, 1, 0.36, 1)` (`<= 260ms`, within the `400ms` cap).
- `@media (prefers-reduced-motion: reduce)` sets `scroll-behavior: auto` and disables transitions/transforms cleanly.
- All navigation buttons/links enforce `min-height: 44px; min-width: 44px;` for 360px+ mobile touch ergonomics.

---

## 3. Module Layout

| File | Purpose |
|---|---|
| `public/assets/images/*` | Static public copy of `assets/images/*` served by Next.js App Router |
| `src/tour/tourTypes.ts` | Canonical `RawTourStop`, `PublishedTourStop`, `TourStopNeighbor` types & `MAX_GATE_CLIP_SECONDS = 8` |
| `src/tour/tourStopsData.ts` | Seeded 8 canonical stops + `normalizePublishedTourStops` pure renumbering/prev-next filter |
| `src/tour/tourRepository.ts` | Payload CMS loader + fallback `getPublishedTourStops` & `getPublishedTourStopBySlug` |
| `src/collections/TourStops.ts` | Payload CMS collection (`tour-stops`) with RBAC and duration `<= 8s` hook |
| `src/payload.config.ts`, `src/payload-types.ts` | Register `TourStops` collection & types |
| `src/components/tour/SiteHeader.tsx` | Persistent Trust header (name, Visit Map link, phone, Give CTA) |
| `src/components/tour/VisitMapNav.tsx` | No-JS `<details>` + `<nav>` Visit Map with deep links & `/visit/{stop}` links |
| `src/components/tour/GateClip.tsx` | Muted `<= 8s` off-screen-pausing, reduced-motion-safe media player |
| `src/components/tour/TourStopSection.tsx` | Complete HTML stop section (*Place before claim* + fallback still + nav) |
| `src/app/(frontend)/globals.css` | Guided tour styling, 44px tap targets, `<= 400ms` opacity/transform & reduced motion |
| `src/app/(frontend)/page.tsx` | 8-stop guided tour homepage (`/`) |
| `src/app/(frontend)/visit/[stop]/page.tsx` | Standalone stop route (`/visit/{stop}`) + HTTP 404 via `notFound()` |
| `tests/tour.test.ts`, `tests/routes.test.tsx` | Comprehensive unit/rendering tests & updated async HomePage SSR check |
